(()=>{"use strict";
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function bindStage(stage){
 if(stage.dataset.efsBound)return;stage.dataset.efsBound="1";
 stage.addEventListener("pointermove",event=>{
  if(event.pointerType==="touch")return;
  const r=stage.getBoundingClientRect(),x=clamp((event.clientX-r.left)/r.width,0,1),y=clamp((event.clientY-r.top)/r.height,0,1);
  const mx=(x-.5)*2,my=(y-.5)*2;
  stage.style.setProperty("--efs-laptop-x",(-mx*9).toFixed(1)+"px");stage.style.setProperty("--efs-laptop-y",(-my*7).toFixed(1)+"px");stage.style.setProperty("--efs-laptop-r",(-mx*4).toFixed(1)+"deg");
  stage.style.setProperty("--efs-book-x",(mx*8).toFixed(1)+"px");stage.style.setProperty("--efs-book-y",(my*6).toFixed(1)+"px");
  stage.style.setProperty("--efs-note-x",(-mx*7).toFixed(1)+"px");stage.style.setProperty("--efs-note-y",(my*5).toFixed(1)+"px");
  stage.style.setProperty("--efs-sticky-x",(mx*7).toFixed(1)+"px");stage.style.setProperty("--efs-sticky-y",(-my*8).toFixed(1)+"px");
  stage.style.setProperty("--efs-float-x",(-mx*12).toFixed(1)+"px");stage.style.setProperty("--efs-float-y",(-my*9).toFixed(1)+"px");
  stage.classList.add("is-active");
 });
 stage.addEventListener("pointerleave",()=>{["laptop-x","laptop-y","laptop-r","book-x","book-y","note-x","note-y","sticky-x","sticky-y","float-x","float-y"].forEach(key=>stage.style.removeProperty("--efs-"+key));stage.classList.remove("is-active")});
 stage.addEventListener("focusin",()=>stage.classList.add("is-active"));
 stage.addEventListener("focusout",()=>stage.classList.remove("is-active"));
}
function enhance(root=document){
 root.querySelectorAll(".ef-3d-stage").forEach(stage=>{
  if(!stage.querySelector(".ef-3d-crystal")){const crystal=document.createElement("div");crystal.className="ef-3d-crystal";crystal.setAttribute("aria-hidden","true");stage.append(crystal)}
  if(!stage.querySelector(".ef-3d-molecule")){const molecule=document.createElement("div");molecule.className="ef-3d-molecule";molecule.setAttribute("aria-hidden","true");molecule.innerHTML="<span></span><span></span><span></span><span></span>";stage.append(molecule)}
  if(!stage.querySelector(".ef-3d-globe")){const globe=document.createElement("div");globe.className="ef-3d-globe";globe.setAttribute("aria-hidden","true");stage.append(globe)}
  bindStage(stage);
 });
 root.querySelectorAll(".ef-public-feature,.study-card,.vault-card,.adaptive-card,.jack-card").forEach(card=>{
  if(card.dataset.efsCard)return;card.dataset.efsCard="1";
  card.addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.setProperty("--efs-card-x",(y*-3).toFixed(2)+"deg");card.style.setProperty("--efs-card-y",(x*4).toFixed(2)+"deg")});
  card.addEventListener("pointerleave",()=>{card.style.removeProperty("--efs-card-x");card.style.removeProperty("--efs-card-y")});
 });
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>enhance());else enhance();
const target=document.getElementById("view");
if(target&&"MutationObserver"in window)new MutationObserver(()=>enhance(target)).observe(target,{childList:true,subtree:true});

function addLearningLab(root=document){
 const isPublic=root===document&&document.querySelector(".ef-public-home");
 const isStudy=root===document&&(document.querySelector(".study-library")||document.querySelector(".study-lesson")||document.querySelector(".article")||document.title.toLowerCase().includes("learn and practise"));
 const view=root===document?document.querySelector("#view"):root;
 const isStudentView=view&&(/student|learning|study|dashboard|class|lesson|quiz/i.test(view.innerText||"")||view.querySelector(".dashboard-hero"));
 if(!isPublic&&!isStudy&&!isStudentView)return;
 const host=isPublic?document.querySelector(".ef-public-features")||document.querySelector(".ef-public-home"):isStudy?document.querySelector(".study-library")||document.querySelector(".study-lesson")||document.querySelector(".article")||document.querySelector(".content"):view;
 if(!host||host.querySelector(":scope > .efs-learning-lab")||host.querySelector(".efs-learning-lab"))return;
 const lab=document.createElement("section");lab.className="efs-learning-lab";lab.setAttribute("aria-label","Interactive 3D learning laboratory");
 lab.innerHTML=`
 <div class="efs-lab-head"><div><span class="efs-lab-kicker">TOUCH • EXPLORE • UNDERSTAND</span><h2>3D Learning Lab</h2><p>पढ़ाई को सिर्फ पढ़ें नहीं—मॉडल को बदलकर देखें और समझें कि concept कैसे काम करता है।</p></div></div>
 <div class="efs-lab-tabs" role="group" aria-label="Choose learning activity">
  <button type="button" data-lab-mode="physics" aria-pressed="true">Physics · Motion</button>
  <button type="button" data-lab-mode="atom" aria-pressed="false">Chemistry · Atom</button>
  <button type="button" data-lab-mode="math" aria-pressed="false">Maths · Graph</button>
 </div>
 <div class="efs-lab-stage" data-mode="physics">
  <div class="efs-lab-visual" aria-hidden="true"><div class="efs-lab-ring"></div><div class="efs-lab-orb" data-mode="physics"></div><div class="efs-lab-electrons"></div><svg class="efs-lab-graph" viewBox="0 0 120 120" role="presentation"><path d="M0 98 H120 M60 0 V120" class="efs-graph-axis"/><path d="M0 8 Q30 118 60 110 Q90 118 120 8" class="efs-graph-curve"/><circle data-graph-dot cx="80" cy="98" r="5"/></svg></div>
  <div class="efs-lab-controls"><h3 data-lab-title>Motion Explorer</h3><p data-lab-copy>गति, दूरी और समय के संबंध को बदलकर देखें।</p>
   <label for="efsLabRange">Speed: <output data-lab-value>5 m/s</output></label><input id="efsLabRange" type="range" min="1" max="20" value="5" step="1">
   <div class="efs-lab-result" data-lab-result>10 seconds में दूरी = 50 metres</div><p class="efs-lab-note" data-lab-note>Formula: दूरी = चाल × समय</p>
  </div>
 </div>`;
 if(isPublic&&host.classList.contains("ef-public-features"))host.insertAdjacentElement("afterend",lab);else if(isStudy&&host.classList.contains("article")){const related=host.querySelector(".related");if(related)related.insertAdjacentElement("beforebegin",lab);else host.append(lab)}else host.append(lab);
 const stage=lab.querySelector(".efs-lab-stage"),orb=lab.querySelector(".efs-lab-orb"),range=lab.querySelector("#efsLabRange"),value=lab.querySelector("[data-lab-value]"),result=lab.querySelector("[data-lab-result]");
 const title=lab.querySelector("[data-lab-title]"),copy=lab.querySelector("[data-lab-copy]"),note=lab.querySelector("[data-lab-note]"),ring=lab.querySelector(".efs-lab-ring"),electrons=lab.querySelector(".efs-lab-electrons"),graphDot=lab.querySelector("[data-graph-dot]");
 for(let i=0;i<8;i++){const electron=document.createElement("i");electron.className="efs-electron";electrons.append(electron)}
 const configs={
  physics:{title:"Motion Explorer",copy:"गति, दूरी और समय के संबंध को बदलकर देखें।",label:"Speed",unit:"m/s",min:1,max:20,initial:5,result:v=>"10 seconds में दूरी = "+(v*10)+" metres",note:"Formula: दूरी = चाल × समय",mode:"physics"},
  atom:{title:"Atom Explorer",copy:"परमाणु के मॉडल में इलेक्ट्रॉन संख्या बदलें। यह एक सरल शैक्षिक मॉडल है।",label:"Electrons",unit:"",min:1,max:8,initial:2,result:v=>"Model में "+v+" electron दिखाए गए हैं।",note:"ध्यान दें: यह Bohr model का सरल दृश्य है, वास्तविक परमाणु का पूरा चित्र नहीं।",mode:"atom"},
  math:{title:"Quadratic Explorer",copy:"x का मान बदलें और y = x² − 4 का परिणाम देखें।",label:"x value",unit:"",min:-6,max:6,initial:2,result:v=>"जब x = "+v+", तब y = "+(v*v-4),note:"Formula: y = x² − 4 · Vertex: (0, −4)",mode:"math"}
 };
 function setMode(mode){
  const c=configs[mode];if(!c)return;stage.dataset.mode=mode;orb.dataset.mode=mode;range.min=c.min;range.max=c.max;range.value=c.initial;range.step=1;
  title.textContent=c.title;copy.textContent=c.copy;lab.querySelector("label").firstChild.textContent=c.label+": ";
  value.textContent=c.initial+(c.unit?" "+c.unit:"");result.textContent=c.result(c.initial);note.textContent=c.note;
  lab.querySelectorAll("[data-lab-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.labMode===mode)));
  ring.hidden=false;electrons.querySelectorAll(".efs-electron").forEach((el,i)=>el.style.display=mode==="atom"&&i<c.initial?"block":"none");graphDot.setAttribute("cx",String((c.initial+6)*10));graphDot.setAttribute("cy",String(110-((c.initial*c.initial-4)+4)*2.8));
 }
 range.addEventListener("input",()=>{const c=configs[stage.dataset.mode],v=Number(range.value);value.textContent=v+(c.unit?" "+c.unit:"");result.textContent=c.result(v);if(c.mode==="physics")stage.style.setProperty("--efs-motion-x",(v*5)+"px");if(c.mode==="atom"){ring.style.width=(190+v*12)+"px";ring.style.height=(70+v*5)+"px";electrons.querySelectorAll(".efs-electron").forEach((el,i)=>el.style.display=i<v?"block":"none")}if(c.mode==="math"){graphDot.setAttribute("cx",String((v+6)*10));graphDot.setAttribute("cy",String(110-((v*v-4)+4)*2.8))}});
 lab.querySelectorAll("[data-lab-mode]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.labMode)));
 setMode("physics");
}

if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>addLearningLab());else addLearningLab();
const labObserverTarget=document.getElementById("view");
if(labObserverTarget&&"MutationObserver"in window)new MutationObserver(()=>addLearningLab(labObserverTarget)).observe(labObserverTarget,{childList:true,subtree:true});
})();