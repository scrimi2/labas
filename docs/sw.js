// Labas! / ¡Hola! service worker: cache-first for everything in scope. Version a7e50d7e
const V='a7e50d7e', CORE='labas-core-'+V, AUD='labas-audio-v1';
const CORE_FILES=["index.html", "lt/index.html", "lt/style.css", "lt/app.js", "lt/content.js", "lt/manifest.json", "lt/icon-192.png", "lt/icon-512.png", "lt/apple-touch-icon.png", "lt/spick.html", "lt/spick-en.html", "es/index.html", "es/style.css", "es/app.js", "es/content.js", "es/manifest.json", "es/icon-192.png", "es/icon-512.png", "es/apple-touch-icon.png"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CORE).then(c=>Promise.all(CORE_FILES.map(f=>fetch(f,{cache:'no-cache',credentials:'same-origin'}).then(r=>{if(r.ok&&!r.redirected)return c.put(new URL(f,self.registration.scope).href,r);})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('labas-core-')&&k!==CORE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET')return;
  const url=new URL(req.url); if(url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
  let key=url.origin+url.pathname;
  if(req.mode==='navigate'&&url.pathname.endsWith('/'))key+='index.html';
  e.respondWith((async()=>{
    const hit=await caches.match(key,{ignoreSearch:true});
    if(hit){const rg=req.headers.get('range'); if(!rg)return hit;
      // iOS media elements ask for byte ranges and refuse a plain 200 -> answer cached audio with a proper 206
      const buf=await hit.arrayBuffer(), m=/bytes=(\d*)-(\d*)/.exec(rg)||[], n=buf.byteLength;
      let a=m[1]===''||m[1]===undefined?NaN:+m[1], b=m[2]===''||m[2]===undefined?NaN:+m[2];
      if(isNaN(a)){a=isNaN(b)?0:Math.max(0,n-b);b=n-1;} else if(isNaN(b)||b>=n)b=n-1;
      return new Response(buf.slice(a,b+1),{status:206,headers:{'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${a}-${b}/${n}`,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes'}});}
    try{const r=await fetch(req); if(r.ok&&!r.redirected){const c=await caches.open(url.pathname.includes('/audio/')?AUD:CORE); c.put(key,r.clone());} return r;}
    catch(err){const fb=req.mode==='navigate'?(await caches.match(key.replace(/[^/]*$/,'index.html'),{ignoreSearch:true}))||(await caches.match(self.registration.scope+'index.html')):null; return fb||new Response('offline',{status:503});}
  })());
});
