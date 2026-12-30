const prefix='skyjar-';
const cacheName=prefix+'dd56214010';
const files=["/app.webmanifest","/example.json","/example.mp4","/fonts/dm-serif-display.woff2","/fonts/outfit.woff2","/fonts/sora.woff2","/icon-180.png","/icon-192.png","/icon-512.png","/icon.svg","/pictures/ridge.svg","/pictures/sill-low-plain.webp","/pictures/sill-low.webp","/pictures/sill-phone-plain.webp","/pictures/sill-phone.webp","/pictures/sill-square-plain.webp","/pictures/sill-square.webp","/pictures/sill-wide-plain.webp","/pictures/sill-wide.webp","/pictures/skyjar-plain.webp","/pictures/skyjar.webp","/src/app.js","/src/arrive.js","/src/bang.js","/src/box.js","/src/burst.js","/src/clearest.js","/src/clip.js","/src/ear.js","/src/film.js","/src/finder.js","/src/flower.js","/src/frame.mjs","/src/heights.js","/src/kinds.js","/src/line.js","/src/link.js","/src/look.js","/src/metres.js","/src/page.mjs","/src/reader.js","/src/ring.js","/src/round.js","/src/shape.js","/src/share.js","/src/shelf.js","/src/sill.js","/src/sound.js","/src/speaker.js","/src/steady.js","/src/steps.js","/src/take.js","/src/tapped.js","/src/taught.js","/src/why.js","/src/words.js","/src/worker.js","/src/worth.js","/styles/locale.css","/styles/main.css","/styles/new.css","/vendor/three.core.js","/vendor/three.module.min.js"];
// 'cacheName', 'prefix' and 'files' are defined in sw.js. Cache one
// complete shell before activation, never use cookies to populate it.
const preference='/__last-view';
const paths=['/','/?look=new','/404.html','/404.html?look=new'];
const own=path=>new URL(path,self.location.origin).href;
const plain=request=>new Request(own(request),{credentials:'omit',cache:'reload'});
async function report(path,attempt,error,retry){
  const message={type:'offline-install',path,attempt,error:String(error),retry};
  console.warn('SkyJar offline install',message);
  const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const page of pages)page.postMessage(message);
}
async function store(cache,path){
  const request=plain(path);
  for(let attempt=1; ; attempt++){
    let status;
    try{
      const response=await fetch(request);
      status=response.status;
      if(status!==200)throw Error('HTTP '+status+' '+response.statusText);
      await cache.put(request,response);
      return;
    }catch(error){
      const transient=status===undefined || status===408 || status===429 || status>=500 ||
        (status===200 && error instanceof TypeError);
      const retry=transient && attempt<3;
      await report(path,attempt,error,retry);
      if(!retry)throw error;
      await new Promise(done=>setTimeout(done,300*attempt));
    }
  }
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    // Limit simultaneous transfers. Retry only the interrupted file, never
    // the whole film and both shells. Leave the current version in charge
    // until this one is complete, even if one of the files is missing.
    const queue=[...new Set([...paths,...files])];
    let failure;
    await Promise.all(Array.from({length:5},async()=>{
      while(!failure && queue.length){
        try{await store(cache,queue.shift());}
        catch(error){failure=error;}
      }
    }));
    if(failure){
      await caches.delete(cacheName);
      throw failure;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const previous=(await caches.keys()).filter(k=>(k.startsWith(prefix) || /^app-[a-f0-9]{10}$/.test(k))&&k!==cacheName);
    for(const key of previous){
      const last=await (await caches.open(key)).match(preference);
      if(last&&!await cache.match(preference))await cache.put(preference,last);
      await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message',event=>{
  const data=event.data;
  if(data?.type!=='page'||!['classic','new'].includes(data.look))return;
  event.waitUntil(caches.open(cacheName).then(cache=>cache.put(preference,new Response(data.look))));
});

async function navigate(request,url,cache) {
  try {
    // The network applies the shared preference and any explicit choice.
    return await fetch(request);
  } catch {
    const requested=url.searchParams.get('look');
    const last=await cache.match(preference);
    const modern=requested?requested.startsWith('new'):last&&await last.text()==='new';
    const found=['/','/index.html'].includes(url.pathname);
    const key=(found?'/':'/404.html')+(modern?'?look=new':'');
    const response=await cache.match(key,{ignoreVary:true});
    if(found && response && ['classic','new','new-kept'].includes(requested)){
      // A restart can arrive before the page tells us which design opened.
      await cache.put(preference,new Response(modern?'new':'classic')).catch(()=>{});
    }
    return found?response:new Response(response.body,{status:404,headers:response.headers});
  }
}
// English is already in the app shell.
const translated = /^\/locales\/(?:fr|ar|tr|es|de|it|pt|nl|pl|ru|uk|hi|bn|id|vi|ja|ko|zh|ur)\.json$/;
const tables = new Map();
async function loadTable(path, cache) {
  const request = plain(path);
  const hit = await cache.match(request, {ignoreVary:true});
  if (hit) return hit;
  if (!tables.has(path)) {
    const task = (async () => {
      const response = await fetch(request);
      if (response.ok) {
        const pack = await response.clone().json();
        if (!pack.words || path !== '/locales/' + pack.lang + '.json') throw Error('Language mismatch');
        await cache.put(request,response.clone());
      }
      return response;
    })().finally(()=>tables.delete(path));
    tables.set(path,task);
  }
  return (await tables.get(path)).clone();
}
self.addEventListener('message', event => {
  const data=event.data;
  if (data?.type !== 'page' || !['classic','new'].includes(data.look)) return;
  const path='/locales/' + data.lang + '.json';
  if (!translated.test(path)) return;
  // On the first visit, the language may have arrived before the worker was installed.
  event.waitUntil(caches.open(cacheName).then(cache=>loadTable(path,cache)).catch(()=>{}));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin || request.method!=='GET')return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if(request.mode==='navigate')return navigate(request,url,cache);
    if(translated.test(url.pathname))return loadTable(url.pathname,cache);
    if(url.pathname.startsWith('/locales/') && url.pathname.endsWith('.webmanifest')){
      const path=url.pathname.replace(/\.webmanifest$/,'.json');
      const manifest=await cache.match('/app.webmanifest',{ignoreVary:true});
      if(manifest&&translated.test(path)){
        try{
          const pack=await (await loadTable(path,cache)).json();
          const lang=pack.lang, data=await manifest.clone().json();
          return Response.json({...data,lang,dir:['ar','ur'].includes(lang)?'rtl':'ltr',
            description:pack.words.manifest,start_url:'/?lang='+lang},
            {headers:{'Content-Type':'application/manifest+json'}});
        }catch{return manifest;}
      }
    }
    const hit=await cache.match(url.pathname,{ignoreVary:true});
    return hit||fetch(request);
  })());
});
