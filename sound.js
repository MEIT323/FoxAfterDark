// Audio is driven by the original game's mix and proximity calculations.
// The only AudioContext is created synchronously inside a user gesture.
(()=>{
 const files={}, buffers=new Map(), loading=new Map(), loops=new Map(), wanted=new Map(), effects=new Set();
 const unique=new Set(['pistol','shotgun','drone','fan','rail','axe','hurt','throw','grenade','growl','beast']);
 let ctx,music,fx,levels={music:.4,effects:.6},enabled=true,scene='omen',epoch=0;
 const muted=()=>!enabled||document.hidden;
 const report=msg=>{const el=document.querySelector('#audioStatus');if(el)el.textContent=msg};
 const raw=new Map();
 function request(name){
  if(!raw.has(name))raw.set(name,fetch('./sounds/'+files[name]+'.mp3').then(r=>{
   if(!r.ok)throw Error('audio '+r.status);return r.arrayBuffer()
  }).catch(()=>{raw.delete(name);return null}));
  return raw.get(name);
 }
 function load(name){
  if(buffers.has(name))return Promise.resolve(buffers.get(name));
  if(!loading.has(name)){
   const p=request(name).then(data=>{
    raw.delete(name);
    if(!data)throw Error('audio');
    return ctx.decodeAudioData(data)
   }).then(b=>{buffers.set(name,b);return b})
    .catch(()=>{report('Ошибка загрузки звука. Коснитесь экрана для повтора.');return null})
    .finally(()=>loading.delete(name));
   loading.set(name,p);
  }
  return loading.get(name)
 }
 function prime(){
  if(!ctx||!files.omen)return;
  for(const name of ['omen','click','thunder','hunt','hollow','pistol','hit','hurt',...Object.keys(files)])if(!buffers.has(name)&&!loading.has(name))load(name);
  for(const [name,v] of wanted)loop(name,...v)
 }
 function unlock(){
  if(document.hidden)return;
  try{
   if(!ctx){
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    const AC=window.AudioContext||window.webkitAudioContext;
    ctx=new AC();
    music=ctx.createGain();fx=ctx.createGain();
    music.connect(ctx.destination);fx.connect(ctx.destination);volume(levels.music,levels.effects);
    const pulse=ctx.createBufferSource();
    pulse.buffer=ctx.createBuffer(1,1,ctx.sampleRate);pulse.connect(ctx.destination);
    pulse.onended=()=>pulse.disconnect();pulse.start(0);
    ctx.onstatechange=()=>report(ctx.state==='running'?'Звук включён':'Коснитесь экрана для включения звука');
   }
   enabled=true;
   if(ctx.state!=='running')ctx.resume().catch(()=>report('Коснитесь экрана ещё раз'));
   if(buffers.size<Object.keys(files).length)prime();
  }catch{report('Звук недоступен в этом браузере')}
 }
 for(const evt of ['pointerdown','touchend','click','keydown'])window.addEventListener(evt,unlock,{capture:true,passive:true});
 function voice(name,buffer,repeat,bus,level,pan){
  const node=ctx.createBufferSource(), gain=ctx.createGain();
  const stereo=pan!=null&&ctx.createStereoPanner?ctx.createStereoPanner():null;
  node.buffer=buffer;node.loop=repeat;node.connect(gain);
  if(stereo){gain.connect(stereo);stereo.connect(bus);stereo.pan.value=pan}else gain.connect(bus);
  gain.gain.value=level;
  const item={name,node,gain,stereo,bus};
  node.onended=()=>{effects.delete(item);if(loops.get(name)===item)loops.delete(name);node.disconnect();gain.disconnect();stereo?.disconnect()};
  node.start();return item;
 }
 function stop(name,fade=0){
  wanted.delete(name);
  const old=loops.get(name);if(!old||old.pending)return;
  loops.delete(name);
  if(fade)old.gain.gain.setTargetAtTime(0,ctx.currentTime,.11);
  old.node.stop(ctx.currentTime+fade)
 }
 function loop(name,level,pan=null){
  if(level<=0){stop(name);return}
  wanted.set(name,[level,pan]);
  if(!ctx||muted())return;
  if(!buffers.has(name)){
   if(!loading.has(name))load(name);
   if(!loops.has(name)){
    const pending={pending:true};loops.set(name,pending);
    loading.get(name).then(b=>{
     if(loops.get(name)!==pending)return;
     loops.delete(name);if(b&&wanted.has(name))loop(name,...wanted.get(name));
    });
   }
   return;
  }
  const old=loops.get(name);
  if(old?.pending)return;
  if(!old)loops.set(name,voice(name,buffers.get(name),true,pan==null?music:fx,level,pan));
  else{
   if(old.level!==level){
    old.level=level;old.gain.gain.setTargetAtTime(level,ctx.currentTime,.024);
   }
   if(old.stereo)old.stereo.pan.value=pan
  }
 }
 function play(name,level){
  if(!ctx||muted())return;
  const before=epoch,at=performance.now();
  function start(b){
   if(!b||muted()||before!==epoch||performance.now()-at>700)return;
   if(loops.has(name))return;
   const same=[...effects].filter(e=>e.name===name);
   if(name==='boom'&&same.length>=2)return;
   if(unique.has(name))for(const old of same)old.node.stop();
   if(effects.size>=22)effects.values().next().value.node.stop();
   effects.add(voice(name,b,false,fx,level,null))
  }
  if(buffers.has(name))start(buffers.get(name));else load(name).then(start)
 }
 function volume(m,e){
  levels={music:m,effects:e};
  if(ctx){music.gain.value=m;fx.gain.value=e}
 }
 function track(name,keep){
  scene=name;
  if(!keep){epoch++;for(const v of effects)v.node.stop()}
  for(const k of [...wanted.keys()])stop(k);
  if(name!=='night')loop(name,name==='peace'?.64:.95)
 }
 function pause(){
  enabled=false;epoch++;
  for(const v of effects)v.node.stop();
  if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})
 }
 function resume(){
  enabled=true;
  if(ctx&&!document.hidden){ctx.resume().catch(()=>{});prime()}
 }
 document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
 window.addEventListener('pagehide',pause);
 window.addEventListener('pageshow',resume);
 window.raidAudio={
  setup(mapping,m,e){Object.assign(files,JSON.parse(mapping));volume(m,e);track('omen',true);
   if(!ctx)for(const key of ['click','thunder','omen','pistol','hit','hurt','hunt','hollow'])request(key);
   prime()},
  play,track,volume,pause,resume,
  fade(){stop(scene,.6)},
  mix(hunt,siege,hollow){if(scene==='night'){loop('hunt',hunt);loop('siege',siege);loop('hollow',hollow)}},
  near(name,v,pan){loop(name,v,pan)},
  status(){return {state:ctx?.state||'locked',decoded:buffers.size,loops:[...loops.keys()],effects:[...effects].map(x=>x.name)}}
 }
})();

