const CACHE="studymeld-ai-static-v62";
const STATIC=[
 "./","./index.html","./index.html?v=62","./study.html","./batches.html","./courses.html","./learn.html?v=62",
 "./style.css?v=62","./redesign.css?v=62","./landing.css?v=62","./studymeld-theme.css?v=62",
 "./learning-lab.css?v=62","./studymeld-ai-design-system.css?v=62","./studymeld-workspace.css?v=62","./studymeld-3d-lab.css?v=62",
 "./app.js?v=62","./firebase-config.js?v=62","./question-bank-tools.js?v=62","./ai-learning.js?v=62","./learning-lab.js?v=62",
 "./jack-spoken.js?v=62","./adaptive-learning.js?v=62","./study-vault.js?v=62","./studymeld-workspace.js?v=62",
 "./studymeld-ai-core.js?v=62","./studymeld-ai-demo.js?v=62","./studymeld-3d-lab.js?v=62",
 "./studymeld-ai-logo-light.svg?v=62","./studymeld-ai-logo-dark.svg?v=62","./studymeld-ai-symbol.svg?v=62",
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