(()=>{"use strict";
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function bindStage(stage){
 if(stage.dataset.efsBound)return;stage.dataset.efsBound="1";
 stage.addEventListener("pointermove",event=>{
  if(event.pointerType==="touch")return;
  const r=stage.getBoundingClientRect(),x=clamp((event.clientX-r.left)/r.width,0,1),y=clamp((event.clientY-r.top)/r.height,0,1);
  stage.style.setProperty("--efs-mx",((x-.5)*2).toFixed(3));
  stage.style.setProperty("--efs-my",((y-.5)*2).toFixed(3));
  stage.classList.add("is-active");
 });
 stage.addEventListener("pointerleave",()=>{stage.style.setProperty("--efs-mx","0");stage.style.setProperty("--efs-my","0");stage.classList.remove("is-active")});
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
})();