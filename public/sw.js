const CACHE="studymeld-ai-static-v100";
const STATIC=[
 "./","./index.html","./index.html?v=100","./study.html","./batches.html","./courses.html","./learn.html?v=100",
 "./style.css?v=100","./landing.css?v=100","./studymeld-ai-design-system.css?v=100","./studymeld-workspace.css?v=100",
 "./app.js?v=100","./firebase-config.js?v=100","./question-bank-tools.js?v=100","./ai-learning.js?v=100",
 "./jack-spoken.js?v=100","./adaptive-learning.js?v=100","./study-vault.js?v=100","./studymeld-workspace.js?v=100","./studymeld-v67-journey.js?v=100",
 "./studymeld-ai-core.js?v=100","./studymeld-ai-demo.js?v=100",
 "./studymeld-ai-logo-light.svg?v=100","./studymeld-ai-logo-dark.svg?v=100","./studymeld-ai-symbol.svg?v=100",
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
