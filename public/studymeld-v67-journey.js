import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps()[0] || initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const root = document.getElementById("smPublicCatalog");
if (!root) console.warn("StudyMeld public catalog mount is missing.");

const boards = [
  {name:"Bihar Board",short:"BIHAR",medium:"HINDI",tone:"bihar",subjects:"NCERT-aligned concepts · BSEB pattern · chapter tests"},
  {name:"CBSE",short:"CBSE",medium:"ENGLISH / HINGLISH",tone:"cbse",subjects:"NCERT syllabus · competency questions · board practice"},
  {name:"UP Board",short:"UP BOARD",medium:"HINDI",tone:"up",subjects:"UPMSP syllabus · chapter-wise learning · exam practice"},
  {name:"Jharkhand Board",short:"JAC",medium:"HINDI / ENGLISH",tone:"jac",subjects:"JAC syllabus · concept lessons · exam practice"}
];
const classes = [6,7,8,9,10,11,12];
const skills = [
 ["Prompt Engineering","Write clear prompts and evaluate AI outputs.","Foundations · prompt patterns · evaluation"],
 ["AI Workflow Automation","Connect tools and automate repeatable workflows.","Triggers · actions · human review"],
 ["AI Content & Media","Plan and create responsible digital content.","Writing · visuals · publishing"],
 ["AI Agents & Chatbots","Design task-focused assistants and chatbots.","Conversation design · tools · testing"],
 ["Retrieval-Augmented Generation","Ground AI answers in trusted knowledge.","Chunking · retrieval · evaluation"],
 ["Python for AI & Data","Build a practical Python foundation.","Syntax · data · mini projects"],
 ["AI Fine-Tuning","Understand model adaptation and evaluation.","Datasets · training concepts · validation"],
 ["Machine Learning","Learn core supervised and unsupervised methods.","Features · models · metrics"],
 ["Deep Learning","Explore neural networks and representation learning.","Neurons · training · applications"],
 ["Natural Language Processing","Work with text and language data.","Tokens · embeddings · language tasks"],
 ["Computer Vision","Understand image data and visual models.","Pixels · classification · detection"],
 ["Data Science & Analytics","Turn datasets into clear insights.","Cleaning · analysis · visualisation"],
 ["AI Ethics & Safety","Build and assess AI responsibly.","Fairness · privacy · safety"],
 ["Voice & Audio AI","Explore speech and audio workflows.","Speech · transcription · audio tasks"],
 ["Vector Databases","Understand semantic search foundations.","Embeddings · indexing · retrieval"],
 ["MLOps","Learn model delivery and monitoring concepts.","Pipelines · deployment · monitoring"],
 ["AI for Education","Create learning experiences with AI tools.","Lesson design · feedback · assessment"],
 ["AI Product Building","Plan and prototype useful AI products.","Research · prototype · iteration"]
];
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const batchData = boards.flatMap(board => classes.map(cls => ({
 key: board.short.toLowerCase().replace(/\W+/g,"-")+"-class-"+cls,
 name: board.name+" · Class "+cls, board:board.name, cls, language:board.medium, highlights:board.subjects,
 syllabus: ["Mathematics","Science","Social Science","English","Hindi / Language","Chapter-wise revision","Practice tests"]
})));
const skillData = skills.map((s,i)=>({key:"skill-"+(i+1),name:s[0],description:s[1],modules:s[2].split(" · "),language:"HINGLISH"}));
let selected = null;
let authMode = "signup";
let pending = null;

function card(item, isSkill=false, index=0) {
 const title = item.name;
 const subtitle = isSkill ? item.description : item.highlights;
 const badge = isSkill ? "SKILL TRACK" : item.language;
 const modules = isSkill ? item.modules : item.syllabus;
 return `<article class="sm-catalog-card">
  <div class="sm-catalog-banner ${isSkill?"skill-banner":"board-"+boards.find(b=>b.name===item.board)?.tone}" style="--card-index:${index}">
   <span class="sm-catalog-overline">${isSkill?"STUDYMELD SKILLS":esc(item.board)}</span>
   <strong>${isSkill?esc(title):"CLASS "+item.cls}</strong>
   <span class="sm-catalog-banner-mark">${isSkill?"":""}</span>
  </div>
  <div class="sm-catalog-card-body"><div class="sm-catalog-card-top"><span class="sm-catalog-language">${esc(badge)}</span><span class="sm-catalog-free">₹0 / FREE</span></div>
   <h3>${esc(title)}</h3><p>${esc(subtitle)}</p>
   <div class="sm-catalog-highlights">${modules.slice(0,3).map(m=>`<span>${esc(m)}</span>`).join("")}</div>
   <div class="sm-catalog-card-actions"><button type="button" class="sm-catalog-outline" data-syllabus="${esc(item.key)}">Explore Syllabus</button><button type="button" class="sm-catalog-enroll" data-enroll="${esc(item.key)}">Enroll Free</button></div>
  </div>
 </article>`;
}
function renderCatalog() {
 if (!root) return;
 root.innerHTML = `<section class="sm-public-catalog" aria-labelledby="smCatalogTitle">
  <div class="sm-catalog-heading"><div><span class="sm-ai-eyebrow">OPEN TO EVERY LEARNER · NO LOGIN TO BROWSE</span><h2 id="smCatalogTitle">Find your <span>learning batch.</span></h2><p>Explore board batches and skill pathways first. Sign in only when you're ready to enrol.</p></div><a href="#smSkillCatalog">Explore 18 skill courses ↓</a></div>
  <div class="sm-catalog-filterbar"><label for="smBoardFilter">Board</label><select id="smBoardFilter"><option value="all">All boards</option>${boards.map(b=>`<option value="${esc(b.name)}">${esc(b.name)}</option>`).join("")}</select><label for="smClassFilter">Class</label><select id="smClassFilter"><option value="all">All classes</option>${classes.map(n=>`<option value="${n}">Class ${n}</option>`).join("")}</select><label for="smBatchSearch">Search</label><input id="smBatchSearch" type="search" placeholder="Search board or class"></div>
  <div class="sm-catalog-grid" id="smBoardCards">${batchData.map(card).join("")}</div>
  <div class="sm-catalog-heading sm-skill-heading" id="smSkillCatalog"><div><span class="sm-ai-eyebrow">18 PRACTICAL LEARNING PATHWAYS</span><h2>Build skills with <span>clear milestones.</span></h2><p>Skill-track certificates require completion, practical work, concept assessment and approval.</p></div><span class="sm-catalog-count">18 COURSES · ₹0 / FREE</span></div>
  <div class="sm-catalog-grid sm-skill-grid">${skillData.map((s,i)=>card(s,true,i)).join("")}</div>
 </section><div class="sm-catalog-detail-backdrop" id="smSyllabusBackdrop" hidden><section class="sm-catalog-detail" role="dialog" aria-modal="true" aria-labelledby="smSyllabusTitle"><button class="sm-catalog-close" id="smSyllabusClose" aria-label="Close syllabus">×</button><span class="sm-ai-eyebrow">COURSE PREVIEW</span><h2 id="smSyllabusTitle"></h2><p id="smSyllabusDescription"></p><ol id="smSyllabusModules"></ol><button class="sm-catalog-enroll" id="smSyllabusEnroll">Enroll Free</button></section></div>
 <div class="sm-enrol-backdrop" id="smEnrollBackdrop" hidden><section class="sm-enrol-modal" role="dialog" aria-modal="true" aria-labelledby="smEnrollTitle"><button class="sm-catalog-close" id="smEnrollClose" aria-label="Close enrollment">×</button><div class="sm-enrol-step" id="smEnrollStep"><span class="sm-ai-eyebrow">STUDENT ENROLLMENT · STEP 1 OF 2</span><h2 id="smEnrollTitle">Create your learning profile.</h2><p id="smEnrollFor"></p><form id="smEnrollForm"><div class="sm-enrol-student-fields" id="smEnrollStudentFields"><label>Student Full Name<input id="smStudentName" autocomplete="name" required maxlength="100" placeholder="Enter student's full name"></label><label>Father's Name (पिता का नाम)<input id="smFatherName" required maxlength="100" placeholder="Enter father's name"></label><label>Parent's Mobile Number (अभिभावक का मोबाइल नंबर)<input id="smParentMobile" inputmode="numeric" autocomplete="tel-national" pattern="[6-9][0-9]{9}" maxlength="10" required placeholder="10-digit mobile number"><small>Used for weekly Parent Progress Report Cards &amp; 48-hour test rank alerts.</small></label><label>City / District<input id="smStudentCity" autocomplete="address-level2" required maxlength="100" placeholder="City or district"></label><button type="button" class="sm-catalog-enroll sm-enrol-submit" id="smEnrollNext">Continue to Account </button></div><div class="sm-enrol-account" id="smEnrollAccountStep" hidden><span>STEP 2 OF 2 · CHOOSE ACCOUNT SIGN-IN</span><button type="button" class="sm-enrol-back" id="smEnrollBack">← Back to student details</button><div class="sm-enrol-mode"><button type="button" data-auth-mode="signup" class="active">Create account</button><button type="button" data-auth-mode="login">Already have account</button></div><label>Email address<input id="smStudentEmail" type="email" autocomplete="email" required placeholder="name@example.com"></label><label>Password<input id="smStudentPassword" type="password" minlength="6" autocomplete="new-password" required placeholder="At least 6 characters"></label><button class="sm-catalog-enroll sm-enrol-submit" type="submit">Create Account &amp; Enroll </button><div class="sm-enrol-divider"><span>OR</span></div><button type="button" class="sm-enrol-google" id="smEnrollGoogle">Continue with Google</button></div><p class="sm-enrol-error" id="smEnrollError" role="alert"></p><small class="sm-enrol-privacy">Parent contact details are stored in the learner's private account profile and should only be used for the stated learning updates.</small></form></div></section></div>`;
 const boardFilter=document.getElementById("smBoardFilter"), classFilter=document.getElementById("smClassFilter"), search=document.getElementById("smBatchSearch");
 if(!boardFilter||!classFilter||!search)return;
 const filter=()=>{const b=boardFilter.value,c=classFilter.value,q=search.value.trim().toLowerCase();document.querySelectorAll("#smBoardCards .sm-catalog-card").forEach((el,i)=>{const item=batchData[i];el.hidden=!( (b==="all"||item.board===b) && (c==="all"||String(item.cls)===c) && (!q||item.name.toLowerCase().includes(q)||item.highlights.toLowerCase().includes(q)) );});};
 [boardFilter,classFilter].forEach(el=>el.addEventListener("change",filter));search.addEventListener("input",filter);
 document.querySelectorAll("[data-syllabus]").forEach(btn=>btn.addEventListener("click",()=>openSyllabus(btn.dataset.syllabus)));
 document.querySelectorAll("[data-enroll]").forEach(btn=>btn.addEventListener("click",()=>openEnrollment(btn.dataset.enroll)));
 const smSyllabusClose=document.getElementById("smSyllabusClose");if(smSyllabusClose)smSyllabusClose.onclick=closeSyllabus;
 document.getElementById("smSyllabusBackdrop")?.addEventListener("click",e=>{if(e.target.id==="smSyllabusBackdrop")closeSyllabus()});
 const smEnrollClose=document.getElementById("smEnrollClose");if(smEnrollClose)smEnrollClose.onclick=closeEnrollment;
 document.getElementById("smEnrollBackdrop")?.addEventListener("click",e=>{if(e.target.id==="smEnrollBackdrop")closeEnrollment()});
 document.getElementById("smEnrollForm")?.addEventListener("submit",submitEmail);
 const smEnrollNext=document.getElementById("smEnrollNext");if(smEnrollNext)smEnrollNext.onclick=goToAccountStep;
 const smEnrollBack=document.getElementById("smEnrollBack");if(smEnrollBack)smEnrollBack.onclick=goToStudentStep;
 const smEnrollGoogle=document.getElementById("smEnrollGoogle");if(smEnrollGoogle)smEnrollGoogle.onclick=submitGoogle;
 document.querySelectorAll("[data-auth-mode]").forEach(b=>b.addEventListener("click",()=>setAuthMode(b.dataset.authMode)));
}
function findItem(key){return batchData.find(x=>x.key===key)||skillData.find(x=>x.key===key)||window.studyMeldBatchCatalog?.list?.().find(x=>x.key===key)||null;}
function openSyllabus(key){const item=findItem(key);if(!item)return;selected=item;const back=document.getElementById("smSyllabusBackdrop");document.getElementById("smSyllabusTitle").textContent=item.name;document.getElementById("smSyllabusDescription").textContent=item.highlights||item.description;const modules=item.syllabus||item.modules;document.getElementById("smSyllabusModules").innerHTML=modules.map((m,i)=>`<li><b>Module ${i+1}:</b> ${esc(m)}</li>`).join("");document.getElementById("smSyllabusEnroll").onclick=()=>{closeSyllabus();openEnrollment(key)};back.hidden=false;document.body.classList.add("sm-v67-modal-open");}
function closeSyllabus(){const el=document.getElementById("smSyllabusBackdrop");if(el)el.hidden=true;document.body.classList.remove("sm-v67-modal-open");}
function openEnrollment(key){selected=findItem(key)||null;pending=null;const backdrop=document.getElementById("smEnrollBackdrop");document.getElementById("smEnrollFor").textContent=selected?"Selected: "+(selected.name||selected.batchName||selected.title||"StudyMeld Batch"):"Create your profile, then choose a batch from the public catalogue.";document.getElementById("smEnrollError").textContent="";document.getElementById("smEnrollForm").reset();goToStudentStep();setAuthMode("signup");const next=document.getElementById("smEnrollNext"),current=auth.currentUser;if(next){if(current&&!current.isAnonymous){next.textContent="Confirm Enrollment";next.onclick=async()=>{try{const profile=profileValues();await saveEnrollment(current,profile);}catch(error){document.getElementById("smEnrollError").textContent=error.message;}};}else{next.textContent="Continue to Account";next.onclick=goToAccountStep;}}backdrop.hidden=false;document.body.classList.add("sm-v67-modal-open");}
function goToStudentStep(){document.getElementById("smEnrollStudentFields").hidden=false;document.getElementById("smEnrollAccountStep").hidden=true;document.querySelector("#smEnrollStep .sm-ai-eyebrow").textContent="STUDENT ENROLLMENT · STEP 1 OF 2";document.getElementById("smEnrollTitle").textContent="Create your learning profile.";document.getElementById("smEnrollError").textContent="";}
function goToAccountStep(){try{profileValues();document.getElementById("smEnrollStudentFields").hidden=true;document.getElementById("smEnrollAccountStep").hidden=false;document.querySelector("#smEnrollStep .sm-ai-eyebrow").textContent="STUDENT ENROLLMENT · STEP 2 OF 2";document.getElementById("smEnrollTitle").textContent="Secure your student account.";document.getElementById("smStudentEmail").focus();document.getElementById("smEnrollError").textContent="";}catch(e){document.getElementById("smEnrollError").textContent=e.message;}}

function closeEnrollment(){const el=document.getElementById("smEnrollBackdrop");if(el)el.hidden=true;document.body.classList.remove("sm-v67-modal-open");}
function setAuthMode(mode){authMode=mode==="login"?"login":"signup";document.querySelectorAll(".sm-enrol-mode [data-auth-mode]").forEach(b=>b.classList.toggle("active",b.dataset.authMode===authMode));const p=document.getElementById("smStudentPassword");if(p)p.autocomplete=authMode==="login"?"current-password":"new-password";const submit=document.querySelector(".sm-enrol-submit");if(submit)submit.textContent=authMode==="login"?"Sign In & Enroll ":"Create Account & Enroll ";}
function profileValues(){const mobileField=document.getElementById("smParentMobile");if(!mobileField)throw new Error("Enrollment form is unavailable. Please refresh and try again.");const mobile=mobileField.value.trim();if(!/^[6-9]\d{9}$/.test(mobile))throw new Error("Parent mobile number must be a valid 10-digit Indian mobile number.");const name=document.getElementById("smStudentName").value.trim(),father=document.getElementById("smFatherName").value.trim(),city=document.getElementById("smStudentCity").value.trim();if(!name||!father||!city)throw new Error("Please complete all student and parent details.");return {studentName:name,fatherName:father,parentMobile:mobile,cityDistrict:city};}
async function saveEnrollment(user,profile){
 const item=selected;
 const record=item?{...item,key:item.key,name:item.name||item.batchName||item.title||item.skill||"Enrolled Batch",batchName:item.batchName||item.title||item.name||"",title:item.title||item.batchName||item.name||"",type:item.type||(item.cls?"school-board":"skill-course"),board:item.board||null,className:item.className||(item.cls?"Class "+item.cls:null),skill:item.skill||"",level:item.level||item.className||"",batchMode:item.batchMode||"subject",startAt:item.startAt||null,startDate:item.startDate||"2027-02-01",language:item.language||item.medium||"HINGLISH",enrolledAt:new Date().toISOString()}:null;
 if(record){if(!window.studyMeldBatchApi?.enroll)throw new Error("Batch enrollment service is unavailable. Please refresh and try again.");await window.studyMeldBatchApi.enroll({batchId:item.key,studentName:profile.studentName,fatherName:profile.fatherName,parentMobile:profile.parentMobile,city:profile.cityDistrict});}
 let local=JSON.parse(localStorage.getItem("sm-ai-course-enrollments")||"[]");if(!Array.isArray(local))local=[];
 const next=record?[...local.filter(x=>x.key!==item.key),record]:local;
 const studentProfile={...profile,uid:user.uid,email:user.email||"",displayName:user.displayName||profile.studentName,updatedAt:new Date().toISOString()};
 localStorage.setItem("sm-ai-course-enrollments",JSON.stringify(next));
 if(record)localStorage.setItem("sm-ai-active-batch",item.key);
 localStorage.setItem("sm-ai-student-profile",JSON.stringify(studentProfile));
 let synced=true;
 try{await setDoc(doc(db,"users",user.uid,"private","studentProfile"),{studentProfile,enrollments:next,updatedAt:serverTimestamp()},{merge:true});}
 catch(error){synced=false;console.warn("Private Firestore profile write was not available; local profile was retained.",error);}
 if(record)window.dispatchEvent(new CustomEvent("studymeld:batchchange",{detail:{batch:record}}));
 window.dispatchEvent(new CustomEvent("studymeld:enrolled",{detail:{batch:record,profile:studentProfile}}));
 closeEnrollment();
 const msg=document.getElementById("guestStatus");
 if(msg){msg.textContent=record?(synced?"Enrolled in "+record.name+". Your profile and batch are saved.":"Enrolled in "+record.name+". Profile sync needs attention."):(synced?"Account and student profile created. Choose a batch from Explore Batches to enrol.":"Account created. Profile is saved on this device; private profile sync needs attention.");msg.hidden=false;}
 setTimeout(()=>{if(window.studymeldAuthUser&&!window.studymeldAuthUser.isAnonymous){document.getElementById("app")?.scrollIntoView({behavior:"smooth",block:"start"});}},250);
 return record;
}
async function submitEmail(event){event.preventDefault();const error=document.getElementById("smEnrollError"),button=document.querySelector(".sm-enrol-submit");if(!error||!button)return;error.textContent="";button.disabled=true;try{const profile=profileValues(),email=document.getElementById("smStudentEmail").value.trim(),password=document.getElementById("smStudentPassword").value;if(password.length<6)throw new Error("Password must contain at least 6 characters.");let credential;if(authMode==="login")credential=await signInWithEmailAndPassword(auth,email,password);else{credential=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(credential.user,{displayName:profile.studentName});}await saveEnrollment(credential.user,profile);}catch(e){error.textContent=e.code==="auth/email-already-in-use"?"This email already has an account. Choose “Already have account” to sign in.":e.message||"Could not complete enrollment.";}finally{button.disabled=false;}}
async function submitGoogle(){const error=document.getElementById("smEnrollError"),button=document.getElementById("smEnrollGoogle");if(!error||!button)return;error.textContent="";try{const profile=profileValues();button.disabled=true;const credential=await signInWithPopup(auth,new GoogleAuthProvider());await saveEnrollment(credential.user,profile);}catch(e){error.textContent=e.message||"Google sign-in was not completed.";}finally{button.disabled=false;}}
function interceptStartFree(event){const target=event.target?.closest?.("#navStartFree,#heroStartFree,#landingLoginBottom,.start-free-btn,[data-open-auth]");if(!target)return;event.preventDefault();event.stopImmediatePropagation();openEnrollment(null);}
document.addEventListener("click",interceptStartFree,true);
window.studyMeldOpenEnrollment=()=>openEnrollment(null);
window.studyMeldCollectEnrollmentDetails=async key=>{await window.studyMeldBatchStore?.refresh?.();openEnrollment(key);};
renderCatalog();
