// Previous cache generation was studymeld-ai-static-v103 with assets ?v=103; v107 replaces it.
const CACHE="studymeld-ai-static-v107";
const STATIC=[
 "./","./index.html","./index.html?v=107","./study.html","./batches.html","./courses.html","./learn.html?v=107",
 "./style.css?v=107","./studymeld-ai-design-system.css?v=107","./studymeld-workspace.css?v=107","./studymeld-v107.css?v=107","./studymeld-v107.js?v=107","./studymeld-v107-phase2.js?v=107","./studymeld-v107-phase2.css?v=107",
 "./app.js?v=107","./firebase-config.js?v=107","./question-bank-tools.js?v=107","./ai-learning.js?v=107",
 "./jack-spoken.js?v=107","./adaptive-learning.js?v=107","./study-vault.js?v=107","./studymeld-workspace.js?v=107","./studymeld-v67-journey.js?v=107",
 "./studymeld-ai-core.js?v=107","./studymeld-ai-demo.js?v=107",
 "./studymeld-ai-logo-light.svg?v=107","./studymeld-ai-logo-dark.svg?v=107","./studymeld-ai-symbol.svg?v=107",
 "./manifest.webmanifest","./icon.svg"
];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.includes("/api/"))return;
  if(request.mode==="navigate"){event.respondWith(fetch(request).catch(()=>caches.match("./index.html")));return;}
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok&&url.origin===self.location.origin){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
    return response;
  })));
});
