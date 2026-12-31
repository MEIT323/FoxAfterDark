(()=>{
'use strict';
const byId=id=>document.getElementById(id);
let done=false,failed=false,percent=0,watch;
function show(value,label){
 if(done||failed||value<percent)return;
 percent=value;
 byId('meter').value=value;
 byId('percent').textContent=value+'%';
 byId('stage').textContent=label;
 clearTimeout(watch);
 watch=setTimeout(()=>fail('Загрузка остановилась. Проверьте соединение и повторите попытку.'),90000);
}
function fail(message){
 if(failed||done)return;
 failed=true;
 clearTimeout(watch);
 byId('stage').textContent=message;
 byId('again').hidden=false;
 byId('load').classList.add('failed');
}
window.raidFail=fail;
window.raidLoaded=()=>{
 if(failed)return;
 show(100,'Деревня готова');
 done=true;clearTimeout(watch);
 setTimeout(()=>byId('load').remove(),180);
};
byId('again').onclick=()=>location.reload();
show(3,'Проверяем браузер');
if(!window.WebAssembly)fail('В этом браузере отключён WebAssembly. Обновите Telegram или откройте игру в браузере.');
const files={'pythons.js':4,'main.js':5,'main.wasm':35,'main.data':19,'cpythonrc.py':3,'raid.tar.gz':16,'whl':7};
const seen=new Set();
function asset(url){
 const name=new URL(url,location.href).pathname.split('/').pop();
 return name.endsWith('.whl')?'whl':name;
}
function arrived(url){
 const key=asset(url);
 if(!Object.hasOwnProperty.call(files,key)||seen.has(key))return;
 seen.add(key);
 const n=3+[...seen].reduce((v,k)=>v+files[k],0);
 show(n,n>=90?'Запускаем игру':n>58?'Загружаем деревню и звуки':'Загружаем игровой движок');
}
if(window.PerformanceObserver){
 try{new PerformanceObserver(list=>list.getEntries().forEach(e=>arrived(e.name))).observe({type:'resource',buffered:true})}catch{}
}
const nativeFetch=window.fetch.bind(window);
window.fetch=async(input,...args)=>{
 // Both the wheel index and pygame wheel live next to index.html.
 const url=typeof input==='string' && input.startsWith('https://pygame-web.github.io/cdn/')
   ? new URL(new URL(input).pathname.split('/').pop(),document.baseURI).href : input;
 if(typeof url==="string" && url.endsWith(".mp3"))return nativeFetch(url,...args);
 const key=asset(url.url||url);
 try{
  const result=await nativeFetch(url,...args);
  if(!result.ok&&key!=='empty.ogg')fail('Не удалось загрузить '+key+' (HTTP '+result.status+').');
  if(key==='main.wasm'&&!/^application\/wasm/i.test(result.headers.get('content-type')||''))fail('Сервер должен отдавать main.wasm с типом application/wasm.');
  return result;
 }catch(error){fail('Нет соединения при загрузке '+key+'.');throw error}
};
window.addEventListener('error',e=>{
 if(e.target?.id==='tg-sdk')return;
 if(e.target===window||e.target?.tagName==='SCRIPT')fail('Ошибка запуска движка. Проверьте файлы сборки и обновите страницу.');
},true);
window.addEventListener('unhandledrejection',()=>fail('Не удалось запустить игру. Проверьте сеть и обновите страницу.'));
})();
