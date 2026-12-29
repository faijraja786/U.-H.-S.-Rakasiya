const CACHE="studymeld-ai-static-v61";
const STATIC=[
 "./","./index.html","./index.html?v=61","./study.html","./batches.html","./courses.html","./learn.html?v=61",
 "./style.css?v=61","./redesign.css?v=61","./landing.css?v=61","./studymeld-theme.css?v=61",
 "./learning-lab.css?v=61","./studymeld-ai-design-system.css?v=61","./studymeld-workspace.css?v=61","./studymeld-3d-lab.css?v=61",
 "./app.js?v=61","./firebase-config.js?v=61","./question-bank-tools.js?v=61","./ai-learning.js?v=61","./learning-lab.js?v=61",
 "./jack-spoken.js?v=61","./adaptive-learning.js?v=61","./study-vault.js?v=61","./studymeld-workspace.js?v=61",
 "./studymeld-ai-core.js?v=61","./studymeld-ai-demo.js?v=61","./studymeld-3d-lab.js?v=61",
 "./studymeld-ai-logo-light.svg?v=61","./studymeld-ai-logo-dark.svg?v=61","./studymeld-ai-symbol.svg?v=61",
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