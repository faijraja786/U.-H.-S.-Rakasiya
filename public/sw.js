const CACHE="studymeld-ai-static-v56";
const STATIC=[
 "./","./index.html","./index.html?v=56","./study.html","./batches.html","./courses.html","./learn.html?v=56",
 "./style.css?v=56","./redesign.css?v=56","./landing.css?v=56","./studymeld-theme.css?v=56",
 "./learning-lab.css?v=56","./studymeld-ai-design-system.css?v=56","./studymeld-workspace.css?v=56","./studymeld-3d-lab.css?v=56",
 "./app.js?v=56","./firebase-config.js?v=56","./question-bank-tools.js?v=56","./ai-learning.js?v=56","./learning-lab.js?v=56",
 "./jack-spoken.js?v=56","./adaptive-learning.js?v=56","./study-vault.js?v=56","./studymeld-workspace.js?v=56",
 "./studymeld-ai-core.js?v=56","./studymeld-ai-demo.js?v=56","./studymeld-3d-lab.js?v=56",
 "./studymeld-ai-logo-light.svg?v=56","./studymeld-ai-logo-dark.svg?v=56","./studymeld-ai-symbol.svg?v=56",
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