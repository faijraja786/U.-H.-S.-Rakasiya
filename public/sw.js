const CACHE="studymeld-ai-static-v82";
const STATIC=[
 "./","./index.html","./index.html?v=82","./study.html","./batches.html","./courses.html","./learn.html?v=82",
 "./style.css?v=82","./landing.css?v=82","./studymeld-ai-design-system.css?v=82","./studymeld-workspace.css?v=82",
 "./app.js?v=82","./firebase-config.js?v=82","./question-bank-tools.js?v=82","./ai-learning.js?v=82",
 "./jack-spoken.js?v=82","./adaptive-learning.js?v=82","./study-vault.js?v=82","./studymeld-workspace.js?v=82","./studymeld-v67-journey.js?v=82",
 "./studymeld-ai-core.js?v=82","./studymeld-ai-demo.js?v=82",
 "./studymeld-ai-logo-light.svg?v=82","./studymeld-ai-logo-dark.svg?v=82","./studymeld-ai-symbol.svg?v=82",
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
