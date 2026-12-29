const CACHE="studymeld-ai-static-v68";
const STATIC=[
 "./","./index.html","./index.html?v=67","./study.html","./batches.html","./courses.html","./learn.html?v=67",
 "./style.css?v=67","./redesign.css?v=67","./landing.css?v=67","./studymeld-theme.css?v=67",
 "./learning-lab.css?v=67","./studymeld-ai-design-system.css?v=67","./studymeld-workspace.css?v=67","./studymeld-3d-lab.css?v=67",
 "./app.js?v=67","./firebase-config.js?v=67","./question-bank-tools.js?v=67","./ai-learning.js?v=67","./learning-lab.js?v=67",
 "./jack-spoken.js?v=67","./adaptive-learning.js?v=67","./study-vault.js?v=67","./studymeld-workspace.js?v=67","./studymeld-v68-journey.js?v=67",
 "./studymeld-ai-core.js?v=67","./studymeld-ai-demo.js?v=67","./studymeld-3d-lab.js?v=67",
 "./studymeld-ai-logo-light.svg?v=67","./studymeld-ai-logo-dark.svg?v=67","./studymeld-ai-symbol.svg?v=67",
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