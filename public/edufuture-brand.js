(()=>{"use strict";
const mount=()=>{const stage=document.querySelector(".ef-3d-stage");if(!stage||stage.dataset.signatureScene==="1")return;stage.dataset.signatureScene="1";stage.innerHTML=`
<div class="ef-scene-glow"></div><div class="ef-scene-orbit orbit-a"></div><div class="ef-scene-orbit orbit-b"></div>
<div class="ef-app-cloud" aria-hidden="true"><span class="app-orb orb-ai">AI</span><span class="app-orb orb-book">▤</span><span class="app-orb orb-chat">✦</span><span class="app-orb orb-lab">⚗</span><span class="app-orb orb-video">▶</span><span class="app-orb orb-code">{ }</span><span class="app-orb orb-test">✓</span></div>
<div class="ef-boy-scene" aria-label="A student thinking while looking at many learning apps"><div class="boy-thought">So many apps… where should I start?</div><div class="boy-head"><span class="boy-hair"></span><i class="boy-eye eye-one"></i><i class="boy-eye eye-two"></i><span class="boy-brow"></span><span class="boy-mouth"></span></div><div class="boy-neck"></div><div class="boy-body"><span class="boy-shirt-mark">EF</span></div><div class="boy-arm"></div><div class="boy-book"></div></div>
<div class="ef-logo-reveal"><img src="./assets/studymeld-logo.webp" alt="StudyMeld app logo"><div><strong>StudyMeld</strong><span>Learn • Practice • Grow • Excel</span></div></div>
<div class="ef-scene-caption">One trusted space for every learner</div>`;
};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();