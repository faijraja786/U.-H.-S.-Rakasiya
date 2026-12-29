const CACHE="studymeld-ai-static-v57";
const STATIC=[
 "./","./index.html","./index.html?v=57","./study.html","./batches.html","./courses.html","./learn.html?v=57",
 "./style.css?v=57","./redesign.css?v=57","./landing.css?v=57","./studymeld-theme.css?v=57",
 "./learning-lab.css?v=57","./studymeld-ai-design-system.css?v=57","./studymeld-workspace.css?v=57","./studymeld-3d-lab.css?v=57",
 "./app.js?v=57","./firebase-config.js?v=57","./question-bank-tools.js?v=57","./ai-learning.js?v=57","./learning-lab.js?v=57",
 "./jack-spoken.js?v=57","./adaptive-learning.js?v=57","./study-vault.js?v=57","./studymeld-workspace.js?v=57",
 "./studymeld-ai-core.js?v=57","./studymeld-ai-demo.js?v=57","./studymeld-3d-lab.js?v=57",
 "./studymeld-ai-logo-light.svg?v=57","./studymeld-ai-logo-dark.svg?v=57","./studymeld-ai-symbol.svg?v=57",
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