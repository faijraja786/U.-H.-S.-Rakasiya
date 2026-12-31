const CACHE="studymeld-ai-static-v101";
const STATIC=[
 "./","./index.html","./index.html?v=101","./study.html","./batches.html","./courses.html","./learn.html?v=101",
 "./style.css?v=101","./landing.css?v=101","./studymeld-ai-design-system.css?v=101","./studymeld-workspace.css?v=101",
 "./app.js?v=101","./firebase-config.js?v=101","./question-bank-tools.js?v=101","./ai-learning.js?v=101",
 "./jack-spoken.js?v=101","./adaptive-learning.js?v=101","./study-vault.js?v=101","./studymeld-workspace.js?v=101","./studymeld-v67-journey.js?v=101",
 "./studymeld-ai-core.js?v=101","./studymeld-ai-demo.js?v=101",
 "./studymeld-ai-logo-light.svg?v=101","./studymeld-ai-logo-dark.svg?v=101","./studymeld-ai-symbol.svg?v=101",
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
