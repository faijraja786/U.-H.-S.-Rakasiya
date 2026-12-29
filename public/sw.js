const CACHE="studymeld-ai-static-v60";
const STATIC=[
 "./","./index.html","./index.html?v=60","./study.html","./batches.html","./courses.html","./learn.html?v=60",
 "./style.css?v=60","./redesign.css?v=60","./landing.css?v=60","./studymeld-theme.css?v=60",
 "./learning-lab.css?v=60","./studymeld-ai-design-system.css?v=60","./studymeld-workspace.css?v=60","./studymeld-3d-lab.css?v=60",
 "./app.js?v=60","./firebase-config.js?v=60","./question-bank-tools.js?v=60","./ai-learning.js?v=60","./learning-lab.js?v=60",
 "./jack-spoken.js?v=60","./adaptive-learning.js?v=60","./study-vault.js?v=60","./studymeld-workspace.js?v=60",
 "./studymeld-ai-core.js?v=60","./studymeld-ai-demo.js?v=60","./studymeld-3d-lab.js?v=60",
 "./studymeld-ai-logo-light.svg?v=60","./studymeld-ai-logo-dark.svg?v=60","./studymeld-ai-symbol.svg?v=60",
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