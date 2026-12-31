window.raidRead=k=>{try{return localStorage.getItem('pad.'+k)||'0'}catch{return '0'}};
window.raidWrite=(k,v)=>{try{localStorage.setItem('pad.'+k,v);return 1}catch{return 0}};
(()=>{
const canvas=document.querySelector('#canvas'), body=document.body;
body.insertAdjacentHTML('beforeend','<div id="pad"><div class="stick" id="walk"><i></i><span>ХОД</span></div><div class="stick" id="aim"><i></i><span>ОГОНЬ</span></div></div>');
const pad=document.querySelector('#pad'),held=new Set(),sticks=new Map();
let throttle=1,queue=[], pointer=[800,360], aim=null, moving=[], firing=false, mouse=false, active=false, ready=false, drag=null;
if(navigator.maxTouchPoints||matchMedia("(pointer:coarse)").matches||/^(ios|android|android_x)$/.test(window.Telegram?.WebApp?.platform))body.classList.add('touch');
const actions=document.createElement('div');actions.id='actions';pad.append(actions);
window.phoneEvent=e=>queue.push(e);
for(const [title,key,left,style] of [['Пауза',27,22,''],['Сумка',9,32,''],['Смена',0,42,'combat'],['Свет',102,52,'combat'],['Граната',113,62,'combat'],['Победить',101,43,'choice'],['Пощадить',102,56,'choice'],['Меню',13,45,'end']]){
 const btn=document.createElement('button');btn.textContent=title;btn.dataset.action=key;btn.className=style;
 btn.onpointerdown=e=>{e.preventDefault();queue.push([key,null])};actions.append(btn)
}
function release(){
 throttle=1;held.clear();aim=null;firing=mouse=false;moving=[];drag=null;
 for(const el of sticks.values())el.firstChild.style.transform='';
 sticks.clear();
}
function reset(){raidAudio.pause();release();active=false;queue=[['up',pointer],['pause',null]]}
window.addEventListener('blur',reset);
window.addEventListener('focus',()=>{if(ready&&!background){active=true;raidAudio.resume()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
window.addEventListener('resize',()=>{release();if(innerWidth<innerHeight&&body.classList.contains('touch'))reset()});
let playView=false,layout,resizeFrame,resizeTimer,canFull=false;
let tg=null,backVisible=false,tipTimer,background=false;
let fsEvent='init',requests=0;let pendingFull=null,fullTimer,autoRetry=false;
const handheld=()=>/^(ios|android|android_x)$/.test(tg?.platform);
function measure(){
 const vv=window.visualViewport;
 // Render to the visible WebView, not the last (possibly pre-rotation)
 // Telegram sheet height. Only interactive layers need sheet bounds.
 const fill=!!tg?.isFullscreen && (!vv || vv.scale===1);
 const width=Math.ceil(fill?Math.max(innerWidth,vv?.width||0):vv?.width||innerWidth);
 const height=Math.ceil(fill?Math.max(innerHeight,vv?.height||0):vv?.height||innerHeight);
 if(width<1||height<1)return;
 const sheet=Number(tg?.viewportHeight);
 const covered=tg && !full() && tg.isExpanded===false && sheet>0 ? Math.max(0,height-sheet):0;
 const root=document.documentElement;
 root.style.setProperty('--covered',covered+'px');
 root.style.setProperty('--vw',width+'px');
 root.style.setProperty('--vh',height+'px');
 root.style.setProperty('--x',(vv?.offsetLeft||0)+'px');
 root.style.setProperty('--y',(vv?.offsetTop||0)+'px');
 const safe=pad.getBoundingClientRect();
 if(safe.width<1||safe.height<1)return;
 const ratio=body.classList.contains('touch')&&playView?phone.zoom:1;
 const touch=body.classList.contains('touch')&&playView;
 const scale=touch?1.35*Math.max(width/1600,height/900,Math.min(width,height)*ratio/720):Math.max(width/1600,height/900,Math.min(width/1280,height/720));
 const w=Math.min(1600,Math.ceil(width/scale)),h=Math.min(900,Math.ceil(height/scale));
 const zoom=Math.max(width/w,height/h);
 const left=(width-w*zoom)/2,top=(height-h*zoom)/2;
 const compact=canFull && width<height;
 const fit=Math.min(safe.width/(compact?570:1280),safe.height/720)/zoom;
 const uw=Math.max(1,Math.floor(1280*fit)),uh=Math.max(1,Math.floor(720*fit));
 const ux=Math.round((safe.left+safe.width/2-(vv?.offsetLeft||0)-left)/zoom-uw*(compact?318/1280:.5));
 const uy=Math.round((safe.top+safe.height/2-(vv?.offsetTop||0)-top)/zoom-uh/2);
 layout=[w,h,ux,uy,uw,uh];
}
function resize(){
 cancelAnimationFrame(resizeFrame);
 resizeFrame=requestAnimationFrame(measure);
 clearTimeout(resizeTimer);resizeTimer=setTimeout(measure,220);
}
measure();
for(const name of ['resize','orientationchange','pageshow','preferences'])addEventListener(name,resize);
window.visualViewport?.addEventListener('resize',resize);
window.visualViewport?.addEventListener('scroll',resize);
for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,resize);
function full(){return tg?.isFullscreen||document.fullscreenElement||document.webkitFullscreenElement}
function settled(){
 clearTimeout(fullTimer);pendingFull=null;
 if(tg?.isFullscreen)autoRetry=false;setTimeout(insets,450);
 insets();syncTelegram();
}
function rejected(e){
 fsEvent='failed: '+(e?.error||'unknown');
 if(tg?.isFullscreen){settled();return}
 settled();invoke('expand');
 tip('Доступна вся область окна Telegram');
}
function telegramFull(enter){
 if(pendingFull!==null)return;

 pendingFull=enter;
 fsEvent=enter?'requestFullscreen':'exitFullscreen';
 if(enter)requests++;
 fullTimer=setTimeout(()=>{
  if(enter&&!tg.isFullscreen)rejected({error:"timeout"});else settled();
 },1800);
 try{if(enter)tg.requestFullscreen();else tg.exitFullscreen()}catch(e){rejected({error:e.message})}
}
window.raidFull=async()=>{
 autoRetry=false;
 if(supports('8.0')&&typeof tg.requestFullscreen==='function'&&!document.fullscreenElement&&!document.webkitFullscreenElement){
  telegramFull(!tg.isFullscreen);return
 }
 const root=document.documentElement;
 try{
  if(full())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else{
   const request=root.requestFullscreen||root.webkitRequestFullscreen;
   if(request)await request.call(root);
   else invoke('expand');
  }
 }catch{invoke('expand')}
 resize();
};
// A host may reject the initial request until a real tap. Retry once,
// never on an explicit exit or when the player chose windowed mode.
function retryLandscape(e){
 if(!autoRetry||!handheld()||full()||pendingFull!==null)return;
 if(e.target.closest?.('[data-key="exit"]'))return;
 autoRetry=false;telegramFull(true);
}
addEventListener('pointerup',retryLandscape,true);
function worldPoint(e){
 const r=canvas.getBoundingClientRect(),[w,h]=layout;
 const z=Math.max(r.width/w,r.height/h);
 return [(e.clientX-r.left-r.width/2)/z+w/2,(e.clientY-r.top-r.height/2)/z+h/2]
}
function uiPoint([x,y]){
 const [,,left,top,w,h]=layout;
 return [Math.floor((x-left)*1280/w),Math.floor((y-top)*720/h)]
}
window.raidActive=()=>Number(active&&!background&&!document.hidden);
window.raidReady=(n,l)=>{console.log('READY',n,l);ready=true;document.title='Fox After Dark v6.1';window.raidLoaded();syncTelegram()};
window.raidPoll=(mode,menu,arena)=>{
 raidFrame();
 if(playView!==!!arena){playView=!!arena;measure()}
 if(canFull!==!!menu){canFull=!!menu;measure();syncTelegram()}
 if(body.dataset.mode!==mode){release();body.dataset.mode=mode;syncTelegram()}
 const events=queue;queue=[];
 return JSON.stringify([[...held,...moving],pointer,mouse||firing,aim,events,body.classList.contains('touch'),layout,!!full(),held.size?1:throttle])
};
const codes={ArrowUp:119,ArrowDown:115,ArrowLeft:97,ArrowRight:100,Space:32,Enter:13,Tab:9,Escape:27,KeyW:119,KeyA:97,KeyS:115,KeyD:100,KeyQ:113,KeyF:102,KeyR:114,KeyE:101,Digit1:49,Digit2:50,Digit3:51};
for(const name of ['keydown','keyup'])addEventListener(name,e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='F11'){e.preventDefault();if(name==='keydown'&&!e.repeat)window.raidFull();return}
 const key=codes[e.code];if(!key)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(name==='keyup'){held.delete(key);return}
 active=true;
 if(!e.repeat&&ready){held.add(key);queue.push([key,null])}
},true);
function stick(e,el){
 const r=el.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const d=Math.hypot(x,y),scale=Math.min(1,r.width*.29/(d||1));
 el.firstChild.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
 if(el.id==='walk'){
  throttle=Math.min(1,Math.max(.25,(d/r.width-.09)/.20));
  moving=[];
  if(d>r.width*.09){if(Math.abs(x)>d*.38)moving.push(x>0?100:97);if(Math.abs(y)>d*.38)moving.push(y>0?115:119)}
 }else{
  firing=d>r.width*.09;
  if(firing){const ratio=Math.min(540/d,1450/r.width);aim=[x*ratio,y*ratio]}
 }
}
function pos(e){return uiPoint(worldPoint(e))}
addEventListener('pointerdown',e=>{
 active=true;if(e.pointerType==='touch')body.classList.add('touch');
 if(!ready||e.button!==0)return;
 const el=e.target.closest('.stick');
 if(el){if([...sticks.values()].includes(el))return;sticks.set(e.pointerId,el);el.setPointerCapture(e.pointerId);stick(e,el);return}
 if(e.target!==canvas||e.pointerType==='touch')return;
 pointer=pos(e);
 if(canFull && pointer[0]>=100 && pointer[0]<488 && pointer[1]>=481 && pointer[1]<535){
  if(e.pointerType!=='mouse'){
   const cancel=()=>{canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel)};
   const up=ev=>{if(ev.pointerId===e.pointerId){cancel();window.raidFull()}};
   canvas.setPointerCapture(e.pointerId);
   canvas.addEventListener('pointerup',up);
   canvas.addEventListener('pointercancel',cancel);
  }
  else window.raidFull();
  return
 }
 drag=e.pointerId;canvas.setPointerCapture(drag);
 if(e.pointerType==='mouse'){aim=null;mouse=body.dataset.mode==='play'}
 queue.push(['down',pointer])
},true);
addEventListener('pointermove',e=>{
 if(sticks.has(e.pointerId))return stick(e,sticks.get(e.pointerId));
 if(e.pointerType==='mouse'||drag===e.pointerId){
 pointer=pos(e);if(e.pointerType==='mouse')aim=null;
 if(drag===e.pointerId)queue.push(['move',pointer])
 }
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])addEventListener(event,e=>{
 const el=sticks.get(e.pointerId);
 if(el){el.firstChild.style.transform='';if(el.id==='walk')moving=[];else firing=false;sticks.delete(e.pointerId)}
 if(drag===e.pointerId){queue.push(['up',pos(e)]);mouse=false;drag=null}
});
function tip(message){
 const box=document.querySelector('#tip');box.textContent=message;box.hidden=false;
 clearTimeout(tipTimer);tipTimer=setTimeout(()=>box.hidden=true,3200)
}
function supports(version){return !!tg?.isVersionAtLeast?.(version)}
function invoke(method,...args){
 try{return tg?.[method]?.(...args)}catch{return undefined}
}
function insets(){
 const values=[tg?.safeAreaInset,tg?.contentSafeAreaInset];
 for(const edge of ['left','right','top','bottom']){
  const os=Math.max(0,Number(values[0]?.[edge])||0);
  const chrome=Math.max(0,Number(values[1]?.[edge])||0);
  document.documentElement.style.setProperty('--'+edge[0],'calc(max(env(safe-area-inset-'+edge+',0px), '+os+'px) + '+chrome+'px)');
 }
 resize();
}
function syncTelegram(){
 if(!tg)return;
 const show=ready&&!canFull;
 if(show!==backVisible&&supports('6.1')){
  backVisible=show;
  if(show)tg.BackButton.show();else tg.BackButton.hide();
 }
}
function connect(){
 const api=window.Telegram?.WebApp;
 if(tg||!api||!api.platform||api.platform==='unknown')return;
 tg=api;
 if(/^(ios|android|android_x)$/.test(api.platform)){body.classList.add('touch');measure()}
 invoke('ready');invoke('expand');
 if(supports('6.1')){
  invoke('setBackgroundColor','#100e10');
  if(supports('6.9'))invoke('setHeaderColor','#100e10');
  if(supports('7.10'))invoke('setBottomBarColor','#100e10');
  tg.BackButton.onClick(()=>queue.push([body.dataset.mode==='end'?13:27,null]));
 }
 if(supports('7.7'))invoke('disableVerticalSwipes');
 invoke('onEvent','viewportChanged',insets);
 if(supports('8.0')){
  for(const name of ['safeAreaChanged','contentSafeAreaChanged'])invoke('onEvent',name,insets);
  invoke('onEvent','fullscreenChanged',()=>{fsEvent='changed';settled()});
  invoke('onEvent','fullscreenFailed',rejected);
  invoke('onEvent','deactivated',()=>{background=true;reset()});
  invoke('onEvent','activated',()=>{background=false;release();active=ready;raidAudio.resume();insets()});
  if(handheld()&&typeof tg.requestFullscreen==='function'){
   autoRetry=true;telegramFull(true)
  }
 }
 insets();syncTelegram();
}
connect();
if(handheld()||/tgWebApp/i.test(location.hash+location.search)||location.search.includes('debug=1')){
 const diag=document.createElement('div');
 diag.id='fs61';
 diag.style.cssText='position:fixed;left:var(--l);top:var(--t);z-index:250;color:white;background:#100e10cc;font:10px/1.2 monospace;white-space:pre-wrap;max-width:calc(100% - var(--l) - var(--r));pointer-events:none;padding:2px';
 body.append(diag);
 function report(){
  diag.hidden=body.dataset.mode==='play'&&!location.search.includes('debug=1');
  if(diag.hidden)return;
  const r=canvas.getBoundingClientRect(),v=window.visualViewport;
  const edges=o=>['top','right','bottom','left'].map(k=>o?.[k]||0).join('/');
  diag.textContent=[
   '6.1 SDK '+(window.Telegram?.WebApp?'OK':'missing')+' '+(tg?.platform||'-')+' API '+(tg?.version||'-')+' FS '+(tg?.isFullscreen?'ON':'OFF')+' '+(supports('8.0')&&tg?.requestFullscreen?'#'+requests:'unsupported')+' '+fsEvent,
   'screen '+screen.width+'x'+screen.height+' win '+innerWidth+'x'+innerHeight+' visual '+Math.round(v?.width)+'x'+Math.round(v?.height),
   'TG H/stable '+(tg?.viewportHeight||'-')+'/'+(tg?.viewportStableHeight||'-')+' canvas '+Math.round(r.width)+'x'+Math.round(r.height)+' @'+Math.round(r.x)+','+Math.round(r.y),
   'safe '+edges(tg?.safeAreaInset)+' content '+edges(tg?.contentSafeAreaInset)
  ].join('\n');
 }
 report();setInterval(report,500);
}

})();