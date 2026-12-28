import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, API_BASE } from "./firebase-config.js";
const auth=getAuth(initializeApp(firebaseConfig));
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state={courses:[],goal:"all",query:"",board:"",language:"",role:"checking",enrolledIds:new Set()};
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
function imageFor(course){
 const value=(String(course.id||"")+" "+String(course.title||"")+" "+String(course.category||"")).toLowerCase();
 const rules=[
  [/class-6|class-7|class-8/,"photo-1509062522246-3755977927d7"],
  [/class-9|class-10/,"photo-1434030216411-0b793f4b4173"],
  [/class-11|class-12/,"photo-1532094349884-543bc11b234d"],
  [/spoken|english|communication|interview/,"photo-1543269865-cbf427effbad"],
  [/python|javascript|programming|html|css|coding|web-design|api-integration|agents|chatbots/,"photo-1515879218367-8466d910aaa4"],
  [/law|rights|legal/,"photo-1589829545856-d10d557cf95f"],
  [/computer|digital-literacy/,"photo-1516321318423-f06f85e504b3"],
  [/artificial-intelligence|prompt|rag|machine-learning|deep-learning|computer-vision|mlops|ai-|vector|data-science|fine-tuning|voice-audio/,"photo-1677442136019-21780ecad995"]
 ];
 const match=rules.find(([pattern])=>pattern.test(value));
 const photo=match?match[1]:"photo-1522202176988-66273c2fd55f";
 return "https://images.unsplash.com/"+photo+"?auto=format&fit=crop&w=900&q=82";
}
function dateLabel(value){if(!value)return "";const d=new Date(value);return Number.isNaN(d.getTime())?"":d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});}
function finishLabel(course){
 const explicit=dateLabel(course.endDate||course.endsAt);if(explicit)return explicit;
 const match=String(course.duration||"").match(/(\d+)\s*(day|days|week|weeks|month|months)/i);
 if(!match)return String(course.duration||"").toLowerCase().includes("self-paced")?"No fixed end date (self-paced)":"End date not published yet";
 const start=new Date(course.startDate||course.startsAt||Date.now()),amount=Number(match[1]),unit=match[2].toLowerCase();
 if(unit.startsWith("day"))start.setDate(start.getDate()+amount);
 else if(unit.startsWith("week"))start.setDate(start.getDate()+amount*7);
 else start.setMonth(start.getMonth()+amount);
 return dateLabel(start);
}
function isBoardCourse(course){return course.track==="board_prep"||/^class-(?:[6-9]|1[0-2])(?:-|$)/i.test(String(course.id||""))||/class\s*(?:6|7|8|9|10|11|12).*board|board prep/i.test(String(course.title||"")+" "+String(course.category||""));}
function languageLabel(course){const raw=Array.isArray(course.languages)?course.languages.join(" "):String(course.language||course.medium||"");if(/hinglish/i.test(raw))return "HINGLISH";if(/hindi/i.test(raw)&&/english/i.test(raw))return "HINDI / ENGLISH";if(/english/i.test(raw))return "ENGLISH";if(/hindi/i.test(raw))return "HINDI";return "LANGUAGE INFO NOT SET";}
function curriculumCount(course){const modules=Number(course.moduleCount||course.chapterCount||course.modules?.length||0),lessons=Number(course.lessonCount||course.lessons?.length||0);return modules?modules+" modules":lessons?lessons+" lessons":"Curriculum details pending";}
function closeDetails(){$("batchDetailModal").hidden=true;document.body.classList.remove("modal-open")}
function openCourseDetails(course){
 const duration=course.duration||"Self-paced",price=course.isFree===true||Number(course.priceInr||0)===0?"Free":"₹"+Number(course.priceInr).toLocaleString("en-IN"),start=dateLabel(course.startDate||course.startsAt)||(String(course.duration||"").toLowerCase().includes("self-paced")?"Starts when you enrol":"Schedule not published yet"),finish=finishLabel(course);
 const skills=Array.isArray(course.skills)?course.skills:[],includes=Array.isArray(course.includes)?course.includes:[(course.lessonCount||0)+" published lessons", "Lesson revision notes and downloadable PDFs", course.hasModuleAssessment?"Module knowledge check":"Module knowledge check not published yet", course.hasProject?"Applied project":"Project not published yet"];
 const boardPrep=isBoardCourse(course),certificateCopy=boardPrep?"<p><b>Board Prep:</b> Classes 6–12 courses never issue Skills certificates. This course is for school learning and progress only.</p>":"<p><b>Skills Track certificate requirements:</b> complete 100% of lessons, receive approval for practical work and concept viva, then pass 50 MCQs in 60 minutes with at least 38/50 (75%). The certificate remains pending until Admin approval.</p>";
 $("batchDetailContent").innerHTML='<div class="detail-cover"><img src="'+esc(course.bannerUrl||course.coverUrl||course.coverImage||imageFor(course))+'" alt="'+esc(course.title)+' learning cover"><span>'+esc(course.category||"STUDYMELD PROGRAMME")+'</span></div><div class="detail-body"><span class="eyebrow">STUDYMELD • PROGRAMME DETAILS</span><h2>'+esc(course.title)+'</h2><p>'+esc(course.description||"A structured learning programme with guided lessons and practice.")+'</p><div class="detail-facts"><div><small>Duration</small><b>'+esc(duration)+'</b></div><div><small>Start</small><b>'+esc(start)+'</b></div><div><small>Finish</small><b>'+esc(finish)+'</b></div><div><small>Level</small><b>'+esc(course.level||"Beginner friendly")+'</b></div><div><small>Price</small><b>'+esc(price)+'</b></div><div><small>Lessons in programme</small><b>'+esc(course.lessonCount||0)+'</b></div></div><h3>What you will get</h3><div class="detail-includes">'+(includes.length?includes.map(x=>'<span>✓ '+esc(x)+'</span>').join(""):'<span>✓ Structured lessons and learning sequence</span><span>✓ Lesson revision notes and downloadable PDFs after completion</span><span>✓ Practice activities and progress tracking</span><span>✓ Projects or applied activities where published</span>')+'</div>'+(skills.length?'<h3>Topics covered</h3><div class="batch-tags">'+skills.map(x=>'<span>'+esc(x)+'</span>').join("")+'</div>':"")+'<h3>Assessment & certificate</h3>'+certificateCopy+'<div class="detail-actions"><button class="detail-enrol" id="detailEnrol" type="button">'+(state.role==="student"||state.role==="guest"?(state.enrolledIds.has(course.id)?"Resume Class ↗":"Continue to enrol ↗"):state.role==="checking"?"Checking account…":"Open management workspace ↗")+'</button><button class="detail-close" id="detailClose" type="button">Close</button></div></div>';
 $("batchDetailModal").hidden=false;document.body.classList.add("modal-open");
 $("detailClose").onclick=closeDetails;$("detailEnrol").onclick=()=>{if(state.role==="student"||state.role==="guest"){if(boardPrep){const grade=String(course.id||"").match(/(?:class-)?(6|7|8|9|10|11|12)/i)?.[1]||"10";location.href="./classes.html?class="+encodeURIComponent(grade);}else location.href="./courses.html?enrol="+encodeURIComponent(course.id);}else location.href="./index.html";};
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
  const boardValue=String(course.board||course.boardName||"").toLowerCase(),languageValue=(Array.isArray(course.languages)?course.languages.join(" "):String(course.language||course.medium||"")).toLowerCase();
  const matchesBoard=!state.board||!boardValue||boardValue===state.board.toLowerCase();
  const matchesLanguage=!state.language||!languageValue||languageValue.includes(state.language.toLowerCase());
  const hay=(course.title+" "+course.description+" "+course.category+" "+course.id+" "+(course.skills||[]).join(" ")).toLowerCase();
  return matchesGoal&&matchesBoard&&matchesLanguage&&hay.includes(state.query);
 });
 $("catalogTitle").textContent=state.goal==="all"?"Explore all programmes":$("goalGrid").querySelector('[data-goal="'+state.goal+'"] b')?.textContent||"Explore programmes";
 $("catalogSub").textContent=filtered.length+" learning programme"+(filtered.length===1?"":"s")+" available in this selection.";
 $("batchGrid").innerHTML=filtered.length?filtered.map((c,i)=>{
  const tags=(Array.isArray(c.skills)?c.skills:[]).slice(0,3);
  const boardPrep=isBoardCourse(c),language=languageLabel(c),chapters=curriculumCount(c),resume=state.enrolledIds.has(c.id);
  const category=esc(c.category||"Learning path");
  const description=esc(c.description||"A structured StudyMeld learning programme with guided lessons and practice.");
  const duration=esc(c.duration||"Self-paced");
  const level=esc(c.level||"All levels");
  const cover=esc(c.bannerUrl||c.coverUrl||c.coverImage||imageFor(c));
  const isFree=c.isFree===true||Number(c.priceInr||0)===0;const priceLabel=isFree?"FREE":"₹"+Number(c.priceInr||0).toLocaleString("en-IN");
  return '<article class="batch-card"><div class="batch-cover"><img class="batch-cover-image" src="'+cover+'" alt="'+esc(c.title)+' — relevant learning image" loading="lazy">'+(c.brandLogoUrl?'<img class="batch-brand-logo" src="'+esc(c.brandLogoUrl)+'" alt="'+esc(c.title)+' logo">':"")+'<span class="cover-tag">STUDYMELD • '+priceLabel+'</span></div><div class="batch-body"><div class="batch-meta"><span class="batch-category">'+category+'</span><span class="free-label">'+priceLabel+'</span></div><h3>'+esc(c.title)+'</h3><p>'+description+'</p><div class="batch-tags">'+tags.map(t=>'<span>'+esc(t)+'</span>').join("")+'<span>'+level+'</span><span class="batch-language">'+esc(language)+'</span><span class="batch-chapters">'+esc(chapters)+'</span><span class="batch-track">'+(boardPrep?"BOARD PREP · NO CERTIFICATE":"SKILLS TRACK")+'</span><span class="batch-curriculum">'+(c.curriculumStatus==="deep"?"DEEP CURRICULUM":"CURRICULUM EXPANSION IN PROGRESS")+'</span></div><div class="batch-foot"><small>'+duration+'</small><button class="batch-open" type="button" data-open-course="'+esc(c.id)+'">'+(resume?"Resume Class":isFree?"100% FREE • Start Learning":"View batch details")+' ↗</button></div></div></article>'
 }).join(""):'<div class="empty-state"><b>No programmes found in this selection.</b><br>Try another goal or change your search.</div>';
 $("batchGrid").querySelectorAll("[data-open-course]").forEach(button=>button.addEventListener("click",()=>{const course=state.courses.find(item=>item.id===button.dataset.openCourse);if(course)openCourseDetails(course)}));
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
$("batchBoardFilter")?.addEventListener("change",event=>{state.board=event.target.value;render()});
$("batchLanguageFilter")?.addEventListener("change",event=>{state.language=event.target.value;render()});
$("goalGrid").querySelectorAll("[data-goal]").forEach(button=>button.addEventListener("click",()=>{
 state.goal=button.dataset.goal;
 $("goalGrid").querySelectorAll("[data-goal]").forEach(item=>item.classList.toggle("selected",item===button));
 render();
}));
onAuthStateChanged(auth,async user=>{
 state.role=user?"checking":"guest";
 if(user){
  try{
   const token=await user.getIdToken();
   const response=await fetch(API_BASE.replace(/\/+$/,"")+"/api/ensureStudentRole",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({data:{}})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(payload.error?.message||"Role verification failed.");
   state.role=payload.data?.role||"student";
   try{const enrollToken=await user.getIdToken();const er=await fetch(API_BASE.replace(/\\/+$/,"")+"/api/getMyCourseEnrollments",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+enrollToken},body:JSON.stringify({data:{}})});const ep=await er.json().catch(()=>({}));if(er.ok){const rows=ep.data?.enrollments||ep.data?.courses||[];state.enrolledIds=new Set(rows.map(row=>row.courseId||row.id).filter(Boolean));}}catch(error){console.warn("Course resume status unavailable:",error)}
  }catch(error){state.role="restricted";$("batchStatus").textContent="Account role could not be verified. Open your dashboard before continuing.";}
 }else state.role="guest";
 render();
});
$("batchDetailClose")?.addEventListener("click",closeDetails);
$("batchDetailModal")?.addEventListener("click",event=>{if(event.target.id==="batchDetailModal")closeDetails()});
load();
