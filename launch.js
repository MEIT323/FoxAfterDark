(()=>{
'use strict';
const spec={"main.wasm": {"size": 13447111, "sha": "3cfb882de90feeb367325f0c58731932880c8f424fb5a670b98d035ae862b280", "parts": [{"name": "engine0.bin", "size": 1250000, "sha": "bfdbcf65469e8064795c7545826cec4433bb29d13982d2c664652cd2be534585"}, {"name": "engine1.bin", "size": 1250000, "sha": "79875886da59df16ea8329d1b096c0227b6e5677fd83790625fe980d78edc0eb"}, {"name": "engine2.bin", "size": 1250000, "sha": "f1300b15975f05c6d14894735f0cdf5c797963072a25795b9ce91768fd18183b"}, {"name": "engine3.bin", "size": 928304, "sha": "1bcb5193dc2c8333ff846ab5927161b5eb3679bbe71190ac21fe82169baafc1c"}]}, "main.data": {"size": 6668609, "sha": "b068df4d59b06b113cfc3c4d6419bdf699d2c2eeb547c9119e2044c98cdc4a59", "parts": [{"name": "python0.bin", "size": 1250000, "sha": "0d6265a56e8d8c3f8134e22979d8dc2b62b743221d6ab1debb0cce1a8255fb57"}, {"name": "python1.bin", "size": 1250000, "sha": "35d94edce0e5acbcc174840e884bcb722708536ebfa59f3f8c524bb05f1bd229"}, {"name": "python2.bin", "size": 1250000, "sha": "7d6b438d9f6f33882f5eaefb64140f8b1c142002e03da7417b5cca15d97c17b3"}, {"name": "python3.bin", "size": 781502, "sha": "c1b3d425e149e3898206a09471fe2df71608b35e0f6b29dca274833df39dab4b"}]}, "cpythonrc.py": {"size": 50426, "sha": "b8a0b8168b58ef7c38c17d4705c9cbe1751fa667a0a6d26ed26f0537134735de"}, "raid.tar.gz": {"size": 175027, "sha": "2ad99b796894de3e8b306cd93d4f9ec5444314d81644aed4afb0b3cdc61dc419"}, "index-0.9.3-cp312.json": {"size": 1451, "sha": "ec6edacc1b95700c99b8daecb8ce3949e58e96a1da5234c81d8a0071aa537213"}, "pygame_ce-2.5.7-cp312-cp312-wasm32_bi_emscripten.whl": {"size": 1527290, "sha": "4f2caa3020592950565f3649c41e2eeacd001be93da892d60e5a4a43d893a323", "parts": [{"name": "pygame0.bin", "size": 1250000, "sha": "38dbffb4f874fd2cff3c6eb3b320975e14c013b1a6dd5cc077b001ee286caa8d"}, {"name": "pygame1.bin", "size": 274281, "sha": "5476f4aa6d9f4d049dd698d3203139efb624a18a29ae9ae58de073aa5ec66ed2"}]}};
const debug=new URLSearchParams(location.search).get('debug')==='1';
const el=id=>document.getElementById(id);
const fetch0=window.fetch.bind(window);
const compressed=typeof DecompressionStream==='function'&&Blob.prototype.stream;
const total=Object.values(spec).reduce((s,i)=>s+(compressed&&i.parts?i.parts.reduce((n,p)=>n+p.size,0):i.size),0);
const received=new Map();
let done=false,failed=false,watch,phase='Python',last=0;
function fail(msg){
 if(done||failed)return;
 failed=true;clearTimeout(watch);
 el('stage').textContent=debug?phase+' · '+msg:navigator.onLine?'Не удалось загрузить игру. Проверьте соединение и попробуйте ещё раз.':'Нет подключения к интернету.';
 el('again').hidden=false;el('load').classList.add('failed')
}
function progress(name,n,label){
 if(done||failed)return;
 if(name)received.set(name,n);
 phase=label;
 const pct=Math.min(99,Math.floor([...received.values()].reduce((a,b)=>a+b,0)*100/total));
 if(pct!==last){last=pct;el('meter').value=pct;el('percent').textContent=pct+'%'}
 if(debug)el('stage').textContent=label;
 clearTimeout(watch);watch=setTimeout(()=>fail('Нет прогресса 60 с'),60000)
}
window.raidFail=fail;
window.raidLoaded=()=>{
 if(failed)return;
 done=true;clearTimeout(watch);el('meter').value=100;el('percent').textContent='100%';
 el('stage').textContent='';setTimeout(()=>el('load').remove(),180)
};
el('again').onclick=()=>location.reload();
progress(null,0,'Python');
if(!window.WebAssembly)fail('WebAssembly недоступен');
const cache=window.isSecureContext&&window.caches?caches.open('fox-engine-v1').catch(()=>null):null;
async function verify(data,info){
 if(data.byteLength!==info.size)throw Error('Размер '+data.byteLength+' вместо '+info.size);
 if(window.crypto?.subtle){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if(Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')!==info.sha)throw Error('Ошибка контрольной суммы')
 }
 return data
}
async function request(name,info){
 const url=new URL(name,document.baseURI).href;
 const db=await cache;
 const key=url+'?cache='+info.sha;
 if(db)try{
   const hit=await db.match(key);
   if(hit){const data=await verify(await hit.arrayBuffer(),info);progress(name,info.size,name+' · кеш');return data}
 }catch{}
 for(let attempt=1;attempt<=3&&!failed;attempt++){
  const controller=new AbortController();
  let timer;
  const tick=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),attempt*12000)};
  tick();
  try{
   const r=await fetch0(url,{signal:controller.signal,cache:attempt===1?'default':'reload'});
   if(!r.ok)throw Error('HTTP '+r.status);
   let data;
   if(r.body?.getReader){
    const reader=r.body.getReader(),out=new Uint8Array(info.size);
    let at=0;
    for(;;){
     const x=await reader.read();if(x.done)break;
     tick();out.set(x.value,at);at+=x.value.length;
     progress(name,at,name+' · '+attempt)
    }
    data=out.buffer.slice(0,at)
   }else data=await r.arrayBuffer();
   await verify(data,info);progress(name,info.size,name);
   if(db)db.put(key,new Response(data)).catch(()=>{});
   return data
  }catch(e){
   const reason=name+' · '+(controller.signal.aborted?'тайм-аут':e.message);
   if(attempt===3)throw Error(reason);
   progress(name,0,reason+' · повтор');
   await new Promise(resolve=>setTimeout(resolve,400*attempt))
  }finally{clearTimeout(timer)}
 }
 throw Error('Остановлено')
}
const tasks=new Map();
async function load(name){
 const info=spec[name];
 try{
  if(!compressed||!info.parts)return await request(name,info);
  const chunks=[];let cursor=0;
  async function worker(){
   while(cursor<info.parts.length&&!failed){
    const i=cursor++,part=info.parts[i];
    chunks[i]=await request(part.name,part)
   }
  }
  await Promise.all([worker(),worker()]);
  const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'));
  return await verify(await new Response(stream).arrayBuffer(),info)
 }catch(e){fail(e.message);throw e}
}
function get(name){
 if(!tasks.has(name))tasks.set(name,load(name));
 return tasks.get(name)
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
 if(e.target?.tagName==='SCRIPT')fail(new URL(e.target.src).pathname.split('/').pop());
 else if(e.target===window)fail(e.message||'Ошибка запуска')
},true);
window.addEventListener('unhandledrejection',e=>fail(String(e.reason?.message||'Ошибка запуска')));
for(const name of ['main.data','main.wasm'])get(name).catch(()=>{});
})();
