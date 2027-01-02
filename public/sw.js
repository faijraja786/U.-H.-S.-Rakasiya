// Previous cache generation was studymeld-ai-static-v103 with assets ?v=112; v112 replaces it.
const CACHE="studymeld-ai-static-v112";
const STATIC=[
 "./","./index.html","./index.html?v=112","./study.html","./batches.html","./courses.html","./learn.html?v=112",
 "./style.css?v=112","./studymeld-ai-design-system.css?v=112","./studymeld-workspace.css?v=112",
 "./app.js?v=112","./firebase-config.js?v=112","./question-bank-tools.js?v=112","./ai-learning.js?v=112",
 "./jack-spoken.js?v=112","./adaptive-learning.js?v=112","./study-vault.js?v=112","./studymeld-workspace.js?v=112","./studymeld-v108.js?v=112","./studymeld-v108.css?v=112","./studymeld-v112.css?v=112","./studymeld-v67-journey.js?v=112",
 "./studymeld-ai-core.js?v=112","./studymeld-ai-demo.js?v=112",
 "./studymeld-ai-logo-light.svg?v=112","./studymeld-ai-logo-dark.svg?v=112","./studymeld-ai-symbol.svg?v=112","./studymeld-v112-mark.svg?v=112",
 "./manifest.webmanifest","./icon.svg",
 "./about.html","./contact.html","./privacy.html","./refund.html","./terms.html",
 "./learning-lab.css","./learning-lab.js","./studymeld-3d-lab.css","./studymeld-3d-lab.js","./study/class-9-motion.html","./study/class-9-number-systems.html","./study/class-9-polynomials.html"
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
