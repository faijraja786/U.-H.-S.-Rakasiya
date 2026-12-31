const CACHE="studymeld-ai-static-v85";
const STATIC=[
 "./","./index.html","./index.html?v=85","./study.html","./batches.html","./courses.html","./learn.html?v=85",
 "./style.css?v=85","./landing.css?v=85","./studymeld-ai-design-system.css?v=85","./studymeld-workspace.css?v=85",
 "./app.js?v=85","./firebase-config.js?v=85","./question-bank-tools.js?v=85","./ai-learning.js?v=85",
 "./jack-spoken.js?v=85","./adaptive-learning.js?v=85","./study-vault.js?v=85","./studymeld-workspace.js?v=85","./studymeld-v67-journey.js?v=85",
 "./studymeld-ai-core.js?v=85","./studymeld-ai-demo.js?v=85",
 "./studymeld-ai-logo-light.svg?v=85","./studymeld-ai-logo-dark.svg?v=85","./studymeld-ai-symbol.svg?v=85",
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
