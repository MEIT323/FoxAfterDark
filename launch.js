(()=>{
'use strict';
const spec={"main.wasm": {"size": 13447111, "sha": "3cfb882de90feeb367325f0c58731932880c8f424fb5a670b98d035ae862b280", "prefix": "wasm", "parts": [229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 90784]}, "main.data": {"size": 6668609, "sha": "b068df4d59b06b113cfc3c4d6419bdf699d2c2eeb547c9119e2044c98cdc4a59", "prefix": "data", "parts": [229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 229376, 173358]}, "cpythonrc.py": {"size": 50426, "sha": "b8a0b8168b58ef7c38c17d4705c9cbe1751fa667a0a6d26ed26f0537134735de"}, "raid.tar.gz": {"size": 178425, "sha": "6cb9ed5ee9a52026dc3470fb172c8189b94b73233338935ffafa2dc59bfa15a3"}, "index-0.9.3-cp312.json": {"size": 1451, "sha": "ec6edacc1b95700c99b8daecb8ce3949e58e96a1da5234c81d8a0071aa537213"}, "pygame_ce-2.5.7-cp312-cp312-wasm32_bi_emscripten.whl": {"size": 1527290, "sha": "4f2caa3020592950565f3649c41e2eeacd001be93da892d60e5a4a43d893a323", "prefix": "pygame", "parts": [229376, 229376, 229376, 229376, 229376, 229376, 148025]}};
const el=id=>document.getElementById(id);
const fetch0=window.fetch.bind(window);
const pending=new Set(), finished=new Set();
let done=false,failed=false,percent=2,watch,bytes=0,phase='Загрузка pythons.js';
const total=Object.values(spec).reduce((a,v)=>a+v.size,0);
function fail(reason){
 if(done||failed)return;
 failed=true;clearTimeout(watch);
 el('stage').textContent='GP4 · '+reason+' · '+(navigator.onLine?'проверьте соединение и повторите':'устройство вне сети');
 el('again').hidden=false;el('load').classList.add('failed')
}
function progress(label){
 if(done||failed)return;
 phase=label;
 percent=Math.min(96,2+Math.floor(94*bytes/total));
 el('meter').value=percent;el('percent').textContent=percent+'%';
 el('stage').textContent=label;
 clearTimeout(watch);
 watch=setTimeout(()=>fail('Нет прогресса 60 с: '+phase+' '+[...pending].join(', ')),60000)
}
window.raidFail=fail;
window.raidLoaded=()=>{
 if(failed)return;
 done=true;clearTimeout(watch);el('meter').value=100;el('percent').textContent='100%';
 el('stage').textContent='Деревня готова';setTimeout(()=>el('load').remove(),180)
};
el('again').onclick=()=>location.reload();
progress(phase);
if(!window.WebAssembly)fail('WebAssembly недоступен');
const urlFor=name=>new URL(name,document.baseURI).href;
async function request(name,length,limit=10000,tries=3){
 pending.add(name);
 let last;
 try{
  for(let i=1;i<=tries;i++){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),limit);
   try{
    const r=await fetch0(urlFor(name),{signal:controller.signal,cache:i===1?'default':'reload'});
    if(!r.ok)throw Error('HTTP '+r.status);
    const data=await r.arrayBuffer();
    if(data.byteLength!==length)throw Error('получено '+data.byteLength+' из '+length+' байт');
    return data
   }catch(e){
    last=controller.signal.aborted?'тайм-аут '+limit/1000+' с':e.message;
    progress(name+' · '+last+' · попытка '+i+'/'+tries);
   }finally{clearTimeout(timer)}
   if(i<tries)await new Promise(r=>setTimeout(r,450*i))
  }
  throw Error(name+' · '+last)
 }finally{pending.delete(name)}
}
async function verify(data,info){
 if(data.byteLength!==info.size)throw Error('неполный файл');
 if(window.crypto?.subtle){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if(Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')!==info.sha)throw Error('контрольная сумма не совпала')
 }
 return data
}
async function parts(name,info){
 const chunks=[],count=info.parts.length;
 let cursor=0,loaded=0;
 async function worker(){
  while(cursor<count&&!failed){
   const i=cursor++;
   chunks[i]=await request(info.prefix+'-'+String(i).padStart(2,'0')+'.bin',info.parts[i]);
   loaded++;bytes+=info.size/count;
   progress(name+' · часть '+loaded+' из '+count)
  }
 }
 await Promise.all([worker(),worker()]);
 const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'));
 return verify(await new Response(stream).arrayBuffer(),info)
}
async function get(name){
 const info=spec[name];
 let fallback='';
 progress('Загрузка '+name);
 try{
  let data;
  if(info.parts&&window.DecompressionStream&&Blob.prototype.stream){
   try{data=await parts(name,info)}
   catch(e){fallback=e.message;progress('Повтор целиком · '+name+' · '+fallback)}
  }
  if(!data){
   data=await verify(await request(name,info.size,info.parts?45000:14000,info.parts?2:3),info);
   bytes+=info.size
  }
  finished.add(name);
  progress(finished.size===Object.keys(spec).length?'Запуск pygame-ce':finished.has('main.data')&&finished.has('main.wasm')?'Инициализация Python':'Получен '+name);
  return data
 }catch(e){fail(e.message+(fallback?' · '+fallback:''));throw e}
}
window.raidData=()=>get('main.data');
window.fetch=async (input,...args)=>{
 const url=new URL(input.url||input,document.baseURI);
 const name=url.pathname.split('/').pop();
 if(Object.prototype.hasOwnProperty.call(spec,name)){
  const data=await get(name);
  return new Response(data,{headers:{'Content-Type':name==='main.wasm'?'application/wasm':'application/octet-stream','Content-Length':String(data.byteLength)}})
 }
 return fetch0(input,...args)
};
window.addEventListener('error',e=>{
 if(e.target?.id==='tg-sdk')return;
 if(e.target?.tagName==='SCRIPT')fail('Ошибка загрузки '+new URL(e.target.src).pathname.split('/').pop());
 else if(e.target===window)fail(phase+' · '+(e.message||'ошибка движка').slice(0,140))
},true);
window.addEventListener('unhandledrejection',e=>fail(phase+' · '+String(e.reason?.message||'ошибка запуска').slice(0,140)));
})();

