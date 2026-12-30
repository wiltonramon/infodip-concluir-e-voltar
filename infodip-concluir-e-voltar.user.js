// ==UserScript==
// @name         INFODIP - Concluir & Voltar
// @namespace    https://tse.jus.br/
// @version      2.10.1
// @description  Abre a próxima comunicação e o formulário de individualização após ação do usuário.
// @author       Ramon Machado
// @match        https://infodip.tse.jus.br/infodip/comunicacao/consulta/*
// @grant        none
// @noframes
// @license      MIT
// @homepageURL  https://github.com/wiltonramon/infodip-concluir-e-voltar
// @supportURL   https://github.com/wiltonramon/infodip-concluir-e-voltar/issues
// ==/UserScript==

(function () {
    'use strict';

    const BUTTON_ID = 'botaoComunicacaoInfodip';
    const STATE_KEY = 'infodip.concluirVoltar.v2';
    const SKIP_ENABLED_KEY = 'infodip.pularNaoIndividualizadas'; // Preferência permanente (localStorage).
    const SKIPPED_KEY = 'infodip.comunicacoesPuladas';           // Lista desta aba (sessionStorage).
    const SKIP_TOGGLE_ID = 'infodipPularNaoIndividualizadas';
    // Configuração dos tempos (em milissegundos: 1000 = 1 segundo).
    const TEMPOS = Object.freeze({
        AVISO_PADRAO: 2500,          // Avisos gerais.
        AVISO_FIM_DA_LISTA: 6000,    // Aviso de que todas as pendentes já foram puladas.
        AVISO_INDIVIDUALIZACAO: 6000, // Aviso único de abertura e pré-seleção.
        ESPERA_ELEMENTOS: 20000,     // Limite para localizar elementos e resultados.
        VALIDADE_ESTADO: 60000,      // Validade do estado entre páginas.
        LIMITE_NAVEGACAO: 10000,     // Desbloqueio em caso de falha de navegação.
        INTERVALO_IFRAME: 250,       // Intervalo de busca em iframe.
        TRANSICAO_BOTAO: 150,        // Transição visual do botão.
        ROTACAO_ICONE: 800           // Ciclo do indicador de carregamento.
    });
    const STYLE_ID = 'infodipConclusaoStyle';
    const TOAST_ID = 'infodipConclusaoToast';
    const DIALOG_ID = 'infodip_dlg';
    const ELECTOR_SELECTOR = 'input[type="radio"][tipo="eleitores"][name="selecao_eleitor"]';
    const INDIVIDUALIZE_LINK_SELECTOR = 'a.postlink[title="Individualizar eleitor"][href*="formulario_individualizar.jsp"]';
    const INDIVIDUALIZE_PATH = '/infodip/comunicacao/formulario_individualizar.jsp';
    const DETAILS_AREA_ID = 'tabs_detalhes_area';
    // Controles de texto ou lista. Caixas de seleção e botões não recebem digitação.
    const EDITABLE_SELECTOR = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="image"]), ' +
        'textarea, select, [contenteditable]:not([contenteditable="false"])';
    const INDIVIDUALIZATION_CONTENT = 'iframe[src*="formulario_individualizar.jsp"], ' + ELECTOR_SELECTOR;
    let leaving = false;
    let navigationTimer;
    let individualizationController;
    let detailsButtonController;
    let busy = false;
    let skipEnabled = true;
    const path = location.pathname;
    const base = '/infodip/comunicacao/consulta/';
    const isList = path === base || path === base + 'index.jsp';
    const isDetails = path === base + 'detalhes.jsp';
    if ((!isList && !isDetails) || window.top !== window.self) return;
    const buttonLabel = isList ? 'Processar' : 'Concluir & Voltar';

    const log = (message) => console.info('[INFODIP Concluir & Voltar]', message);
    let toastTimer;
    let toastObserver;
    function toast(message, type = 'warning', duration = TEMPOS.AVISO_PADRAO, position = 'center') {
        if (leaving) return;
        log(message);
        clearToastResources();
        let el = document.getElementById(TOAST_ID);
        if (!el) {
            el = document.createElement('div');
            el.id = TOAST_ID;
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.dataset.type = type;
        el.dataset.position = position;
        el.textContent = message;
        toastTimer = setTimeout(() => dismissToast(), duration);
    }

    function clearToastResources() {
        clearTimeout(toastTimer);
        toastTimer = undefined;
        toastObserver?.disconnect();
        toastObserver = undefined;
    }

    function dismissToast(onlyIndividualization = false) {
        const el = document.getElementById(TOAST_ID);
        if (onlyIndividualization && el?.dataset.position !== 'top') return;
        clearToastResources();
        el?.remove();
    }

    function handleIndividualizationClose(event) {
        const closeButton = event.target?.closest?.('#' + DIALOG_ID + ' button[name="close"]');
        if (!closeButton) return;
        const dialog = closeButton.closest('#' + DIALOG_ID);
        if (!dialog?.querySelector(INDIVIDUALIZATION_CONTENT)) return;
        // Captura o clique antes de o INFODIP ocultar o modal.
        individualizationController?.abort();
        dismissToast(true);
    }

    function getOpenIndividualizationDialog() {
        const dialog = document.getElementById(DIALOG_ID);
        return dialog && visible(dialog) && dialog.querySelector(INDIVIDUALIZATION_CONTENT) ? dialog : null;
    }

    function individualizationToast(message) {
        if (leaving) return;
        toast(message, 'warning', TEMPOS.AVISO_INDIVIDUALIZACAO, 'top');
        const dialog = getOpenIndividualizationDialog();
        if (!dialog) return;

        // Também acompanha fechamento por outros meios, não apenas pelo botão ×.
        // O observador dura no máximo o tempo restante do próprio aviso.
        const observer = new MutationObserver(() => {
            if (toastObserver === observer && getOpenIndividualizationDialog() !== dialog) {
                dismissToast(true);
            }
        });
        try {
            observer.observe(dialog, {
                attributes: true, childList: true, subtree: true,
                attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'src']
            });
            if (dialog.parentElement) observer.observe(dialog.parentElement, { childList: true });
            toastObserver = observer;
        } catch {
            observer.disconnect();
        }
    }

    function installStyle() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            #${BUTTON_ID} {
                display: inline-flex; align-items: center; justify-content: center;
                gap: 8px; box-sizing: border-box; min-height: 38px;
                padding: 10px 16px; background: #198754; color: #fff;
                font: 600 14px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                border: 1px solid #157347; border-radius: 6px;
                cursor: pointer; box-shadow: 0 2px 5px rgba(0,0,0,.12);
                white-space: nowrap; transition: background ${TEMPOS.TRANSICAO_BOTAO}ms, box-shadow ${TEMPOS.TRANSICAO_BOTAO}ms;
            }
            #${BUTTON_ID}:hover:not(:disabled) { background: #146c43; box-shadow: 0 3px 7px rgba(0,0,0,.18); }
            #${BUTTON_ID}:active:not(:disabled) { background: #115c39; box-shadow: inset 0 1px 3px rgba(0,0,0,.25); }
            #${BUTTON_ID}:disabled { background: #146c43; cursor: wait; }
            #${BUTTON_ID}:focus-visible { outline: 2px solid #166534; outline-offset: 3px; }
            #${BUTTON_ID} svg { width: 18px; height: 18px; flex: 0 0 18px; }
            #${BUTTON_ID} .infodip-spinner { animation: infodip-spin ${TEMPOS.ROTACAO_ICONE}ms linear infinite; }
            @keyframes infodip-spin { to { transform: rotate(360deg); } }
            @media (prefers-reduced-motion: reduce) {
                #${BUTTON_ID} { transition: none; }
                #${BUTTON_ID} .infodip-spinner { animation: none; }
            }
            .infodip-acoes { display: inline-flex; align-items: center; gap: 10px; }
            /* Nos detalhes, empilhado: a coluna da direita é estreita e não pode ser alargada. */
            #containerBotaoComunicacaoInfodip .infodip-acoes { flex-direction: column; gap: 6px; }
            #containerBotaoComunicacaoInfodip .infodip-pular { font-size: 12px; }
            .infodip-pular {
                display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
                font: 400 13px/1.2 "Segoe UI", sans-serif; color: #212529; white-space: nowrap;
            }
            .infodip-pular input { margin: 0; accent-color: #198754; cursor: pointer; }
            .infodip-acoes.infodip-floating {
                position: fixed; left: min(calc(50% + 460px), calc(100% - 8px)); top: 204px;
                transform: translate(-100%, -100%); z-index: 9999;
            }
            #infodipProcessarAnchor {
                display: block; position: relative; width: 100%; height: 0;
                margin: 0; padding: 0; border: 0; overflow: visible;
            }
            .infodip-acoes.infodip-anchored {
                position: absolute; right: 0; bottom: 1px; z-index: 9999;
            }
            #containerBotaoComunicacaoInfodip { text-align: center; margin: 8px 0 4px; }
            #${TOAST_ID} {
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
                background: #ffcc00; color: #211800; padding: 15px 30px;
                border-radius: 6px; z-index: 2147483647; pointer-events: none;
                font: 600 14px "Segoe UI", sans-serif; text-align: center;
                box-shadow: 0 4px 12px rgba(0,0,0,.15);
            }
            #${TOAST_ID}[data-position="top"] {
                top: 330px; transform: translateX(-50%);
                box-sizing: border-box; max-width: calc(100% - 32px);
                width: max-content;
            }
            #${TOAST_ID}[data-type="error"] { background: #c62828; color: #fff; }`;
        document.head.appendChild(style);
    }

    // Uma única espera limitada, com cancelamento ao sair da página.
    async function waitFor(find, timeout = TEMPOS.ESPERA_ELEMENTOS, poll = false, signal) {
        if (leaving || signal?.aborted) return null;
        const initial = find();
        if (initial) return initial;
        return new Promise((resolve, reject) => {
            let timer;
            let observer;
            let polling;
            let finished = false;
            const finish = (value, error) => {
                if (finished) return;
                finished = true;
                observer?.disconnect();
                clearTimeout(timer);
                clearInterval(polling);
                window.removeEventListener('pagehide', cancel);
                signal?.removeEventListener('abort', cancel);
                if (error) reject(error);
                else resolve(value);
            };
            const cancel = () => finish(null);
            const check = () => {
                if (finished) return;
                try {
                    const value = find();
                    if (value) finish(value);
                } catch (error) {
                    finish(null, error);
                }
            };
            try {
                observer = new MutationObserver(check);
                observer.observe(document.documentElement, {
                    childList: true, subtree: true, attributes: true, characterData: true,
                    attributeFilter: ['id', 'class', 'style', 'hidden', 'open', 'href', 'onclick', 'title', 'disabled', 'type', 'name', 'tipo', 'value', 'src', 'aria-hidden']
                });
                timer = setTimeout(() => finish(null), timeout);
                // O DOM de um iframe não dispara mutações no documento pai.
                if (poll) polling = setInterval(check, TEMPOS.INTERVALO_IFRAME);
                window.addEventListener('pagehide', cancel, { once: true });
                signal?.addEventListener('abort', cancel, { once: true });
            } catch (error) {
                finish(null, error);
            }
        });
    }

    function setState(stage, target = '') {
        sessionStorage.setItem(STATE_KEY, JSON.stringify({ stage, target, expires: Date.now() + TEMPOS.VALIDADE_ESTADO }));
    }

    function clearState() {
        try { sessionStorage.removeItem(STATE_KEY); } catch { /* Armazenamento indisponível. */ }
    }

    function takeState(stage) {
        try {
            const raw = sessionStorage.getItem(STATE_KEY);
            sessionStorage.removeItem(STATE_KEY);
            const state = JSON.parse(raw);
            return state?.stage === stage && state.expires > Date.now() ? state : null;
        } catch {
            return null;
        }
    }

    function loadSkipPreference() {
        try { skipEnabled = localStorage.getItem(SKIP_ENABLED_KEY) !== 'nao'; } catch { /* Mantém o valor atual. */ }
    }

    function communicationId(address) {
        try { return new URL(address, location.href).searchParams.get('idc'); } catch { return null; }
    }

    const currentCommunicationId = isDetails ? communicationId(location.href) : null;

    function getSkipped() {
        try {
            const ids = JSON.parse(sessionStorage.getItem(SKIPPED_KEY));
            return new Set(Array.isArray(ids) ? ids : []);
        } catch { return new Set(); }
    }

    function saveSkipped(ids) {
        try {
            if (ids.size) sessionStorage.setItem(SKIPPED_KEY, JSON.stringify([...ids]));
            else sessionStorage.removeItem(SKIPPED_KEY);
        } catch { /* Armazenamento indisponível: a função apenas não pula. */ }
        syncSkipToggle();
    }

    // Ao sair dos detalhes por qualquer meio, registra se ficou sem individualização.
    function recordSkipped() {
        if (!currentCommunicationId || !skipEnabled) return;
        const ids = getSkipped();
        // Sem o link Individualizar (em diligência, arquivada etc.), não há individualização pendente.
        if (!isAlreadyIndividualized() && findIndividualize()) ids.add(currentCommunicationId);
        else if (findReturn()) ids.delete(currentCommunicationId);
        else return; // O conteúdo ainda não carregou: situação desconhecida.
        saveSkipped(ids);
    }

    function syncSkipToggle() {
        const input = document.getElementById(SKIP_TOGGLE_ID);
        if (!input) return;
        const count = getSkipped().size;
        input.checked = skipEnabled;
        input.infodipLabel.textContent = 'Pular não individualizadas' + (skipEnabled && count ? ' (' + count + ')' : '');
    }

    function createSkipToggle() {
        const label = document.createElement('label');
        label.className = 'infodip-pular';
        label.title = 'Ligado: comunicações das quais você saiu sem individualizar não são reabertas nesta aba. Desligar limpa a lista.';
        const input = document.createElement('input');
        input.id = SKIP_TOGGLE_ID;
        input.type = 'checkbox';
        input.infodipLabel = document.createElement('span');
        input.addEventListener('change', () => {
            skipEnabled = input.checked;
            try { localStorage.setItem(SKIP_ENABLED_KEY, skipEnabled ? 'sim' : 'nao'); } catch { /* Vale só nesta página. */ }
            if (skipEnabled) syncSkipToggle();
            else saveSkipped(new Set());
        });
        label.appendChild(input);
        label.appendChild(input.infodipLabel);
        return label;
    }

    function visible(el) {
        return el.getClientRects().length > 0 && (el.ownerDocument?.defaultView || window).getComputedStyle(el).visibility === 'visible';
    }

    function findReturn() {
        const candidates = [...document.querySelectorAll('input[type="button"], input[type="submit"], button')];
        return candidates.find(el => visible(el) &&
            [el.value, el.textContent, el.title].some(value => String(value || '').trim().toLowerCase() === 'retornar'))
            || candidates.find(el => visible(el) && /index\.jsp/.test(el.getAttribute('onclick') || ''))
            || null;
    }

    function findIndividualize() {
        const links = [...document.querySelectorAll(INDIVIDUALIZE_LINK_SELECTOR)]
            .filter(el => visible(el) && el.textContent.trim() === 'Individualizar' &&
                /^javascript:\s*showDialog\s*\(/i.test(el.getAttribute('href') || ''));
        return links.length === 1 ? links[0] : null;
    }

    function isAlreadyIndividualized() {
        return [...document.querySelectorAll('span.fontBlackBold')]
            .some(span => span.textContent.trim() === 'INDIVIDUALIZAÇÃO');
    }

    function findIndividualizationState() {
        // O marcador tem prioridade sobre o link, inclusive se ambos existirem.
        if (isAlreadyIndividualized()) return { alreadyIndividualized: true };
        const link = findIndividualize();
        return link ? { link } : null;
    }

    function individualizationDocument(frame) {
        try {
            const doc = frame.contentDocument;
            if (!doc) return null;
            const url = new URL(doc.URL);
            return url.origin === location.origin && url.pathname === INDIVIDUALIZE_PATH ? doc : null;
        } catch { return null; }
    }

    function installConfirmationShortcut(frame) {
        if (!frame.matches?.('#infodip_dlg iframe')) return;
        const doc = individualizationDocument(frame);
        if (!doc || doc.documentElement.dataset.infodipConfirm) return;
        doc.documentElement.dataset.infodipConfirm = 'true';
        const id = 'infodipConfirmarIndividualizacao';
        const selector = 'input[type="button"][name="btn_confirmar"][value="Confirmar Individualização" i]';
        const currentButton = () => {
            const buttons = doc.querySelectorAll(selector);
            return buttons.length === 1 ? buttons[0] : null;
        };
        const style = doc.createElement('style');
        style.textContent = `
            .infodip-confirm-row {
                display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
                width: 100%; box-sizing: border-box;
            }
            #${id} {
                margin-left: auto; padding: 7px 12px; background: #198754; color: white;
                border: 1px solid #157347; border-radius: 6px; cursor: pointer;
                font: 600 14px/1.2 "Segoe UI", sans-serif; text-transform: none;
            }
            #${id}:hover { background: #146c43; }
            #${id}:disabled { opacity: .55; cursor: default; }
        `;
        doc.head.append(style);

        function sync() {
            const original = currentButton();
            let shortcut = doc.getElementById(id);
            if (!shortcut) {
                if (!original) return;
                const title = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6,legend,div,p,td,span,b,strong,font,label')]
                    .find(el => /^Cadastro\s+Eleitoral$/i.test(el.textContent.trim()));
                if (!title) return;
                let row = title;
                if (title.matches('td,span,b,strong,font,label')) {
                    row = doc.createElement('div');
                    if (title.matches('td')) {
                        row.append(...title.childNodes);
                        title.append(row);
                    } else {
                        title.before(row);
                        row.append(title);
                    }
                }
                row.classList.add('infodip-confirm-row');
                shortcut = doc.createElement('button');
                shortcut.id = id;
                shortcut.type = 'button';
                shortcut.textContent = 'Confirmar individualização';
                shortcut.addEventListener('click', event => {
                    event.stopPropagation();
                    const button = currentButton();
                    if (event.detail > 1 || !visible(frame) || individualizationDocument(frame) !== doc ||
                        !button || !visible(button) || button.matches(':disabled')) return;
                    button.click();
                });
                row.append(shortcut);
            }
            const disabled = !original || original.matches(':disabled') || !visible(original);
            if (shortcut.disabled !== disabled) shortcut.disabled = disabled;
        }
        // A pesquisa pode substituir os resultados e o botão sem recarregar o iframe.
        new MutationObserver(sync).observe(doc.body, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['disabled', 'hidden', 'style', 'class']
        });
        sync();
    }

    // O modal pode inserir o formulário na própria página ou em iframe.
    function electorGroups() {
        const groups = [];
        const collect = doc => {
            const radios = [...doc.querySelectorAll(ELECTOR_SELECTOR)].filter(visible);
            if (radios.length) groups.push(radios);
        };
        collect(document);
        for (const frame of document.querySelectorAll('iframe')) {
            if (!visible(frame)) continue;
            const doc = individualizationDocument(frame);
            if (doc) collect(doc);
        }
        return groups;
    }

    function findNewElectorGroup(previouslyVisible) {
        const groups = electorGroups();
        // Não mistura resultados preexistentes, nem escolhe entre grupos simultâneos.
        if (groups.length !== 1 || groups[0].some(radio => previouslyVisible.has(radio))) return null;
        return groups[0];
    }

    async function preselectFirstElector(previouslyVisible, signal) {
        let dialog = getOpenIndividualizationDialog();
        const dialogClosed = () => {
            const current = getOpenIndividualizationDialog();
            if (dialog && current !== dialog) return true;
            dialog ||= current;
            return false;
        };
        const result = await waitFor(() => {
            if (dialogClosed()) return { closed: true };
            if (isAlreadyIndividualized()) return { alreadyIndividualized: true };
            const radios = findNewElectorGroup(previouslyVisible);
            return radios ? { radios } : null;
        }, TEMPOS.ESPERA_ELEMENTOS, true, signal);
        if (leaving || signal.aborted || result?.closed || dialogClosed()) return;
        if (result?.alreadyIndividualized || isAlreadyIndividualized()) {
            log('Eleitor já individualizado. Pré-seleção cancelada.');
            return;
        }
        if (!result) {
            individualizationToast('Nenhum resultado disponível para pré-seleção. Confira a individualização.');
            return;
        }
        const radios = findNewElectorGroup(previouslyVisible);
        // Revalida a identidade e a ordem dos resultados antes de interagir.
        if (!radios || radios.length !== result.radios.length || radios.some((radio, i) => radio !== result.radios[i])) {
            individualizationToast('Os resultados foram alterados. Confira os dados e selecione manualmente.');
            return;
        }
        // Não substitui uma escolha manual ou uma seleção já existente.
        if (radios.some(radio => radio.checked)) {
            individualizationToast('Janela de individualização aberta. A seleção existente foi preservada. Revise os dados antes de confirmar.');
            return;
        }
        const first = radios[0];
        if (first.matches(':disabled')) {
            individualizationToast('Não foi possível pré-selecionar o primeiro eleitor. Confira os resultados.');
            return;
        }
        // A seleção é apenas provisória. Não aciona botões de confirmação.
        first.checked = true;
        const EventClass = first.ownerDocument.defaultView.Event;
        first.dispatchEvent(new EventClass('input', { bubbles: true }));
        if (signal.aborted || leaving || dialogClosed() || !first.isConnected) return;
        first.dispatchEvent(new EventClass('change', { bubbles: true }));
        if (signal.aborted || leaving || dialogClosed()) return;
        if (first.checked && first.isConnected && visible(first)) {
            // O INFODIP ordena os resultados por semelhança com a comunicação.
            individualizationToast('O eleitor mais semelhante foi pré-selecionado. Confira os dados antes de confirmar.');
        } else {
            individualizationToast('Não foi possível manter a pré-seleção do primeiro eleitor. Confira os resultados.');
        }
    }

    function renderButton(button) {
        const icon = busy
            ? '<svg class="infodip-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 1-9 9"/></svg>'
            : isList
                ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'
                : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 12 4 4L17 6M12 16l9-9"/></svg>';
        // Apenas ícones e textos fixos definidos pelo próprio script.
        button.innerHTML = icon + '<span>' + (busy ? 'Processando...' : buttonLabel.replace('&', '&amp;')) + '</span>';
        button.disabled = busy;
        button.setAttribute('aria-busy', String(busy));
    }

    function startNavigationTimeout(message) {
        clearTimeout(navigationTimer);
        navigationTimer = setTimeout(() => {
            clearState();
            setBusy(false);
            toast(message, 'error');
        }, TEMPOS.LIMITE_NAVEGACAO);
    }

    function setBusy(value) {
        busy = value;
        const button = document.getElementById(BUTTON_ID);
        if (button && button.disabled !== value) renderButton(button);
    }

    function createButton(action, reference = null) {
        if (document.getElementById(BUTTON_ID)) return;
        const button = document.createElement('button');
        button.id = BUTTON_ID;
        button.type = 'button';
        button.title = buttonLabel + ' (Shift + Alt + Backspace)';
        button.setAttribute('aria-keyshortcuts', 'Alt+Shift+Backspace');
        renderButton(button);
        button.addEventListener('click', () => action());
        const group = document.createElement('div');
        group.className = 'infodip-acoes';
        const toggle = createSkipToggle();
        for (const item of reference ? [button, toggle] : [toggle, button]) group.appendChild(item);
        if (reference) {
            const container = document.createElement('div');
            container.id = 'containerBotaoComunicacaoInfodip';
            container.appendChild(group);
            (reference.closest('center') || reference).insertAdjacentElement('afterend', container);
        } else {
            // A barra de abas acompanha o zoom e a largura disponível da página.
            const tabs = document.getElementById('tabs');
            if (tabs) {
                const anchor = document.createElement('div');
                anchor.id = 'infodipProcessarAnchor';
                group.classList.add('infodip-anchored');
                anchor.appendChild(group);
                tabs.insertAdjacentElement('beforebegin', anchor);
            } else {
                // Fallback para layouts que não possuem a barra de abas.
                group.classList.add('infodip-floating');
                document.body.appendChild(group);
            }
        }
        syncSkipToggle();
    }

    function setupShortcut(action) {
        document.addEventListener('keydown', event => {
            if (event.key !== 'Backspace' || !event.shiftKey || !event.altKey ||
                event.ctrlKey || event.metaKey || event.repeat || event.isComposing || event.defaultPrevented) return;
            // Não interfere na edição de campos de texto.
            if (event.target?.closest?.(EDITABLE_SELECTOR)) return;
            event.preventDefault();
            action();
        });
    }

    function isPendingCommunicationLink(link) {
        return link.isConnected && visible(link) &&
            link.pathname === base + 'detalhes.jsp' && link.origin === location.origin;
    }

    // O INFODIP marca o link da aba ativa com a classe "on" já no clique, antes de carregar a tabela.
    function isOtherTabActive() {
        const active = document.querySelector('#tabs_comunicacao a.on');
        return !!active && !active.querySelector('#aba_caixa_entrada');
    }

    function findInboxState() {
        if (isOtherTabActive()) return { otherTab: true };
        const links = document.querySelectorAll('#caixa_entrada_tb_dados a[href*="detalhes.jsp"]');
        const pending = [...links].filter(isPendingCommunicationLink);
        if (pending.length) return { links: pending };

        // No INFODIP, a tabela vazia de dados é acompanhada por uma tabela
        // com esta mensagem. A ausência de links, sozinha, não indica fim da carga.
        const empty = [...document.querySelectorAll('#caixa_entrada_dados table')]
            .some(table => visible(table) && table.textContent.trim() === 'Nenhuma comunicação encontrada.');
        return empty ? { empty: true } : null;
    }

    // Primeira pendente ainda não pulada. Sem opção, recomeça a lista ou, no avanço automático, para.
    function chooseNext(links, automatic) {
        if (!skipEnabled) return { link: links[0] };
        const skipped = getSkipped();
        const link = links.find(el => !skipped.has(communicationId(el.href)));
        if (link || !links.length) return { link };
        saveSkipped(new Set());
        return automatic ? { finished: true } : { link: links[0] };
    }

    function notifyOtherTab() {
        toast('Vá para a aba Caixa de Entrada para processar as comunicações.');
    }

    function notifyEmptyInbox() {
        toast('Nenhuma comunicação pendente localizada.');
    }

    async function openNext(automatic = false) {
        if (busy || leaving) return;
        let navigating = false;
        try {
            const initial = findInboxState();
            if (initial?.otherTab) {
                notifyOtherTab();
                return;
            }
            if (initial?.empty) {
                notifyEmptyInbox();
                return;
            }
            setBusy(true);
            const result = await (initial || waitFor(findInboxState));
            if (leaving) return;
            // A aba pode ter sido trocada durante o carregamento.
            if (result?.otherTab || isOtherTabActive()) {
                notifyOtherTab();
                return;
            }
            // Revalida o estado vazio antes do aviso, caso a listagem tenha mudado.
            if (result?.empty && findInboxState()?.empty) {
                notifyEmptyInbox();
                return;
            }
            const { link, finished } = chooseNext((result?.links || []).filter(isPendingCommunicationLink), automatic);
            if (finished) {
                toast('As comunicações restantes nesta lista foram puladas sem individualização. Clique em Processar para revê-las.', 'warning', TEMPOS.AVISO_FIM_DA_LISTA);
                return;
            }
            if (!link) {
                toast('Não foi possível localizar uma comunicação pendente. Confira a caixa de entrada.');
                return;
            }
            setState('individualize', link.href);
            link.click();
            navigating = true;
            if (!leaving) startNavigationTimeout('A próxima comunicação não foi aberta. Tente novamente.');
        } catch {
            clearState();
            toast('Não foi possível abrir a próxima comunicação.', 'error');
        } finally {
            if (!navigating) setBusy(false);
        }
    }

    function returnAndAdvance() {
        if (busy || leaving) return;
        individualizationController?.abort();
        dismissToast(true);
        setBusy(true);
        try {
            setState('next');
            startNavigationTimeout('O retorno à listagem não foi concluído. Tente novamente.');
            location.href = location.origin + base + 'index.jsp';
        } catch {
            clearTimeout(navigationTimer);
            clearState();
            setBusy(false);
            toast('Não foi possível retornar à listagem.', 'error');
        }
    }

    // Mantém uma única operação de individualização por vez, cancelável ao fechar ou sair.
    async function runIndividualization(task) {
        individualizationController?.abort();
        const controller = new AbortController();
        individualizationController = controller;
        const { signal } = controller;
        try {
            await task(signal);
        } catch {
            if (!leaving && !signal.aborted) log('Falha ao localizar ou acionar a individualização.');
        } finally {
            if (individualizationController === controller) individualizationController = undefined;
        }
    }

    // Registra os resultados já visíveis antes da abertura do modal e pré-seleciona os novos.
    async function preselectAfterOpening(signal, openDialog) {
        const previouslyVisible = new Set(electorGroups().flat());
        openDialog?.();
        try {
            await preselectFirstElector(previouslyVisible, signal);
        } catch {
            if (!leaving && !signal.aborted) individualizationToast('Não foi possível pré-selecionar o eleitor. Confira os resultados.');
        }
    }

    // Fluxo automático: localiza o link, abre o modal e pré-seleciona.
    async function individualize(signal) {
        log('Procurando o link Individualizar.');
        const found = await waitFor(findIndividualizationState, TEMPOS.ESPERA_ELEMENTOS, false, signal);
        if (leaving || signal.aborted) return;
        if (!found) {
            log('Link Individualizar não localizado ou ambíguo. Busca encerrada.');
            return;
        }
        // Verifica novamente antes do clique, caso o DOM tenha mudado.
        const current = findIndividualizationState();
        if (found.alreadyIndividualized || current?.alreadyIndividualized) {
            log('Eleitor já individualizado. Busca encerrada.');
            return;
        }
        if (!current) {
            log('Link Individualizar deixou de estar disponível. Busca encerrada.');
            return;
        }
        await preselectAfterOpening(signal, () => {
            current.link.click();
            log('Link Individualizar acionado.');
        });
    }

    // Clique do usuário no link: o INFODIP abre o modal e o script só pré-seleciona.
    function handleManualIndividualize(event) {
        // O clique do fluxo automático não é confiável (isTrusted) e já tem sua própria espera.
        if (!event.isTrusted || busy || leaving) return;
        if (!event.target?.closest?.(INDIVIDUALIZE_LINK_SELECTOR) || getOpenIndividualizationDialog()) return;
        log('Individualizar acionado manualmente.');
        runIndividualization(signal => preselectAfterOpening(signal));
    }

    function handleDetailsClick(event) {
        handleIndividualizationClose(event);
        handleManualIndividualize(event);
    }

    function installDetailsButton() {
        detailsButtonController?.abort();
        detailsButtonController = new AbortController();
        const { signal } = detailsButtonController;
        waitFor(findReturn, TEMPOS.ESPERA_ELEMENTOS, false, signal).then(reference => {
            if (leaving || signal.aborted) return;
            if (reference) createButton(returnAndAdvance, reference);
            else log('Botão Retornar não localizado.');
        }).catch(() => {
            if (!leaving && !signal.aborted) log('Falha ao localizar o botão Retornar.');
        });
    }

    // As abas Detalhes e Movimentação substituem o conteúdo da área, inclusive o botão do script.
    function watchDetailsArea() {
        const area = document.getElementById(DETAILS_AREA_ID);
        if (!area) return;
        new MutationObserver(() => {
            if (!leaving && !document.getElementById(BUTTON_ID)) installDetailsButton();
        }).observe(area, { childList: true });
    }

    function init() {
        // Evita duplicidade quando outra versão do script já está ativa.
        if (document.getElementById(BUTTON_ID)) return;
        loadSkipPreference();
        installStyle();
        window.addEventListener('pagehide', () => {
            if (isDetails) recordSkipped();
            leaving = true;
            individualizationController?.abort();
            clearTimeout(navigationTimer);
            dismissToast();
        });
        window.addEventListener('pageshow', event => {
            if (event.persisted) {
                leaving = false;
                setBusy(false);
                loadSkipPreference();
                syncSkipToggle();
                if (isDetails && !document.getElementById(BUTTON_ID)) installDetailsButton();
            }
        });
        if (isList) {
            createButton(openNext);
            setupShortcut(() => openNext());
            if (takeState('next')) openNext(true);
        } else {
            setupShortcut(returnAndAdvance);
            document.addEventListener('click', handleDetailsClick, true);
            document.addEventListener('load', event => installConfirmationShortcut(event.target), true);
            for (const frame of document.querySelectorAll('iframe')) installConfirmationShortcut(frame);
            const state = takeState('individualize');
            installDetailsButton();
            watchDetailsArea();
            // Somente comunicações abertas pelo fluxo do script.
            if (state && state.target === location.href) runIndividualization(individualize);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
