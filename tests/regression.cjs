const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../infodip-concluir-e-voltar.user.js'),'utf8');
assert(source.includes('position: absolute; right: 0; bottom: 1px;'));
assert(source.includes('left: min(calc(50% + 460px), calc(100% - 8px));'));
const base='https://infodip.tse.jus.br/infodip/comunicacao/consulta/';
const store=new Map(), local=new Map();
const tick=()=>new Promise(r=>setImmediate(r));
function page(name,{next=false,individual=false,duplicate=false,ret=true,storageError=false,results=0,selected=-1,disabledFirst=false,iframe=false,already=false,multipleGroups=false,preexisting=false,hasTabs=true,empty=false,emptyHidden=false,links=null,tab=null,area=false}={}){
 const nodes=new Map(), handlers={}, observers=[], timers=new Map(), windowHandlers=new Map(), intervals=new Map(), durations=new Map(), logs=[]; let seq=0;
 const make=(props={})=>Object.assign({style:{},dataset:{},classList:{add(){}},getClientRects:()=>[{}],getAttribute(k){return this[k]},addEventListener(k,f){this[k]=f},setAttribute(k,v){this[k]=v},appendChild(e){if(e.id)nodes.set(e.id,e)},closest(){return null},insertAdjacentElement(_,e){if(e.id)nodes.set(e.id,e)},remove(){nodes.delete(this.id)},click(){this.clicks=(this.clicks||0)+1}},props);
 if(hasTabs&&(!name||name==='index.jsp'))nodes.set('tabs',make({id:'tabs',insertAdjacentElement(position,e){assert.equal(position,'beforebegin');nodes.set(e.id,e)}}));
 if(area)nodes.set('tabs_detalhes_area',make({id:'tabs_detalhes_area'}));
 const link=make({isConnected:true,href:base+'detalhes.jsp?id=123',pathname:'/infodip/comunicacao/consulta/detalhes.jsp',origin:'https://infodip.tse.jus.br'});
 const ind=make({href:"javascript:showDialog('Individualização de Eleitor', '/infodip/comunicacao/formulario_individualizar.jsp?id=123&hash=abc', 950, 600)",textContent:'Individualizar'});
 const back=make({value:'Retornar'});
 let opened=false, failSearch=false;
 const radios=Array.from({length:results},(_,i)=>make({checked:i===selected,isConnected:true,getClientRects:()=>opened?[{}]:[],matches:()=>i===0&&disabledFirst,dispatchEvent(event){(this.events??=[]).push(event.type)}}));
 const oldRadio=make({checked:false,isConnected:true});
 const doc={readyState:'complete',head:make(),body:make(),documentElement:{},createElement:()=>make(),getElementById:id=>nodes.get(id),addEventListener:(k,f)=>handlers[k]=f,querySelector(s){assert.equal(s,'#tabs_comunicacao a.on');return tab&&{querySelector:q=>q==='#aba_caixa_entrada'&&tab==='entrada'?{}:null}},querySelectorAll(s){if(s.startsWith('input[type="radio"]'))return [...(preexisting?[oldRadio]:[]),...(opened&&(!iframe||multipleGroups)?radios:[])];if(s==='iframe')return opened&&(iframe||multipleGroups)?[frame]:[];if(s==='span.fontBlackBold'&&failSearch)throw Error('falha no DOM');if(s==='span.fontBlackBold')return already?[make({textContent:' INDIVIDUALIZAÇÃO '})]:[];if(s==='#caixa_entrada_dados table')return empty?[make({textContent:'Nenhuma comunicação encontrada.',getClientRects:()=>emptyHidden?[]:[{}]})]:[];if(s.startsWith('#caixa'))return links||(next?[link]:[]);if(s.startsWith('a.postlink'))return individual?(duplicate?[ind,ind]:[ind]):[];return ret?[back]:[]}};
 const loc=new URL(base+name);
 const window={getComputedStyle:()=>({visibility:'visible'}),Event:class{constructor(type){this.type=type}},addEventListener(k,f){if(!windowHandlers.has(k))windowHandlers.set(k,new Set());windowHandlers.get(k).add(f)},removeEventListener(k,f){windowHandlers.get(k)?.delete(f)}};window.top=window.self=window;
 doc.defaultView=window;
 const nested={URL:'https://infodip.tse.jus.br/infodip/comunicacao/formulario_individualizar.jsp',defaultView:window,querySelectorAll:()=>radios};
 const frame=make({contentDocument:nested});
 const dialog=make({id:'infodip_dlg',parentElement:doc.body,querySelector:()=>frame,getClientRects:()=>opened?[{}]:[]});
 const closeButton=make({closest:s=>s==='#infodip_dlg'?dialog:null});
 radios.forEach(r=>r.ownerDocument=iframe?nested:doc);
 ind.click=function(){this.clicks=(this.clicks||0)+1;opened=true;nodes.set(dialog.id,dialog)};
 
 const ctx={document:doc,window,location:loc,sessionStorage:{setItem:(k,v)=>{if(storageError)throw Error("storage");store.set(k,v)},getItem:k=>{if(storageError)throw Error("storage");return store.get(k)||null},removeItem:k=>{if(storageError)throw Error("storage");store.delete(k)}},console:{info(...args){logs.push(args.join(" "))}},URL,AbortController,getComputedStyle:()=>({visibility:'visible'}),MutationObserver:class{constructor(f){this.f=f;observers.push(this)}observe(){}disconnect(){this.stopped=true}},setTimeout:(f,ms)=>{timers.set(++seq,f);durations.set(seq,ms);return seq},clearTimeout:id=>{timers.delete(id);durations.delete(id)},setInterval:f=>{intervals.set(++seq,f);return seq},clearInterval:id=>intervals.delete(id)};
 ctx.localStorage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)};
 vm.runInNewContext(source,ctx);
 return {setTab(t){tab=t;for(const o of observers)if(!o.stopped)o.f()},nodes,handlers,observers,timers,intervals,durations,logs,radios,oldRadio,link,ind,loc,manual(isTrusted=true){handlers.click({isTrusted,target:{closest:s=>s.startsWith('a.postlink')?ind:null}});ind.click();for(const f of [...intervals.values()])f()},poll(){for(const f of [...intervals.values()])f()},closeModal(){handlers.click?.({target:{closest:s=>s==='#infodip_dlg button[name="close"]'?closeButton:null}});opened=false;},hideModal(){opened=false;for(const o of observers)if(!o.stopped)o.f()},removeModal(){opened=false;nodes.delete(dialog.id);for(const o of observers)if(!o.stopped)o.f()},emit(k,event={}){for(const f of [...(windowHandlers.get(k)||[])])f(event)},failSearch(){failSearch=true;for(const o of observers)if(!o.stopped)o.f()},showReturn(){ret=true;for(const o of observers)if(!o.stopped)o.f()},showAlready(){already=true;for(const o of observers)if(!o.stopped)o.f()},showIndividual(){individual=true;for(const o of observers)if(!o.stopped)o.f()},showEmpty(){empty=true;for(const o of observers)if(!o.stopped)o.f()},showNext(){next=true;for(const o of observers)if(!o.stopped)o.f()}};
}
(async()=>{
 let p=page('index.jsp',{next:true});assert(p.nodes.has('infodipProcessarAnchor'));const fallback=page('index.jsp',{hasTabs:false});assert(fallback.nodes.has('botaoComunicacaoInfodip'));assert(!fallback.nodes.has('infodipProcessarAnchor'));p.nodes.get('botaoComunicacaoInfodip').click();await tick();assert.equal(p.link.clicks,1);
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
 p=await auto({results:3});assert(p.radios[0].checked);assert(!p.radios[1].checked);assert.deepEqual(p.radios[0].events,['input','change']);assert.equal(p.nodes.get('infodipConclusaoToast').dataset.type,'warning');assert.equal(p.nodes.get('infodipConclusaoToast').dataset.position,'top');assert.equal(p.nodes.get('infodipConclusaoToast').textContent,'O eleitor mais semelhante foi pré-selecionado. Confira os dados antes de confirmar.');assert.deepEqual([...p.durations.values()],[6000]);
 p=await auto({results:2,iframe:true});assert(p.radios[0].checked);assert(!p.radios[1].checked);
 p=await auto({results:2,selected:1});assert(!p.radios[0].checked);assert(p.radios[1].checked);assert(!p.radios[0].events);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('seleção existente foi preservada'));assert.deepEqual([...p.durations.values()],[6000]);
 p=await auto({results:2,disabledFirst:true});assert(p.radios.every(r=>!r.checked));
 p=await auto({results:0});for(const f of [...p.timers.values()])f();await tick();assert.equal(p.intervals.size,0);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('Nenhum resultado'));assert([...p.durations.values()].includes(6000));
 store.clear();p=page('detalhes.jsp?id=123',{individual:true,results:2});await tick();assert(p.radios.every(r=>!r.checked));
 p=await auto({already:true,results:2});assert.equal(p.ind.clicks,undefined);assert(p.logs.some(l=>l.includes('Eleitor já individualizado')));assert(!p.nodes.has('infodipConclusaoToast'));assert.equal(p.timers.size,0);assert(!p.nodes.get('botaoComunicacaoInfodip').disabled);
 p=await auto({individual:false});assert(!p.nodes.get('botaoComunicacaoInfodip').disabled);assert(!p.nodes.has('infodipConclusaoToast'));p.showAlready();await tick();assert(p.observers.every(o=>o.stopped));assert.equal(p.timers.size,0);assert(p.logs.some(l=>l.includes('Eleitor já individualizado')));p.showIndividual();await tick();assert.equal(p.ind.clicks,undefined);
 p=await auto({individual:false});for(const f of [...p.timers.values()])f();await tick();assert(!p.nodes.has('infodipConclusaoToast'));assert(p.logs.some(l=>l.includes('não localizado')));assert(!p.nodes.get('botaoComunicacaoInfodip').disabled);
 p=await auto({individual:false});p.nodes.get('botaoComunicacaoInfodip').click();await tick();assert(p.observers.every(o=>o.stopped));p.showIndividual();await tick();assert.equal(p.ind.clicks,undefined);assert(p.nodes.get('botaoComunicacaoInfodip').disabled);
 p=await auto({individual:false});p.failSearch();await tick();assert(p.observers.every(o=>o.stopped));assert.equal(p.timers.size,0);assert(p.logs.some(l=>l.includes('Falha ao localizar')));assert(!p.nodes.has('infodipConclusaoToast'));
 p=await auto({results:2,multipleGroups:true});assert(p.radios.every(r=>!r.checked));p.emit('pagehide');await tick();assert.equal(p.intervals.size,0);
 p=await auto({results:2,preexisting:true});assert(p.radios.every(r=>!r.checked));assert(!p.oldRadio.checked);p.emit('pagehide');await tick();
 p=await auto({results:0});p.showAlready();await tick();assert(p.logs.some(l=>l.includes('Pré-seleção cancelada')));assert(!p.nodes.has('infodipConclusaoToast'));assert.equal(p.intervals.size,0);
 store.clear();p=page('detalhes.jsp?id=123',{ret:false});p.emit('pagehide');await tick();p.emit('pageshow',{persisted:true});p.showReturn();await tick();assert(p.nodes.has('botaoComunicacaoInfodip'));
 p=await auto({results:2});assert(p.nodes.has('infodipConclusaoToast'));p.closeModal();assert(!p.nodes.has('infodipConclusaoToast'));assert.equal(p.timers.size,0);
 p=await auto({results:0});assert(p.intervals.size>0);p.closeModal();await tick();assert.equal(p.intervals.size,0);assert.equal(p.timers.size,0);assert(!p.nodes.has('infodipConclusaoToast'));
 p=await auto({results:2});p.handlers.click({target:{closest:()=>null}});assert(p.nodes.has('infodipConclusaoToast'));p.emit('pagehide');
 p=await auto({results:2});assert(p.nodes.has('infodipConclusaoToast'));p.hideModal();assert(!p.nodes.has('infodipConclusaoToast'));assert.equal(p.timers.size,0);assert(p.observers.every(o=>o.stopped));
 p=await auto({results:0});p.hideModal();await tick();assert(!p.nodes.has('infodipConclusaoToast'));assert.equal(p.intervals.size,0);assert.equal(p.timers.size,0);
 p=await auto({results:2});p.removeModal();assert(!p.nodes.has('infodipConclusaoToast'));assert(p.observers.every(o=>o.stopped));
 p=await auto({results:2});for(const f of [...p.timers.values()])f();assert(!p.nodes.has('infodipConclusaoToast'));assert(p.observers.every(o=>o.stopped));assert.equal(p.timers.size,0);
 p=await auto({results:2});p.nodes.get('botaoComunicacaoInfodip').click();assert(!p.nodes.has('infodipConclusaoToast'));assert(p.observers.every(o=>o.stopped));
 store.clear();p=page('index.jsp',{next:true});p.nodes.get('botaoComunicacaoInfodip').click();p.link.isConnected=false;await tick();assert.equal(p.link.clicks,undefined);assert(!p.nodes.get('botaoComunicacaoInfodip').disabled);
 store.clear();p=page('index.jsp',{empty:true});let emptyButton=p.nodes.get('botaoComunicacaoInfodip');emptyButton.click();assert(!emptyButton.disabled);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('Nenhuma comunicação pendente'));assert.deepEqual([...p.durations.values()],[2500]);assert.equal(p.observers.length,0);
 store.clear();p=page('index.jsp');emptyButton=p.nodes.get('botaoComunicacaoInfodip');emptyButton.click();assert(emptyButton.disabled);assert([...p.durations.values()].includes(20000));p.showEmpty();await tick();assert(!emptyButton.disabled);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('Nenhuma comunicação pendente'));assert(p.observers.every(o=>o.stopped));assert.deepEqual([...p.durations.values()],[2500]);
 store.clear();p=page('index.jsp',{next:true,empty:true});p.nodes.get('botaoComunicacaoInfodip').click();await tick();assert.equal(p.link.clicks,1);assert(!p.nodes.has('infodipConclusaoToast'));
 store.clear();p=page('index.jsp',{empty:true,emptyHidden:true});p.nodes.get('botaoComunicacaoInfodip').click();assert(p.nodes.get('botaoComunicacaoInfodip').disabled);assert(!p.nodes.has('infodipConclusaoToast'));p.showNext();await tick();assert.equal(p.link.clicks,1);
 store.clear();store.set('infodip.concluirVoltar.v2',JSON.stringify({stage:'next',expires:Date.now()+60000}));p=page('index.jsp',{empty:true});assert(!p.nodes.get('botaoComunicacaoInfodip').disabled);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('Nenhuma comunicação pendente'));assert.deepEqual([...p.durations.values()],[2500]);
 // Só processa com a aba Caixa de Entrada selecionada.
 const TAB='Vá para a aba Caixa de Entrada para processar as comunicações.',warned=x=>x.nodes.get('infodipConclusaoToast')?.textContent===TAB;
 store.clear();p=page('index.jsp',{next:true,tab:'diligencia'});let pb=p.nodes.get('botaoComunicacaoInfodip');pb.click();await tick();assert(warned(p));assert(!p.link.clicks);assert(!pb.disabled);assert.equal(p.observers.length,0);assert(!store.size);
 p.setTab('entrada');pb.click();await tick();assert.equal(p.link.clicks,1);
 store.clear();p=page('index.jsp',{next:true,tab:'diligencia'});p.handlers.keydown({key:'Backspace',altKey:true,shiftKey:true,target:{closest:()=>null},preventDefault(){}});await tick();assert(warned(p));assert(!p.link.clicks);
 store.clear();p=page('index.jsp',{tab:'entrada'});pb=p.nodes.get('botaoComunicacaoInfodip');pb.click();assert(pb.disabled);p.setTab('arquivadas');await tick();assert(warned(p));assert(!pb.disabled);p.showNext();await tick();assert(!p.link.clicks);
 store.clear();store.set('infodip.concluirVoltar.v2',JSON.stringify({stage:'next',expires:Date.now()+60000}));p=page('index.jsp',{next:true,tab:'diligencia'});await tick();assert(warned(p));assert(!p.link.clicks);
 store.clear();console.log('PASS: aba diferente da Caixa de Entrada, atalho, troca durante a espera e avanço automático.');
 // Clique manual em Individualizar.
 const manual=async(o,t)=>{store.clear();const x=page('detalhes.jsp?id=123',{individual:true,...o});await tick();x.manual(t);await tick();await tick();return x};
 for(const iframe of [false,true]){p=await manual({results:3,iframe});assert(p.radios[0].checked);assert(!p.radios[1].checked);assert.deepEqual(p.radios[0].events,['input','change']);assert.equal(p.ind.clicks,1);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('pré-selecionado'));assert.equal(p.intervals.size,0);}
 p=await manual({results:2,selected:1});assert(!p.radios[0].checked);assert(p.radios[1].checked);
 p=await manual({results:2},false);assert(p.radios.every(r=>!r.checked));
 p=await manual({results:2,already:true});assert(p.radios.every(r=>!r.checked));
 p=await manual({results:0});assert(p.intervals.size>0);p.closeModal();await tick();assert.equal(p.intervals.size,0);assert(!p.nodes.has('infodipConclusaoToast'));
 p=await auto({individual:false,results:2});p.manual();await tick();await tick();assert(p.radios[0].checked);assert.equal(p.ind.clicks,1);assert.equal(p.intervals.size,0);
 console.log('PASS: clique manual, iframe, escolha preservada, clique sintético, já individualizado, fechamento, precedência.');
 p=await auto({results:1});assert(p.nodes.get('infodipConclusaoToast').textContent==='O eleitor mais semelhante foi pré-selecionado. Confira os dados antes de confirmar.');
 // Pular comunicações das quais o usuário saiu sem individualizar.
 const SK='infodip.comunicacoesPuladas',TG='infodipPularNaoIndividualizadas';
 const mk=id=>({isConnected:true,href:base+'detalhes.jsp?idc='+id+'&hash=x',pathname:'/infodip/comunicacao/consulta/detalhes.jsp',origin:'https://infodip.tse.jus.br',getClientRects:()=>[{}],click(){this.clicks=(this.clicks||0)+1}});
 const next=()=>store.set('infodip.concluirVoltar.v2',JSON.stringify({stage:'next',expires:Date.now()+60000}));
 const leave=async(id,o={})=>{const x=page('detalhes.jsp?idc='+id+'&hash=x',{individual:true,...o});await tick();x.nodes.get('botaoComunicacaoInfodip').click();x.emit('pagehide')};
 store.clear();await leave(1);assert.equal(store.get(SK),'["1"]');
 let L=[mk(1),mk(2)];p=page('index.jsp',{links:L});await tick();assert(!L[0].clicks);assert.equal(L[1].clicks,1);assert(p.nodes.get(TG).checked);assert.equal(p.nodes.get(TG).infodipLabel.textContent,'Pular não individualizadas (1)');
 await leave(2);L=[mk(1),mk(2)];p=page('index.jsp',{links:L});await tick();assert(!L[0].clicks&&!L[1].clicks);assert(p.nodes.get('infodipConclusaoToast').textContent.includes('foram puladas'));assert(!p.nodes.get('botaoComunicacaoInfodip').disabled);assert(!store.has(SK));
 p.nodes.get('botaoComunicacaoInfodip').click();await tick();assert.equal(L[0].clicks,1);
 store.clear();store.set(SK,'["1"]');L=[mk(1)];p=page('index.jsp',{links:L});p.nodes.get('botaoComunicacaoInfodip').click();await tick();assert.equal(L[0].clicks,1);
 store.clear();store.set(SK,'["1"]');await leave(1,{already:true});assert(!store.has(SK));
 store.clear();p=page('detalhes.jsp?idc=7&hash=x',{individual:true});await tick();p.emit('pagehide');assert.equal(store.get(SK),'["7"]');
 let tg=p.nodes.get(TG);tg.checked=false;tg.change();assert(!store.has(SK));assert.equal(local.get('infodip.pularNaoIndividualizadas'),'nao');
 store.clear();await leave(1);assert(!store.has(SK));L=[mk(1),mk(2)];p=page('index.jsp',{links:L});await tick();assert.equal(L[0].clicks,1);assert(!p.nodes.get(TG).checked);
 tg=p.nodes.get(TG);tg.checked=true;tg.change();assert.equal(local.get('infodip.pularNaoIndividualizadas'),'sim');
 store.clear();store.set(SK,'{ruim');next();L=[mk(1)];page('index.jsp',{links:L});await tick();assert.equal(L[0].clicks,1);
 local.clear();store.clear();
 // Sem o link Individualizar (em diligência): não conta como pulada; antes de carregar, nada muda.
 await leave(5,{individual:false});assert(!store.has(SK));
 store.set(SK,'["5"]');await leave(5,{individual:false});assert(!store.has(SK));
 store.set(SK,'["5"]');p=page('detalhes.jsp?idc=5&hash=x',{ret:false});await tick();p.emit('pagehide');assert.equal(store.get(SK),'["5"]');store.clear();
 // Troca entre as abas Detalhes e Movimentação: o botão volta uma única vez, e o conteúdo tardio também é atendido.
 p=page('detalhes.jsp?idc=8&hash=x',{area:true});await tick();const AB='botaoComunicacaoInfodip',redraw=()=>{for(const o of p.observers)if(!o.stopped)o.f()};
 const first=p.nodes.get(AB);assert(first);redraw();await tick();assert.strictEqual(p.nodes.get(AB),first);
 for(let i=0;i<3;i++){p.nodes.delete(AB);redraw();redraw();await tick();assert(p.nodes.has(AB));}
 assert.equal(p.observers.filter(o=>!o.stopped).length,1);assert.equal(p.timers.size,0);
 p.emit('pagehide');p.nodes.delete(AB);redraw();await tick();assert(!p.nodes.has(AB));
 p=page('detalhes.jsp?idc=8&hash=x',{area:true,ret:false});await tick();for(const f of [...p.timers.values()])f();await tick();assert(!p.nodes.has(AB));p.showReturn();await tick();assert(p.nodes.has(AB));store.clear();
 console.log('PASS: comunicação sem Individualizar, conteúdo não carregado, troca de abas nos detalhes e conteúdo tardio.');
 console.log('PASS: pular não individualizadas, fim da lista, recomeço, saída por outros meios, preferência salva e dados inválidos.');
 // Formulário de individualização carregado manualmente em iframe.
 store.clear();
 p=page('detalhes.jsp?id=123');
 const title={textContent:'Cadastro Eleitoral',matches:()=>false,classList:{add(c){assert.equal(c,'infodip-confirm-row')}},append(el){this.child=el}};
 const native=()=>({getClientRects:()=>[{}],matches(){return !!this.disabled},click(){this.calls=(this.calls||0)+1}});
 let original=native();
 const modalDoc={
  URL:'https://infodip.tse.jus.br/infodip/comunicacao/formulario_individualizar.jsp',
  documentElement:{dataset:{}},body:{},head:{append(){}},
  createElement:()=>({disabled:false,addEventListener(k,f){this[k]=f}}),
  getElementById:id=>title.child?.id===id?title.child:null,
  querySelectorAll:s=>s.startsWith('input')?(original?[original]:[]):[title]
 };
 const target={matches:()=>true,contentDocument:modalDoc,getClientRects:()=>[{}]};
 p.handlers.load({target});
 const shortcut=title.child, sync=p.observers.at(-1).f;
 assert.equal(shortcut.type,'button');
 assert.equal(shortcut.textContent,'Confirmar individualização');
 p.handlers.load({target});sync();assert.strictEqual(title.child,shortcut);
 assert(!original.calls);
 const confirmClick=(detail=1)=>shortcut.click({detail,stopPropagation(){}});
 confirmClick();confirmClick(2);assert.equal(original.calls,1);
 original.disabled=true;sync();assert(shortcut.disabled);confirmClick();assert.equal(original.calls,1);
 original=null;sync();assert(shortcut.disabled);
 original=native();sync();assert(!shortcut.disabled);confirmClick();assert.equal(original.calls,1);
 target.contentDocument=null;confirmClick();assert.equal(original.calls,1);
 console.log('PASS: atalho manual, clique duplo, botão desabilitado, removido ou substituído e iframe desconectado.');
 console.log('PASS: caixa vazia imediata, carregamento tardio, prioridade do link, indicador oculto e retorno automático.');
 console.log('PASS: modal ocultado ou removido, expiração do aviso, retorno e link desconectado.');
 console.log('PASS: fechamento do modal remove aviso e cancela espera; cliques alheios não interferem.');
 console.log('PASS: falhas assíncronas, grupos ambíguos, resultados preexistentes, marcador após abertura e restauração do botão.');
 console.log('PASS: busca silenciosa, marcador prévio e tardio, prioridade do marcador, timeout e cancelamento no retorno.');
 console.log('PASS: pré-seleção do primeiro, iframe, preservação da escolha prévia, primeiro desabilitado, ausência de resultado e consulta manual.');
 console.log('PASS: ícones, atalho acessível, carregamento, clique duplicado, falha de navegação, DOM tardio, pagehide, BFCache e armazenamento indisponível.');
 console.log('PASS: Processar, individualizar, retornar, avanço automático, ambiguidade, acesso manual, limpeza e atalho em campos.');
})().catch(e=>{console.error(e);process.exit(1)});
