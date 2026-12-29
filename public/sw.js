const CACHE="studymeld-ai-static-v63";
const STATIC=[
 "./","./index.html","./index.html?v=63","./study.html","./batches.html","./courses.html","./learn.html?v=63",
 "./style.css?v=63","./redesign.css?v=63","./landing.css?v=63","./studymeld-theme.css?v=63",
 "./learning-lab.css?v=63","./studymeld-ai-design-system.css?v=63","./studymeld-workspace.css?v=63","./studymeld-3d-lab.css?v=63",
 "./app.js?v=63","./firebase-config.js?v=63","./question-bank-tools.js?v=63","./ai-learning.js?v=63","./learning-lab.js?v=63",
 "./jack-spoken.js?v=63","./adaptive-learning.js?v=63","./study-vault.js?v=63","./studymeld-workspace.js?v=63",
 "./studymeld-ai-core.js?v=63","./studymeld-ai-demo.js?v=63","./studymeld-3d-lab.js?v=63",
 "./studymeld-ai-logo-light.svg?v=63","./studymeld-ai-logo-dark.svg?v=63","./studymeld-ai-symbol.svg?v=63",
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