import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, API_BASE } from "./firebase-config.js";
const auth=getAuth(initializeApp(firebaseConfig));
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state={courses:[],goal:"all",query:""};
const goalTerms={
 school:["school","class","board","science","math","maths","social science","biology","physics","chemistry"],
 technology:["ai academy","artificial intelligence","ai","digital literacy","computer","data","machine learning","technology","prompt engineering","rag","deep learning","computer vision","mlops"],
 programming:["python","html","css","javascript","programming","coding","web"],
 career:["law","career","exam","communication","interview"],
 communication:["spoken english","english","communication","interview"]
};
function goalFor(course){
 const value=(course.category+" "+course.title+" "+course.id+" "+(course.skills||[]).join(" ")).toLowerCase();
 for(const [goal,terms] of Object.entries(goalTerms))if(terms.some(term=>value.includes(term)))return goal;
 return "career";
}
function symbolFor(course){
 const s=(course.title+" "+course.id).toLowerCase();
 if(s.includes("python"))return "Py";
 if(s.includes("artificial")||s.includes("intelligence"))return "✦";
 if(s.includes("html")||s.includes("css"))return "</>";
 if(s.includes("javascript"))return "JS";
 if(s.includes("spoken")||s.includes("english"))return "Aa";
 if(s.includes("law"))return "§";
 if(s.includes("computer")||s.includes("digital"))return "⌘";
 return "SM";
}
function render(){
 const filtered=state.courses.filter(course=>{
  const matchesGoal=state.goal==="all"||goalFor(course)===state.goal;
  const hay=(course.title+" "+course.description+" "+course.category+" "+course.id+" "+(course.skills||[]).join(" ")).toLowerCase();
  return matchesGoal&&hay.includes(state.query);
 });
 $("catalogTitle").textContent=state.goal==="all"?"Explore all programmes":$("goalGrid").querySelector('[data-goal="'+state.goal+'"] b')?.textContent||"Explore programmes";
 $("catalogSub").textContent=filtered.length+" learning programme"+(filtered.length===1?"":"s")+" available in this selection.";
 $("batchGrid").innerHTML=filtered.length?filtered.map((c,i)=>{
  const tags=(Array.isArray(c.skills)?c.skills:[]).slice(0,3);
  const category=esc(c.category||"Learning path");
  const description=esc(c.description||"A structured StudyMeld learning programme with guided lessons and practice.");
  const duration=esc(c.duration||"Self-paced");
  const level=esc(c.level||"All levels");
  const colors=["linear-gradient(130deg,#dceaff,#dff8f5)","linear-gradient(130deg,#e7e4ff,#e2f3ff)","linear-gradient(130deg,#fff0dc,#e2f6ee)","linear-gradient(130deg,#fce5ef,#e5edff)"];
  return '<article class="batch-card"><div class="batch-cover" style="background:'+colors[i%colors.length]+'">'+(c.coverUrl?'<img class="batch-cover-image" src="'+esc(c.coverUrl)+'" alt="'+esc(c.title)+' cover" loading="lazy">':'')+'<span class="cover-tag">STUDYMELD • FREE</span><span class="cover-symbol">'+(c.coverUrl?'':esc(symbolFor(c)))+'</span></div><div class="batch-body"><div class="batch-meta"><span class="batch-category">'+category+'</span><span class="free-label">FREE</span></div><h3>'+esc(c.title)+'</h3><p>'+description+'</p><div class="batch-tags">'+tags.map(t=>'<span>'+esc(t)+'</span>').join("")+'<span>'+level+'</span></div><div class="batch-foot"><small>'+duration+'</small><a class="batch-open" href="./courses.html?enrol='+encodeURIComponent(c.id)+'">View programme ↗</a></div></div></article>';
 }).join(""):'<div class="empty-state"><b>No programmes found in this selection.</b><br>Try another goal or change your search.</div>';
}
async function load(){
 $("batchGrid").innerHTML='<div class="loading-card">Loading the latest StudyMeld course catalogue…</div>';
 try{
  const response=await fetch(API_BASE.replace(/\/+$/,"")+"/api/public/course-catalog",{headers:{Accept:"application/json"}});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.message||"The course catalogue is temporarily unavailable.");
  if(!Array.isArray(payload.courses))throw new Error("The server returned an unexpected course catalogue format.");
  state.courses=payload.courses.filter(c=>c&&typeof c.id==="string"&&typeof c.title==="string");
  render();
  if(!state.courses.length)$("batchStatus").textContent="No programmes have been published yet. The StudyMeld team can add them through the authorised content publishing workflow.";
 }catch(error){
  $("batchGrid").innerHTML='<div class="empty-state"><b>We could not load the live programme list.</b><br>'+esc(error.message)+'<br><button class="batch-open" id="retryBatches" type="button" style="margin-top:14px">Try again</button></div>';
  $("retryBatches")?.addEventListener("click",load);
 }
}
$("batchSearch").addEventListener("input",event=>{state.query=event.target.value.trim().toLowerCase();render()});
$("goalGrid").querySelectorAll("[data-goal]").forEach(button=>button.addEventListener("click",()=>{
 state.goal=button.dataset.goal;
 $("goalGrid").querySelectorAll("[data-goal]").forEach(item=>item.classList.toggle("selected",item===button));
 render();
}));
onAuthStateChanged(auth,()=>{});
load();
