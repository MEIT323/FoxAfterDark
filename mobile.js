(()=>{
 const id=s=>document.getElementById(s);
 const prefs={zoom:1.5,size:100,opacity:80,fps:false};
 try{const p=JSON.parse(localStorage.getItem('pad.mobile'));for(const k in prefs)if(typeof p?.[k]===typeof prefs[k])prefs[k]=p[k]}catch{}
 window.phone=prefs;
 document.body.insertAdjacentHTML('beforeend',`
 <div id="overlay">
   <div id="mobileMenu" hidden><section id="sheet"></section></div>
   <div id="hud" hidden>
    <div id="life"><div><strong id="hp"></strong><span class="meter"><i id="trail"></i><i id="blood"></i></span></div>
    <div><small id="rank"></small><span class="meter"><i id="xp"></i></span></div><b id="loss"></b></div>
    <div id="round"><strong id="wave"></strong><small id="count"></small></div>
    <div id="arms"><strong id="gun"></strong><small id="money"></small><small id="auto"></small></div>
    <div id="boss" hidden><b id="bossname"></b><span class="meter"><i id="bosslife"></i></span></div>
    <div id="notice"></div><div id="intro"></div>
   </div>
   <output id="fps" hidden></output>
 </div>`);
 const sheet=id('sheet');
 function text(key,value){const el=id(key);if(el.textContent!==value)el.textContent=value}
 function apply(){
  document.body.style.setProperty('--stickScale',prefs.size/100);
  document.body.style.setProperty('--stickAlpha',prefs.opacity/100);
  id('fps').hidden=!prefs.fps;
  window.dispatchEvent(new Event('preferences'))
 }
 function save(){try{localStorage.setItem('pad.mobile',JSON.stringify(prefs))}catch{}apply()}
 apply();
 let t=performance.now(),frames=0;
 window.raidFrame=()=>{
  frames++;const now=performance.now();
  if(now-t>700){text('fps',Math.round(1000*frames/(now-t))+' FPS');frames=0;t=now}
 };
 addEventListener('keydown',e=>{if(e.code==='F3'&&!e.repeat){e.preventDefault();prefs.fps=!prefs.fps;save()}},true);
 function node(tag,parent,label,cls){
  const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;
  parent.append(n);return n
 }
 function controls(d){
  const list=node('div',sheet,'','ranges');
  for(const [name,title,min,max,step] of [['music','Музыка',0,100,1],['effects','Эффекты',0,100,1],['zoom','Камера',1,2,.1],['size','Джойстики',70,130,5],['opacity','Прозрачность',0,75,5]]){
   const label=node('label',list,title),input=node('input',label),value=node('output',label);
   input.type='range';input.min=min;input.max=max;input.step=step;input.id='s-'+name;
   const sound=name in d.levels;
   input.value=sound?Math.round(d.levels[name]*100):name==='opacity'?100-prefs.opacity:prefs[name];
   function update(){value.textContent=name==='zoom'?Number(input.value).toFixed(1)+'×':input.value+'%'}
   update();input.oninput=()=>{
    update();const v=Number(input.value);
    if(sound)window.phoneEvent(['volume',[name,v/100]]);
    else{prefs[name]=name==='opacity'?100-v:v;save()}
   }
  }
  const label=node('label',list,'Показывать FPS'),check=node('input',label);
  check.type='checkbox';check.id='s-fps';check.checked=prefs.fps;
  check.onchange=()=>{prefs.fps=check.checked;save()};
  const audio=node('small',sheet,!(window.AudioContext||window.webkitAudioContext)?'Web Audio недоступен':raidAudio.status().state==='running'?'Звук включён':'Коснитесь экрана для включения звука');
  audio.id='audioStatus';
 }
 function button(parent,key,label,desc,active=false){
  const b=node('button',parent,label,active?'selected':'');b.dataset.key=key;
  if(desc)node('small',b,desc);
  b.onclick=()=>{if(key==='exit')window.raidFull();else window.phoneEvent(['action',key])};
  return b
 }
 function panel(d){
  const current=sheet.dataset.page;
  if(d.kind==='settings'&&current==='settings')return;
  const scroll=current===d.kind?sheet.scrollTop:0;
  const itemScroll=current===d.kind?sheet.querySelector('.items')?.scrollTop||0:0;
  sheet.dataset.page=d.kind;sheet.replaceChildren();
  if(d.kind==='home')node('small',sheet,'ЛИСИЙ РЕЙД    /    ГЛАВА I','kicker');
  node('h1',sheet,d.title);
  if(d.subtitle)node('p',sheet,d.subtitle);
  if(d.kind==='settings')controls(d);
  const items=node('div',sheet,'','items');
  if(d.kind==='inventory'){
   const tabs=node('div',items,'','tabs');
   for(const [key,label] of d.items.filter(i=>String(i[0]).startsWith('tab_')))button(tabs,key,label,'',key==='tab_'+d.tab);
   if(d.tab==='stats'&&!d.stats.length)node('p',items,'Получите уровень или купите перк в магазине');
   for(const [title,count,desc] of d.stats){const row=node('div',items,title+' · '+count,'stat');node('small',row,desc)}
  }
  for(const [key,label,desc] of d.items){
   if(String(key).startsWith('tab_'))continue;
   const foot=['perks','next','back'].includes(key);
   button(foot?sheet:items,key,label,desc,key===d.weapon||key==='start'||key==='resume')
  }
  sheet.scrollTop=scroll;items.scrollTop=itemScroll;
 }
 function bar(key,r){id(key).style.width=Math.min(100,Math.max(0,100*r))+'%'}
 function hud(d){
  text('hp',d.hp+'/'+d.max);bar('blood',d.hp/d.max);bar('trail',d.trail);
  text('loss',d.lost?'−'+d.lost+' HP':'');
  text('rank','Ур. '+d.level);bar('xp',d.xp/d.needed);
  text('wave','Волна '+d.wave+'/10'+(d.timer?' · '+d.timer+' с':''));
  text('count','Враги '+d.left+' · Убито '+d.kills);
  text('gun',d.gun);text('money',d.cash+' мон. · Гранаты '+d.grenades);
  text('auto',d.guns.join(' · '));
  id('boss').hidden=!d.boss;
  if(d.boss){text('bossname',d.boss[0]+' · '+Math.ceil(d.boss[1])+'/'+d.boss[2]);bar('bosslife',d.boss[1]/d.boss[2])}
  text('notice',d.intro?'':d.note);
  text('intro',d.intro?'ВОЛНА '+d.wave+' / 10\n'+d.intro:'');
  document.querySelector('#pad [data-action="102"]')?.classList.toggle('lit',d.light)
 }
 window.raidPanel=raw=>{
  const d=JSON.parse(raw);
  id('hud').hidden=d.kind!=='battle';id('mobileMenu').hidden=['empty','battle'].includes(d.kind);
  if(d.kind==='battle')hud(d);
  else if(d.kind!=='empty')panel(d);
  if(id('mobileMenu').hidden)sheet.dataset.page=''
 }
})();

