const CACHE="studymeld-ai-static-v64";
const STATIC=[
 "./","./index.html","./index.html?v=64","./study.html","./batches.html","./courses.html","./learn.html?v=64",
 "./style.css?v=64","./redesign.css?v=64","./landing.css?v=64","./studymeld-theme.css?v=64",
 "./learning-lab.css?v=64","./studymeld-ai-design-system.css?v=64","./studymeld-workspace.css?v=64","./studymeld-3d-lab.css?v=64",
 "./app.js?v=64","./firebase-config.js?v=64","./question-bank-tools.js?v=64","./ai-learning.js?v=64","./learning-lab.js?v=64",
 "./jack-spoken.js?v=64","./adaptive-learning.js?v=64","./study-vault.js?v=64","./studymeld-workspace.js?v=64",
 "./studymeld-ai-core.js?v=64","./studymeld-ai-demo.js?v=64","./studymeld-3d-lab.js?v=64",
 "./studymeld-ai-logo-light.svg?v=64","./studymeld-ai-logo-dark.svg?v=64","./studymeld-ai-symbol.svg?v=64",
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