// ==UserScript==
// @name         INFODIP - Concluir & Voltar
// @namespace    https://tse.jus.br/
// @version      2.5.3
// @description  Abre a próxima comunicação e o formulário de individualização após ação do usuário.
// @author       Ramon Machado
// @match        https://infodip.tse.jus.br/infodip/comunicacao/consulta/*
// @grant        none
// @license      MIT
// @homepageURL  https://github.com/wiltonramon/infodip-concluir-e-voltar
// @supportURL   https://github.com/wiltonramon/infodip-concluir-e-voltar/issues
// ==/UserScript==

(function () {
    'use strict';

    const BUTTON_ID = 'botaoComunicacaoInfodip';
    const STATE_KEY = 'infodip.concluirVoltar.v2';
    const TIMEOUT = 20000;
    const STATE_TTL = 60000;
    const path = location.pathname;
    const base = '/infodip/comunicacao/consulta/';
    const isList = path === base || path === base + 'index.jsp';
    const isDetails = path === base + 'detalhes.jsp';
    if ((!isList && !isDetails) || window.top !== window.self) return;

    const log = (message) => console.info('[INFODIP Concluir & Voltar]', message);
    let toastTimer;
    function toast(message, type = 'warning') {
        log(message);
        let el = document.getElementById('infodipConclusaoToast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'infodipConclusaoToast';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.dataset.type = type;
        el.textContent = message;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.remove(), 2500);
    }

    function installStyle() {
        const style = document.createElement('style');
        style.textContent = `
            #${BUTTON_ID} {
                padding: 8px 16px; background: #198754; color: #f0f0f0;
                font: 500 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                border: 1px solid rgba(255,255,255,.1); border-radius: 6px;
                cursor: pointer; box-shadow: 0 2px 5px rgba(0,0,0,.1);
                letter-spacing: .5px; transition: background .2s, box-shadow .2s, transform .2s;
            }
            #${BUTTON_ID}:hover { background: #146c43; box-shadow: 0 4px 8px rgba(0,0,0,.2); }
            #${BUTTON_ID}:disabled { opacity: .65; cursor: wait; }
            #${BUTTON_ID}:focus-visible { outline: 2px solid #166534; outline-offset: 3px; }
            #${BUTTON_ID}.infodip-floating {
                position: fixed; top: 50%; right: 15px; transform: translateY(-50%); z-index: 9999;
            }
            #${BUTTON_ID}.infodip-floating:hover { transform: translateY(-50%) translateX(-2px); }
            #containerBotaoComunicacaoInfodip { text-align: center; margin: 8px 0 4px; }
            #infodipConclusaoToast {
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
                background: #ffcc00; color: #211800; padding: 15px 30px;
                border-radius: 6px; z-index: 2147483647; pointer-events: none;
                font: 600 14px "Segoe UI", sans-serif; text-align: center;
                box-shadow: 0 4px 12px rgba(0,0,0,.15);
            }
            #infodipConclusaoToast[data-type="success"] { background: #087f3d; color: #fff; }
            #infodipConclusaoToast[data-type="warning"] { background: #ffcc00; color: #211800; }
            #infodipConclusaoToast[data-type="error"] { background: #c62828; color: #fff; }`;
        document.head.appendChild(style);
    }

    // Uma única espera limitada, com cancelamento ao sair da página.
    function waitFor(find, timeout = TIMEOUT) {
        return new Promise(resolve => {
            let timer;
            let observer;
            let finished = false;
            const finish = value => {
                if (finished) return;
                finished = true;
                observer?.disconnect();
                clearTimeout(timer);
                window.removeEventListener('pagehide', cancel);
                resolve(value);
            };
            const cancel = () => finish(null);
            const check = () => {
                const value = find();
                if (value) finish(value);
            };
            observer = new MutationObserver(check);
            observer.observe(document.documentElement, {
                childList: true, subtree: true, attributes: true, characterData: true
            });
            timer = setTimeout(() => finish(null), timeout);
            window.addEventListener('pagehide', cancel, { once: true });
            check();
        });
    }

    function setState(stage, target = '') {
        sessionStorage.setItem(STATE_KEY, JSON.stringify({ stage, target, expires: Date.now() + STATE_TTL }));
    }

    function takeState(stage) {
        const raw = sessionStorage.getItem(STATE_KEY);
        sessionStorage.removeItem(STATE_KEY);
        try {
            const state = JSON.parse(raw);
            return state?.stage === stage && state.expires > Date.now() ? state : null;
        } catch {
            return null;
        }
    }

    function visible(el) {
        return el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible';
    }

    function findReturn() {
        const candidates = [...document.querySelectorAll('input[type="button"], input[type="submit"], button')];
        return candidates.find(el => visible(el) &&
            [el.value, el.textContent, el.title].some(value => String(value || '').trim().toLowerCase() === 'retornar'))
            || candidates.find(el => visible(el) && /index\.jsp/.test(el.getAttribute('onclick') || ''))
            || null;
    }

    function findIndividualize() {
        const links = [...document.querySelectorAll('a.postlink[title="Individualizar eleitor"][href*="formulario_individualizar.jsp"]')]
            .filter(el => visible(el) && el.textContent.trim() === 'Individualizar' &&
                /^javascript:\s*showDialog\s*\(/i.test(el.getAttribute('href') || ''));
        return links.length === 1 ? links[0] : null;
    }

    let busy = false;
    function setBusy(value) {
        busy = value;
        const button = document.getElementById(BUTTON_ID);
        if (button) button.disabled = value;
    }

    function createButton(text, action, reference = null) {
        if (document.getElementById(BUTTON_ID)) return;
        const button = document.createElement('button');
        button.id = BUTTON_ID;
        button.type = 'button';
        button.textContent = text;
        button.disabled = busy;
        button.addEventListener('click', action);
        if (reference) {
            const container = document.createElement('div');
            container.id = 'containerBotaoComunicacaoInfodip';
            container.appendChild(button);
            (reference.closest('center') || reference).insertAdjacentElement('afterend', container);
        } else {
            button.classList.add('infodip-floating');
            document.body.appendChild(button);
        }
    }

    function setupShortcut(action) {
        document.addEventListener('keydown', event => {
            if (event.key !== 'Backspace' || !event.shiftKey || !event.altKey ||
                event.ctrlKey || event.metaKey || event.repeat || event.isComposing || event.defaultPrevented) return;
            // Não interfere na edição de campos de texto.
            if (event.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
            event.preventDefault();
            action();
        });
    }

    async function openNext() {
        if (busy) return;
        setBusy(true);
        let navigating = false;
        try {
            const link = await waitFor(() => {
                const links = document.querySelectorAll('#caixa_entrada_tb_dados a[href*="detalhes.jsp"]');
                return [...links].find(el => visible(el) && el.pathname === base + 'detalhes.jsp' && el.origin === location.origin);
            });
            if (!link) {
                toast('Nenhuma comunicação pendente localizada.', 'warning');
                return;
            }
            setState('individualize', link.href);
            link.click();
            navigating = true;
            // Libera a interface caso a navegação não aconteça.
            setTimeout(() => {
                sessionStorage.removeItem(STATE_KEY);
                setBusy(false);
            }, 10000);
        } catch {
            sessionStorage.removeItem(STATE_KEY);
            toast('Não foi possível abrir a próxima comunicação.', 'error');
        } finally {
            if (!navigating) setBusy(false);
        }
    }

    function returnAndAdvance() {
        if (busy) return;
        setBusy(true);
        try {
            setState('next');
            location.href = location.origin + base + 'index.jsp';
        } catch {
            setBusy(false);
            toast('Não foi possível retornar à listagem.', 'error');
        }
    }

    async function individualize() {
        const link = await waitFor(findIndividualize);
        if (link) {
            link.click();
            toast('A janela de individualização do eleitor foi aberta.', 'success');
        } else {
            toast('Link Individualizar não localizado ou ambíguo. Confira a comunicação.', 'warning');
        }
    }

    function init() {
        if (document.getElementById(BUTTON_ID)) return;
        installStyle();
        // Desconsidera a chave da versão antiga.
        sessionStorage.removeItem('voltarParaProxima');
        if (isList) {
            createButton('Processar', openNext);
            setupShortcut(openNext);
            if (takeState('next')) openNext();
        } else {
            setupShortcut(returnAndAdvance);
            const state = takeState('individualize');
            waitFor(findReturn).then(reference => {
                if (reference) createButton('Concluir & Voltar', returnAndAdvance, reference);
                else log('Botão Retornar não localizado.');
            });
            // Somente comunicações abertas pelo fluxo do script.
            if (state && state.target === location.href) individualize();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
