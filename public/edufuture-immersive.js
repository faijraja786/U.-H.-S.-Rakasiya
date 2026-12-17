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
})();