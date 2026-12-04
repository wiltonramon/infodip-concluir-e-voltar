const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../infodip-concluir-e-voltar.user.js'),'utf8');
const base='https://infodip.tse.jus.br/infodip/comunicacao/consulta/';
const store=new Map();
const tick=()=>new Promise(r=>setImmediate(r));
function page(name,{next=false,individual=false,duplicate=false,ret=true,storageError=false,results=0,selected=-1,disabledFirst=false,iframe=false}={}){
 const nodes=new Map(), handlers={}, observers=[], timers=new Map(), windowHandlers=new Map(), intervals=new Map(), durations=new Map(); let seq=0;
 const make=(props={})=>Object.assign({style:{},dataset:{},classList:{add(){}},getClientRects:()=>[{}],getAttribute(k){return this[k]},addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},appendChild(e){if(e.id)nodes.set(e.id,e)},closest(){return null},insertAdjacentElement(_,e){if(e.id)nodes.set(e.id,e)},remove(){nodes.delete(this.id)},click(){this.clicks=(this.clicks||0)+1}},props);
 const link=make({href:base+'detalhes.jsp?id=123',pathname:'/infodip/comunicacao/consulta/detalhes.jsp',origin:'https://infodip.tse.jus.br'});
 const ind=make({href:"javascript:showDialog('Individualização de Eleitor', '/infodip/comunicacao/formulario_individualizar.jsp?id=123&hash=abc', 950, 600)",textContent:'Individualizar'});
 const back=make({value:'Retornar'});
 let opened=false;
 const radios=Array.from({length:results},(_,i)=>make({checked:i===selected,isConnected:true,matches:()=>i===0&&disabledFirst,dispatchEvent(event){(this.events??=[]).push(event.type)}}));
 const doc={readyState:'complete',head:make(),body:make(),documentElement:{},createElement:()=>make(),getElementById:id=>nodes.get(id),addEventListener:(k,f)=>handlers[k]=f,querySelectorAll(s){if(s.startsWith('input[type="radio"]'))return opened&&!iframe?radios:[];if(s==='iframe')return opened&&iframe?[frame]:[];if(s.startsWith('#caixa'))return next?[link]:[];if(s.startsWith('a.postlink'))return individual?(duplicate?[ind,ind]:[ind]):[];return ret?[back]:[]}};
 const loc=new URL(base+name);
 const window={getComputedStyle:()=>({visibility:'visible'}),Event:class{constructor(type){this.type=type}},addEventListener(k,f){if(!windowHandlers.has(k))windowHandlers.set(k,new Set());windowHandlers.get(k).add(f)},removeEventListener(k,f){windowHandlers.get(k)?.delete(f)}};window.top=window.self=window;
 doc.defaultView=window;
 const nested={URL:'https://infodip.tse.jus.br/infodip/comunicacao/formulario_individualizar.jsp',defaultView:window,querySelectorAll:()=>radios};
 const frame=make({contentDocument:nested});
 radios.forEach(r=>r.ownerDocument=iframe?nested:doc);
 ind.click=function(){this.clicks=(this.clicks||0)+1;opened=true};
 
 const ctx={document:doc,window,location:loc,sessionStorage:{setItem:(k,v)=>{if(storageError)throw Error("storage");store.set(k,v)},getItem:k=>{if(storageError)throw Error("storage");return store.get(k)||null},removeItem:k=>{if(storageError)throw Error("storage");store.delete(k)}},console:{info(){}},URL,getComputedStyle:()=>({visibility:'visible'}),MutationObserver:class{constructor(f){this.f=f;observers.push(this)}observe(){}disconnect(){this.stopped=true}},setTimeout:(f,ms)=>{timers.set(++seq,f);durations.set(seq,ms);return seq},clearTimeout:id=>{timers.delete(id);durations.delete(id)},setInterval:f=>{intervals.set(++seq,f);return seq},clearInterval:id=>intervals.delete(id)};
 vm.runInNewContext(source,ctx);
 return {nodes,handlers,observers,timers,intervals,durations,radios,link,ind,loc,emit(k,event={}){for(const f of [...(windowHandlers.get(k)||[])])f(event)},showNext(){next=true;for(const o of observers)if(!o.stopped)o.f()}};
}
(async()=>{
 let p=page('index.jsp',{next:true});p.nodes.get('botaoComunicacaoInfodip').click();await tick();assert.equal(p.link.clicks,1);
 p=page('detalhes.jsp?id=123',{individual:true});await tick();assert.equal(p.ind.clicks,1);assert(!p.nodes.has("infodipConclusaoToast"));assert(p.nodes.has('botaoComunicacaoInfodip'));p.emit('pagehide');await tick();assert(p.observers.every(o=>o.stopped));assert.equal(p.intervals.size,0);p.emit('pageshow',{persisted:true});
 p.nodes.get('botaoComunicacaoInfodip').click();assert.equal(p.loc.pathname,'/infodip/comunicacao/consulta/index.jsp');
 p=page('index.jsp',{next:true});await tick();assert.equal(p.link.clicks,1);
 p=page('detalhes.jsp?id=123',{individual:true,duplicate:true});await tick();assert.equal(p.ind.clicks,undefined);for(const f of [...p.timers.values()])f();await tick();assert(p.observers.every(o=>o.stopped));
 p=page('detalhes.jsp?id=123',{individual:true});await tick();assert.equal(p.ind.clicks,undefined);
 p=page('index.jsp',{next:true});p.handlers.keydown({key:'Backspace',altKey:true,shiftKey:true,target:{closest:()=>true},preventDefault(){throw Error('editing blocked')}});await tick();assert.equal(p.link.clicks,undefined);
 store.clear();
 p=page('index.jsp',{next:true});
 let btn=p.nodes.get('botaoComunicacaoInfodip');
 assert(btn.innerHTML.includes('Processar'));assert(btn.innerHTML.includes('<svg'));assert.equal(btn['aria-keyshortcuts'],'Alt+Shift+Backspace');
 btn.click();assert(btn.disabled);assert(btn.innerHTML.includes('Processando...'));assert.equal(btn['aria-busy'],'true');btn.click();await tick();assert.equal(p.link.clicks,1);
 for(const f of [...p.timers.values()])f();assert(!btn.disabled);assert(btn.innerHTML.includes('Processar'));assert.equal(p.nodes.get('infodipConclusaoToast').dataset.type,'error');assert.equal(p.nodes.get('infodipConclusaoToast').dataset.position,'center');
 store.clear();
 p=page('index.jsp');btn=p.nodes.get('botaoComunicacaoInfodip');btn.click();p.showNext();await tick();assert.equal(p.link.clicks,1);assert(p.observers.every(o=>o.stopped));p.emit('pagehide');assert.equal(p.timers.size,0);p.emit('pageshow',{persisted:true});assert(!btn.disabled);
 store.clear();
 p=page('index.jsp',{next:true,storageError:true});btn=p.nodes.get('botaoComunicacaoInfodip');btn.click();await tick();assert(!btn.disabled);assert.equal(p.link.clicks,undefined);assert.equal(p.nodes.get('infodipConclusaoToast').dataset.type,'error');assert.equal(p.nodes.get('infodipConclusaoToast').dataset.position,'center');
 store.clear();
 p=page('index.jsp');btn=p.nodes.get('botaoComunicacaoInfodip');btn.click();p.emit('pagehide');await tick();assert(p.observers.every(o=>o.stopped));assert.equal(p.timers.size,0);assert(!p.nodes.has('infodipConclusaoToast'));
 async function auto(options){store.clear();store.set('infodip.concluirVoltar.v2',JSON.stringify({stage:'individualize',target:base+'detalhes.jsp?id=123',expires:Date.now()+60000}));const x=page('detalhes.jsp?id=123',{individual:true,...options});await tick();await tick();return x}
 p=await auto({results:3});assert(p.radios[0].checked);assert(!p.radios[1].checked);assert.deepEqual(p.radios[0].events,['input','change']);assert.equal(p.nodes.get('infodipConclusaoToast').dataset.type,'warning');assert.equal(p.nodes.get('infodipConclusaoToast').dataset.position,'top');assert.equal(p.nodes.get('infodipConclusaoToast').textContent,'Janela de individualização aberta. O primeiro eleitor foi pré-selecionado. Revise os dados antes de confirmar.');assert.deepEqual([...p.durations.values()],[6000]);
 p=await auto({results:2,iframe:true});assert(p.radios[0].checked);assert(!p.radios[1].checked);
 p=await auto({results:2,selected:1});assert(!p.radios[0].checked);assert(p.radios[1].checked);assert(!p.radios[0].events);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('seleção existente foi preservada'));assert.deepEqual([...p.durations.values()],[6000]);
 p=await auto({results:2,disabledFirst:true});assert(p.radios.every(r=>!r.checked));
 p=await auto({results:0});for(const f of [...p.timers.values()])f();await tick();assert.equal(p.intervals.size,0);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('Nenhum resultado'));assert([...p.durations.values()].includes(6000));
 store.clear();p=page('detalhes.jsp?id=123',{individual:true,results:2});await tick();assert(p.radios.every(r=>!r.checked));
 console.log('PASS: pré-seleção do primeiro, iframe, preservação da escolha prévia, primeiro desabilitado, ausência de resultado e consulta manual.');
 console.log('PASS: ícones, atalho acessível, carregamento, clique duplicado, falha de navegação, DOM tardio, pagehide, BFCache e armazenamento indisponível.');
 console.log('PASS: Processar, individualizar, retornar, avanço automático, ambiguidade, acesso manual, limpeza e atalho em campos.');
})().catch(e=>{console.error(e);process.exit(1)});
