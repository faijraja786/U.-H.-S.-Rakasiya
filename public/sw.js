const CACHE="studymeld-static-v17";
const STATIC=["./skills-certification.js","./admin-director.js","./jack-spoken.js","./study.html","./studymeld-unified-design.css?v=20261225-2","./ai-learning.js","./learning-lab.js","./offline.html","./","./index.html","./batches.html","./batches.css","./batches.js","./batch-admin.html","./style.css","./redesign.css","./landing.css","./edufuture-theme.css","./edufuture-complete.css","./edufuture-3d.css","./edufuture-premium.css","./edufuture-studio.css","./edufuture-brand.css","./edufuture-next.css","./edufuture-brand.js","./edufuture-immersive.js","./study.html","./study/class-9-motion.html","./study/class-9-polynomials.html","./jack-spoken.js","./adaptive-learning.js","./study-vault.js","./learn.html","./learn-ai.js","./app.js","./firebase-config.js","./question-bank-tools.js","./ai-learning.js","./learning-lab.js","./learning-lab.css","./studymeld-learning-lab.css","./studymeld-global-accents.css","./studymeld-final-polish.css?v=20261223-1","./studymeld-vibrant-redesign.css?v=20261224","./studymeld-sky-blue-theme.css?v=20261223-1","./studymeld-sky-blue-theme.css?v=20261223-2","./studymeld-polish.css?v=20261222","./studymeld-polish.css?v=20261222-1","./manifest.webmanifest","./icon.svg","./studymeld.css","./classes.html","./spoken-english.html","./admin.html","./assets/studymeld-logo.webp"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>Promise.allSettled(STATIC.map(path=>cache.add(path)))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.includes("/api/"))return;
  if(request.mode==="navigate"){event.respondWith(fetch(request).catch(async()=>await caches.match(request)||await caches.match("./offline.html")||Response.error()));return;}
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok&&url.origin===self.location.origin){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
    return response;
  })));
});