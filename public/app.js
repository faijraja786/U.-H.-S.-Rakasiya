import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, signOut, updateProfile, setPersistence, browserLocalPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, getDocs, query, where, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, API_BASE } from "./firebase-config.js";

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
if ("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

const $ = id => document.getElementById(id);
function studyMeldApplySavedAppearance(){
 try{const s=JSON.parse(localStorage.getItem("sm-appearance-v109")||"null");if(!s)return;const root=document.documentElement,p={blue:{bg:"#F4F8FD",card:"#FFFFFF",text:"#1E293B",line:"#DBEAFE",accent:"#2563EB"},emerald:{bg:"#F0FDF8",card:"#FFFFFF",text:"#15352B",line:"#CDEFE0",accent:"#2563EB"},slate:{bg:"#F1F5F9",card:"#FFFFFF",text:"#1E293B",line:"#CBD5E1",accent:"#475569"},sand:{bg:"#FAF7F0",card:"#FFFEFA",text:"#3F3425",line:"#E8DDC9",accent:"#B7791F"},midnight:{bg:"#0B1220",card:"#111C2E",text:"#E5EDF9",line:"#26364D",accent:"#60A5FA"}}[s.preset||"blue"];if(!p)return;const a={blue:"#2563EB",emerald:"#2563EB",indigo:"#4F46E5",amber:"#D97706",rose:"#E11D48"};const dark=s.mode==="dark"||s.preset==="midnight"||(s.mode==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);const bg=s.advanced?s.background:(dark?"#0B1220":p.bg),surface=dark?"#111C2E":p.card,fg=s.advanced?s.foreground:(dark?"#E5EDF9":p.text),line=dark?"#33465F":p.line,accent=a[s.accent]||p.accent;root.style.setProperty("--sm108-bg",bg);root.style.setProperty("--sm108-card",surface);root.style.setProperty("--sm108-text",fg);root.style.setProperty("--sm108-line",line);root.style.setProperty("--sm108-blue",accent);root.style.setProperty("--page-bg",bg);root.style.setProperty("--surface",surface);root.style.setProperty("--text-primary",fg);root.style.setProperty("--text-secondary",fg);root.style.setProperty("--text-muted",dark?"#A7B5C8":"#64748B");root.style.setProperty("--border-color",line);root.style.setProperty("--primary",accent);root.dataset.smColorMode=(s.mode==="dark"||s.preset==="midnight"||(s.mode==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))?"dark":"light";root.dataset.smContrast=s.contrast||"system";root.style.colorScheme=dark?"dark":"light";root.classList.toggle("sm-high-contrast",s.contrast==="on");}catch(error){console.warn("Saved appearance could not be applied:",error.message);}
}
studyMeldApplySavedAppearance();

window.studyMeldBatchContext = window.studyMeldBatchContext || (() => {
  const read = () => { try { const v=JSON.parse(localStorage.getItem("sm-ai-course-enrollments")||"[]"); return Array.isArray(v)?v.filter(item=>item&&typeof item==="object").map(item=>{const title=item.title||item.name||item.batchName||item.skill||"Enrolled Course";const spoken=/spoken\s*english/i.test(String(item.skill||item.title||item.name||item.batchName||""));return {...item,title,skill:item.skill||(item.type==="skill-course"&&spoken?"Spoken English":"")};}):[]; } catch { return []; } };
  const safe = v => String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  return {
    list: read,
    getActive(){const all=read(),key=localStorage.getItem("sm-ai-active-batch");return all.find(x=>x.key===key)||all[0]||null;},
    set(key){const all=read(),batch=all.find(x=>x.key===key);if(!batch)return false;localStorage.setItem("sm-ai-active-batch",batch.key);window.dispatchEvent(new CustomEvent("studymeld:batchchange",{detail:{batch}}));return true;},
    html(id="smBatchSwitcher"){const all=read(),active=this.getActive();return '<section class="sm-batch-switcher" id="'+safe(id)+'"><label for="'+safe(id)+'Select">YOUR BATCH</label><div><select id="'+safe(id)+'Select" '+(all.length?'':'disabled')+'>'+(all.length?all.map(x=>'<option value="'+safe(x.key)+'" '+(active?.key===x.key?'selected':'')+'>'+safe(x.batchName||x.name||x.title||x.skill||"Enrolled Course")+'</option>').join(""):'<option>No enrolled batches yet</option>')+'</select><span aria-hidden="true">▾</span></div><small>'+(all.length?'Lessons and AI context follow this batch.':'Enroll in a course to add your first batch.')+'</small><button type="button" class="sm-batch-open-classroom" id="'+safe(id)+'AddBatch">＋ Add Batch</button><button type="button" class="sm-batch-open-classroom" id="'+safe(id)+'OpenClassroom" '+(active?'':'disabled')+'>Open Active Batch Classroom →</button></section>';},
    mount(nav,id="smBatchSwitcher"){if(!nav)return;document.getElementById(id)?.remove();nav.insertAdjacentHTML("afterbegin",this.html(id));const select=document.getElementById(id+"Select");select?.addEventListener("change",()=>this.set(select.value));document.getElementById(id+"AddBatch")?.addEventListener("click",()=>window.studyMeldOpenAddBatch?.());document.getElementById(id+"OpenClassroom")?.addEventListener("click",()=>window.studyMeldNavigate?.("batchclassroom"));}
  };
})();
window.studyMeldNavigate = next => { if(next!=="batchclassroom")window.studyMeldAdminPreviewBatch=null; tab=next; render(); };

const call = async (name, data = {}, options = {}) => {
  const current = auth.currentUser;
  if (!current) throw new Error("Please sign in first.");
  const token = await current.getIdToken();
  const response = await fetch(API_BASE.replace(/\/+$/, "") + "/api/" + encodeURIComponent(name), {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({ data }),
    signal: options.signal
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "Unable to connect to the server.");
  return result.data;
};

window.studyMeldBatchApi = {
  async request(path, method = "GET", data = null, authenticated = true) {
    const headers = { "Content-Type": "application/json" };
    if (authenticated) {
      const current = auth.currentUser;
      if (!current || current.isAnonymous) throw new Error("Sign in with a registered account first.");
      headers.Authorization = "Bearer " + await current.getIdToken();
    }
    const response = await fetch(API_BASE.replace(/\/+$/, "") + path, {
      method, headers, ...(data === null ? {} : { body: JSON.stringify({ data }) })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(result.error?.message || "StudyMeld server is temporarily unavailable."); error.status = response.status; throw error; }
    return result.data || {};
  },
  list: async () => (await window.studyMeldBatchApi.request("/api/batches", "GET", null, false)).batches || [],
  enroll: data => window.studyMeldBatchApi.request("/api/batches/enroll", "POST", data),
  myEnrollments: async () => (await window.studyMeldBatchApi.request("/api/batches/my-enrollments")).enrollments || [],
  submitExam: data => window.studyMeldBatchApi.request("/api/batches/submit-exam", "POST", data),
  myExamResults: async () => (await window.studyMeldBatchApi.request("/api/batches/my-exam-results")).results || [],
  leaderboard: batchId => window.studyMeldBatchApi.request("/api/batches/" + encodeURIComponent(batchId) + "/leaderboard"),
  myCertificates: async () => (await window.studyMeldBatchApi.request("/api/batches/my-certificates")).certificates || [],
  progress: async batchId => (await window.studyMeldBatchApi.request("/api/batches/"+encodeURIComponent(batchId)+"/progress")).progress || {},
  submitLesson: data => window.studyMeldBatchApi.request("/api/batches/progress/lesson","POST",data),
  submitPractical: data => window.studyMeldBatchApi.request("/api/batches/progress/practical","POST",data),
  submitViva: data => window.studyMeldBatchApi.request("/api/batches/progress/viva","POST",data),
  reviewAssessment: (id,data) => window.studyMeldBatchApi.request("/api/admin/certificate-requests/"+encodeURIComponent(id)+"/assessment","POST",data),
  saveBatch: data => window.studyMeldBatchApi.request("/api/admin/batches", "POST", data),
  getBatch: async batchId => (await window.studyMeldBatchApi.request("/api/admin/batches/" + encodeURIComponent(batchId))).batch,
  approveSyllabus: batchId => window.studyMeldBatchApi.request("/api/admin/batches/" + encodeURIComponent(batchId) + "/syllabus-approval", "POST", { decision: "approve" }),
  deleteBatch: batchId => window.studyMeldBatchApi.request("/api/admin/batches/" + encodeURIComponent(batchId), "DELETE"),
  certificateRequests: () => window.studyMeldBatchApi.request("/api/admin/certificate-requests"),
  saveCertificateTemplate: data => window.studyMeldBatchApi.request("/api/admin/certificate-template", "POST", data),
  decideCertificate: (id, decision) => window.studyMeldBatchApi.request("/api/admin/certificate-requests/" + encodeURIComponent(id) + "/decision", "POST", { decision })
};
async function uploadContentFile(contentId, file) {
  const current = auth.currentUser;
  if (!current) throw new Error("Please sign in first.");
  const token = await current.getIdToken();
  const response = await fetch(API_BASE.replace(/\/+$/, "") + "/api/content-upload/" + encodeURIComponent(contentId), {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/octet-stream",
      "X-File-Name": encodeURIComponent(file.name),
      "X-File-Type": file.type || ""
    },
    body: file
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "File upload failed.");
  return result.data;
}
async function uploadNoticeFile(id,file){
  const current=auth.currentUser;if(!current)throw new Error("Please sign in first.");
  const token=await current.getIdToken();
  const response=await fetch(API_BASE.replace(/\/+$/,"")+"/api/notice-upload/"+encodeURIComponent(id),{
    method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/octet-stream","X-File-Name":encodeURIComponent(file.name),"X-File-Type":file.type||""},body:file
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error?.message||"Notice media upload failed.");
  return result.data;
}
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function getBatchThumbnailUrl(batch={}) {
 const custom=String(batch.thumbnail||batch.thumbnailUrl||"").trim();if(custom)return custom;
 const board=String(batch.board||"").toLowerCase(),school=batch.type==="school-board"||/bihar|cbse/.test(board),bihar=/bihar/.test(board);
 const name=String(batch.subject||batch.skill||batch.batchName||batch.title||"StudyMeld").trim(),key=name.toLowerCase();
 const themes=[
 [/web|coding|program|developer/,"#071b4b","#087e8b","</>","WEB DEVELOPMENT"],
 [/mobile|app/,"#16245d","#0b9b9a","▣","MOBILE APP"],
 [/ai|machine|ml|prompt/,"#25105d","#087e9b","·","AI & INTELLIGENCE"],
 [/data|excel|finance/,"#063d50","#2563EB","▥","DATA & ANALYTICS"],
 [/cyber|security/,"#101d43","#087e87","⬡","CYBER SECURITY"],
 [/ui|ux|graphic|design/,"#541c75","#d34b83","◈","CREATIVE DESIGN"],
 [/cloud/,"#104078","#08a2aa","","CLOUD"],
 [/market|seo|social|sales|e-commerce|commerce/,"#6b2454","#db713b","","DIGITAL GROWTH"],
 [/video|editing|podcast|copy|content/,"#602b26","#bc4e66","","MEDIA STUDIO"],
 [/project|management/,"#17475c","#1D4ED8","◇","PROJECT MANAGEMENT"]
 ];
 const t=school?{a:bihar?"#0F172A":"#082f68",b:bihar?"#b58a26":"#087e83",icon:bihar?"·":"∑",tag:bihar?"BIHAR BOARD":"CBSE BOARD"}:(themes.find(x=>x[0].test(key))?{a:themes.find(x=>x[0].test(key))[1],b:themes.find(x=>x[0].test(key))[2],icon:themes.find(x=>x[0].test(key))[3],tag:themes.find(x=>x[0].test(key))[4]}:{a:"#25105d",b:"#087e9b",icon:"·",tag:"SKILL COURSE"});
 const safe=v=>String(v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const sub=school?String(batch.className||batch.level||"Class 6–12")+" • "+(bihar?"BSEB":"CBSE"):"BASIC → ADVANCE PRO";
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+t.a+'"/><stop offset="1" stop-color="'+t.b+'"/></linearGradient><radialGradient id="gl"><stop stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="960" height="540" rx="28" fill="url(#g)"/><circle cx="760" cy="230" r="260" fill="url(#gl)"/><g fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"><circle cx="770" cy="250" r="170"/><circle cx="770" cy="250" r="125"/><path d="M590 250H950M770 70V430M645 125L895 375M895 125L645 375"/></g><rect x="48" y="42" width="230" height="42" rx="21" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".28"/><text x="70" y="70" fill="#fff" font-size="18" font-weight="800" letter-spacing="2">STUDYMELD AI</text><text x="52" y="185" fill="#fff" font-size="48" font-weight="900">'+safe(name.slice(0,34))+'</text><text x="54" y="230" fill="#d9fff6" font-size="23" font-weight="700">'+safe(sub)+'</text><g transform="translate(770 250)"><circle r="100" fill="#fff" fill-opacity=".13" stroke="#fff" stroke-opacity=".65" stroke-width="4"/><circle r="78" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2"/><text text-anchor="middle" y="25" font-size="82" font-weight="900" fill="#fff">'+safe(t.icon)+'</text></g><rect x="52" y="365" width="285" height="58" rx="14" fill="#f8d46a"/><text x="72" y="402" fill="#142d39" font-size="20" font-weight="900">'+safe(t.tag)+'</text><rect x="52" y="452" width="856" height="2" fill="#fff" opacity=".3"/><text x="54" y="493" fill="#fff" font-size="19" font-weight="800">LAUNCH • 1 FEB 2027</text><text x="906" y="493" text-anchor="end" fill="#fff" font-size="16" font-weight="700">LEARN • BUILD • GROW</text></svg>';
 return "data:image/svg+xml;charset=UTF-8,"+encodeURIComponent(svg);
}
window.getBatchThumbnailUrl=getBatchThumbnailUrl;
window.studyMeldCompressBatchImage=async file=>{
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type))throw new Error("PNG, JPG या WebP image चुनें।");
 if(file.size>12*1024*1024)throw new Error("Image 12 MB से छोटी होनी चाहिए।");
 const bitmap=await createImageBitmap(file),scale=Math.min(1,960/bitmap.width),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
 let blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.84));
 if(!blob)blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.84));
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("Image compression failed."));reader.readAsDataURL(blob);});
};



window.studyMeldBatchStore=window.studyMeldBatchStore||(()=>{
 const KEY="sm-real-published-batches";
 const localRead=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x.filter(b=>b&&b.published!==false):[];}catch{return[];}};
 const write=items=>{try{localStorage.setItem(KEY,JSON.stringify(items));}catch(error){console.warn("Batch local cache unavailable:",error);}};
 return {
  list:localRead,
  async refresh(){try{const remote=await window.studyMeldBatchApi.list();write(remote);return remote;}catch(error){console.warn("Central batch API unavailable; showing cached catalog:",error.message);return localRead();}},
  async save(item){const next={...item,adminCreated:true,published:true,updatedAt:new Date().toISOString()};try{const result=await window.studyMeldBatchApi.saveBatch(next);const saved=result.batch||next;const all=localRead(),i=all.findIndex(x=>x.key===saved.key);if(i<0)all.push(saved);else all[i]=saved;write(all);return saved;}catch(error){if(error.status&&![502,503,504].includes(error.status))throw error;const all=localRead(),i=all.findIndex(x=>x.key===next.key);if(i<0)all.push(next);else all[i]=next;write(all);next.localOnly=true;console.warn("Batch saved to local fallback only:",error.message);return next;}},
  async remove(key){try{await window.studyMeldBatchApi.deleteBatch(key);write(localRead().filter(x=>x.key!==key));return true;}catch(error){console.warn("Central delete failed; local cache retained:",error.message);throw error;}}
 };
})();
try{await setPersistence(auth,browserLocalPersistence)}catch(e){console.warn("StudyMeld AI: browser persistence unavailable; continuing with default Firebase Auth persistence.",e)}
let user=null, role="student", tab="batches", activeQuiz=null, answers={}, timer=null, activeQrStop=null;
let roleRetryTimer=null,roleRetryAttempt=0;
function clearRoleRetry(){if(roleRetryTimer){clearTimeout(roleRetryTimer);roleRetryTimer=null;}roleRetryAttempt=0;}
function workspaceToast(message){let toast=$("smWorkspaceWakeToast");if(!toast){toast=document.createElement("div");toast.id="smWorkspaceWakeToast";toast.className="sm-workspace-wake-toast";toast.setAttribute("role","status");toast.setAttribute("aria-live","polite");$("app").append(toast);}toast.textContent=message;toast.hidden=false;return toast;}
function hideWorkspaceToast(){const toast=$("smWorkspaceWakeToast");if(toast)toast.hidden=true;}
function scheduleRoleRetry(current){
  if(!current||auth.currentUser?.uid!==current.uid||!window.studymeldRoleFallback)return;
  const delays=[5000,12000,25000,45000,60000],delay=delays[Math.min(roleRetryAttempt,delays.length-1)];
  roleRetryTimer=setTimeout(async()=>{
    roleRetryTimer=null;
    if(auth.currentUser?.uid!==current.uid||!window.studymeldRoleFallback)return;
    try{
      await call("ensureStudentRole",{}, {signal:AbortSignal.timeout(12000)});
      const snap=await getDoc(doc(db,"roles",current.uid));
      if(!snap.exists())throw Error("Learner role record is not available yet.");
      const verified=snap.data()||{},validRoles=["student","teacher","admin","superadmin","headteacher"];
      const normalizedRole=String(verified.role||"").toLowerCase();const verifiedRole=validRoles.includes(normalizedRole)?normalizedRole:"student";
      role=verifiedRole==="student"&&isStudyMeldOwner(current)?"superadmin":verifiedRole;window.studymeldUserRole=role;window.studymeldUserProfile=verified;window.studymeldRoleFallback=false;
      const displayName=verified.displayName||current.displayName||current.email||"Learner";
      $("identity").textContent=displayName;$("avatarInitial").textContent=(displayName.trim().charAt(0)||"U").toLocaleUpperCase("hi-IN");$("profileName").textContent=displayName;$("profileEmail").textContent=current.email||"";$("profileClass").textContent=[verified.className,verified.board,verified.medium].filter(Boolean).join(" • ");$("profileRole").textContent=role==="superadmin"||role==="headteacher"?"Head Teacher":role==="admin"||role==="teacher"?"Teacher":"Student";$("roleBadge").textContent=current.isAnonymous?"GUEST MODE":"✓ "+$("profileRole").textContent.toUpperCase();
      hideWorkspaceToast();clearRoleRetry();
      if(verifiedRole==="student"&&!current.isAnonymous&&(!verified.displayName||!verified.className||!verified.board||!verified.medium)){await showStudentProfileSetup(current,verified);return;}
      render();
    }catch(error){console.warn("StudyMeld AI role verification retry:",error);roleRetryAttempt++;scheduleRoleRetry(current);}
  },delay);
}

function msg(t,ok=false){$("authMessage").textContent=t;$("authMessage").className=ok?"success":"error"}
function alertMsg(t){window.alert(t)}
function panel(title,body){$("view").innerHTML='<section class="panel ef-page-panel"><header class="ef-page-heading"><span class="eyebrow">Developed by Faij Raja • LEARNING WORKSPACE</span><h2>'+esc(title)+'</h2></header><div class="ef-page-body">'+body+'</div></section>'}
function dateText(v){if(!v)return "—";const d=new Date(v);return Number.isNaN(d.getTime())?"—":d.toLocaleString("hi-IN")}
let authReturnFocus=null;function closeAuthModal(restoreFocus=true){const modal=$("auth");if(modal){modal.hidden=true;modal.style.display="none";modal.setAttribute("aria-hidden","true");}document.body.classList.remove("sm-auth-open");if(restoreFocus&&authReturnFocus?.isConnected&&!authReturnFocus.closest("[hidden]"))authReturnFocus.focus();authReturnFocus=null;}
function isAuthenticated(){return Boolean(auth.currentUser&&!auth.currentUser.isAnonymous)}
function isStudyMeldOwner(current=auth.currentUser){return String(current?.email||"").trim().toLowerCase()==="faijraja28@gmail.com";}
async function openAuthModal(mode="login"){
 try{if(typeof auth.authStateReady==="function")await auth.authStateReady();}catch(error){console.warn("StudyMeld AI auth state check:",error);}
 if(isAuthenticated()){openApp();return;}
 const modal=$("auth");if(!modal)throw new Error("Authentication modal #auth is missing.");
 $("app").hidden=true;$("publicHome").hidden=false;authReturnFocus=document.activeElement;modal.hidden=false;modal.style.display="flex";modal.style.visibility="visible";modal.style.opacity="1";modal.style.removeProperty("z-index");modal.setAttribute("aria-hidden","false");document.body.classList.add("sm-auth-open");setAuthMode(mode);
 const focusTarget=mode==="signup"?$("name"):$("email");setTimeout(()=>focusTarget?.focus(),0);
}
function setAuthMode(mode){
 const signup=mode==="signup",name=$("name"),loginButton=$("login"),signupButton=$("signup");
 const nameLabel=document.querySelector('label[for="name"]');
 if(name){name.hidden=!signup;name.required=signup;}
 if(nameLabel)nameLabel.hidden=!signup;
 if(loginButton)loginButton.hidden=signup;
 if(signupButton)signupButton.hidden=!signup;
 document.querySelectorAll("[data-auth-mode]").forEach(button=>{const active=button.dataset.authMode===(signup?"signup":"login");button.classList.toggle("active",active);button.setAttribute("aria-selected",String(active));});
 $("authTitle").textContent=signup?"Create your free account":"Welcome to StudyMeld AI";
 $("authMessage").textContent="";
}
function ensureWorkspaceStyles(){if(document.getElementById("studymeldAppStyles"))return;const link=document.createElement("link");link.id="studymeldAppStyles";link.rel="stylesheet";link.href="./studymeld-app.css?v=114";document.head.appendChild(link);}
function openApp(){ensureWorkspaceStyles();closeAuthModal(false);$("publicHome").hidden=true;$("app").hidden=false;document.dispatchEvent(new CustomEvent("studymeld:workspace-open")) }
function openPublicHome(){closeAuthModal();$("publicHome").hidden=false;$("app").hidden=true}
function openLogin(){openAuthModal("login");}
function openSettings(){if(!auth.currentUser){openLogin();return;}tab="settings";openApp();render();}

if($("landingLogin"))$("landingLogin").onclick=()=>isAuthenticated()?openSettings():openLogin();
if($("navStartFree"))$("navStartFree").onclick=()=>openAuthModal("signup");
if($("heroStartFree"))$("heroStartFree").onclick=()=>openAuthModal("signup");
["landingLoginBottom","landingLoginPlan"].forEach(id=>{const el=$(id);if(el)el.onclick=()=>auth.currentUser?openApp():openAuthModal("signup");});
if($("loginBack"))$("loginBack").onclick=closeAuthModal;
if($("authClose"))$("authClose").onclick=closeAuthModal;
document.querySelectorAll("[data-auth-mode]").forEach(button=>button.addEventListener("click",()=>setAuthMode(button.dataset.authMode)));
document.addEventListener("keydown",event=>{const modal=$("auth");if(!modal||modal.hidden)return;if(event.key==="Escape"){event.preventDefault();closeAuthModal();return;}if(event.key==="Tab"){const items=[...modal.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden&&el.getAttribute("aria-hidden")!=="true"&&el.getClientRects().length);if(!items.length){event.preventDefault();modal.focus();return;}const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});document.addEventListener("click",event=>{const modal=$("auth");if(!modal||modal.hidden||modal.contains(event.target))return;closeAuthModal();event.preventDefault();event.stopImmediatePropagation();},true);
document.querySelectorAll("button").forEach(button=>{if(/^start free/i.test(button.textContent.trim()))button.classList.add("start-free-btn");});
document.addEventListener("click",event=>{const trigger=event.target?.closest?.("#navStartFree,#heroStartFree,#landingLoginBottom,#landingNavStartFree,#landingGuestAI,.start-free-btn,[data-open-auth],[data-public-enroll]");if(!trigger)return;event.preventDefault();event.stopImmediatePropagation();if(trigger.id==="landingGuestAI"){startGuest("aichat");return;}if(trigger.hasAttribute("data-public-enroll")){window.studyMeldCollectEnrollmentDetails?.(trigger.dataset.publicEnroll);return;}if(window.studyMeldOpenEnrollment){window.studyMeldOpenEnrollment();return;}openAuthModal("signup").catch(error=>console.error("StudyMeld sign-in modal unavailable:",error));},true);;
async function startGuest(target){
 const status=$("guestStatus");if(status)status.textContent="Opening guest learning…";
 try{sessionStorage.setItem("ef_guest_target",target);sessionStorage.setItem("ef_guest_class",$("guestClass")?.value||"Class 10");sessionStorage.setItem("ef_guest_board",$("guestBoard")?.value||"Other State Board");sessionStorage.setItem("ef_guest_medium",$("guestMedium")?.value||"Hindi");if(auth.currentUser?.isAnonymous){tab=target;render();openApp();return;}await signInAnonymously(auth);}
 catch(e){sessionStorage.removeItem("ef_guest_target");if(status)status.textContent="Guest access is not enabled yet. Sign In, or enable Anonymous sign-in in Firebase Authentication.";}
}
document.addEventListener("click",event=>{const link=event.target?.closest?.("[data-workspace-tab]");if(!link)return;event.preventDefault();const target=link.dataset.workspaceTab||"batches",next=target==="education"?"batches":target;if(isAuthenticated()){tab=next;openApp();render();}else startGuest(next);},true);

$("signup").onclick=async()=>{try{const name=$("name").value.trim(),email=$("email").value.trim(),password=$("password").value;if(!name||!email||password.length<6)throw Error("Enter your name, email, and a password of at least 6 characters.");const c=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(c.user,{displayName:name})}catch(e){msg(e.message)}};
$("login").onclick=async()=>{try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value)}catch(e){msg(e.message)}};
$("togglePassword").onclick=()=>{const field=$("password"),show=field.type==="password";field.type=show?"text":"password";$("togglePassword").textContent=show?"Hide":"Show";$("togglePassword").setAttribute("aria-label",show?"Hide password":"Show password");$("togglePassword").setAttribute("aria-pressed",String(show))};
$("google").onclick=async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){msg(e.message)}};
$("reset").onclick=async()=>{try{const email=$("email").value.trim();if(!email)throw Error("Enter your email first.");await sendPasswordResetEmail(auth,email);msg("Password reset link ईमेल पर भेज दिया गया है।",true)}catch(e){msg(e.message)}};
if($("profileToggle")&&$("profileMenu"))$("profileToggle").onclick=()=>{const menu=$("profileMenu"),open=menu.hidden;menu.hidden=!open;$("profileToggle").setAttribute("aria-expanded",String(open))};
if($("profileSettingsAction"))$("profileSettingsAction").onclick=()=>{if($("profileMenu"))$("profileMenu").hidden=true;if($("profileToggle"))$("profileToggle").setAttribute("aria-expanded","false");openSettings();};
document.addEventListener("click",e=>{if(!e.target.closest(".profile-wrap")){if($("profileMenu"))$("profileMenu").hidden=true;if($("profileToggle"))$("profileToggle").setAttribute("aria-expanded","false");}});
if($("menuToggle"))$("menuToggle").onclick=()=>{
  const app=$("app"),button=$("menuToggle"),mobile=window.matchMedia("(max-width: 820px)").matches;
  if(mobile){
    const open=!app.classList.contains("menu-open");
    app.classList.toggle("menu-open",open);
    button.setAttribute("aria-expanded",String(open));
    button.setAttribute("aria-label",open?"Close navigation menu":"Open navigation menu");
  }else{
    const collapsed=!app.classList.contains("sidebar-collapsed");
    app.classList.toggle("sidebar-collapsed",collapsed);
    button.setAttribute("aria-expanded",String(!collapsed));
    button.setAttribute("aria-label",collapsed?"Expand navigation sidebar":"Collapse navigation sidebar");
  }
};
if($("sidebarOverlay"))$("sidebarOverlay").onclick=closeWorkspaceMenu;
if($("logout"))$("logout").onclick=()=>signOut(auth);

window.studyMeldOpenAuthModal=openAuthModal;
window.studyMeldRequestAuth=mode=>openAuthModal(mode||"signup");
window.studyMeldIsAuthenticated=()=>isAuthenticated();
onAuthStateChanged(auth,async u=>{
  user=u;window.studymeldAuthUser=u;
  try{localStorage.removeItem("sm-ai-course-enrollments");localStorage.removeItem("sm-ai-active-batch");}catch{}
  if(!u){clearRoleRetry();window.studymeldRoleFallback=false;window.studymeldUserProfile=null;if($("landingLogin")){$("landingLogin").textContent="Sign in";$("landingLogin").classList.remove("is-signed-in");}openPublicHome();return}
  try{
    const roleInfo=await call("ensureStudentRole",{}, {signal:AbortSignal.timeout(12000)});
    role=roleInfo?.role||"student";
    // The first configured bootstrap email is promoted automatically; all other students remain students.
    if(role==="student"&&!u.isAnonymous){
      try{const promoted=await call("bootstrapFirstAdmin");role=promoted?.role||"superadmin"}catch{}
    }
    // Refresh the authoritative role once after bootstrap; never infer access from the visible label.
    const roleSnap=await getDoc(doc(db,"roles",u.uid));
    if(roleSnap.exists()&&["student","teacher","admin","superadmin","headteacher"].includes(String(roleSnap.data().role||"").toLowerCase()))role=String(roleSnap.data().role).toLowerCase();
    if(!["student","teacher","admin","superadmin","headteacher"].includes(role))role="student";
    if(role==="student"&&isStudyMeldOwner(u))role="superadmin";
    window.studymeldUserRole=role;
    let profileSnap=await getDoc(doc(db,"roles",u.uid));
    let profile=profileSnap.exists()?profileSnap.data():{};
    window.studymeldUserProfile=profile;window.studymeldRoleFallback=false;
    if(u.isAnonymous&&!profile.className){
      await call("saveStudentProfile",{displayName:"Guest Learner",className:sessionStorage.getItem("ef_guest_class")||"Class 10",board:sessionStorage.getItem("ef_guest_board")||"Other State Board",medium:sessionStorage.getItem("ef_guest_medium")||"Hindi"});
      profileSnap=await getDoc(doc(db,"roles",u.uid));profile=profileSnap.exists()?profileSnap.data():{};
    }
    const displayName=profile.displayName||u.displayName||u.email||"Guest Learner";
    if($("landingLogin")){$("landingLogin").textContent="Hi, "+displayName+" • Settings";$("landingLogin").classList.add("is-signed-in");$("landingLogin").setAttribute("aria-label","Open settings for "+displayName);}
    $("identity").textContent=displayName;
    $("avatarInitial").textContent=(displayName.trim().charAt(0)||"U").toLocaleUpperCase("hi-IN");
    $("profileName").textContent=displayName;
    $("profileEmail").textContent=u.email||"";
    if($("profileClass"))$("profileClass").textContent=[profile.className,profile.board,profile.medium].filter(Boolean).join(" • ");
    $("profileRole").textContent=role==="superadmin"||role==="headteacher"?"Head Teacher":role==="admin"?"Admin":role==="teacher"?"Teacher":"Student";
    $("roleBadge").textContent=u.isAnonymous?"GUEST MODE":"✓ "+$("profileRole").textContent.toUpperCase();
    $("profileMenu").hidden=true;
    if(!u.isAnonymous){try{await window.studyMeldBatchStore?.refresh?.();const remoteEnrollments=await window.studyMeldBatchApi.myEnrollments();const catalog=window.studyMeldBatchCatalog?.list?.()||[];const hydrated=remoteEnrollments.map(e=>({...catalog.find(b=>b.key===e.batchId),...e,key:e.batchId,batchName:e.batchTitle||catalog.find(b=>b.key===e.batchId)?.batchName}));localStorage.setItem("sm-ai-course-enrollments",JSON.stringify(hydrated));const pendingEnroll=sessionStorage.getItem("sm-pending-enroll");if(pendingEnroll){sessionStorage.setItem("sm-enroll-pending-details",pendingEnroll);sessionStorage.removeItem("sm-pending-enroll");}}catch(error){console.warn("Enrollment sync unavailable:",error.message);}}
    openApp();
    const requestedTab=new URLSearchParams(location.search).get("studymeldTab");
    const sharedChallenge=new URLSearchParams(location.search).get("challenge");
    if(sharedChallenge){try{const challenge=JSON.parse(sharedChallenge);sessionStorage.setItem("sm_ai_prefill","Create a 10-question practice quiz on "+challenge.topic+" for "+(challenge.courseTitle||"my course")+". Context: "+(challenge.className||"")+", "+(challenge.board||"")+", "+(challenge.skill||"")+" "+(challenge.level||"")+". Ask one question at a time, record my answers and give a final score. This is a topic-based challenge link; shared score comparison is not connected yet.");tab="aichat";}catch{console.warn("Invalid StudyMeld challenge link.");}}

    tab=["home","batches","aichat","lab","quiz","notes","pyq","progress","leaderboard","planner","cards","doubts","jack","admin","batchclassroom","settings","workspace","createquiz","certificateapprovals","manageadmins"].includes(requestedTab)?requestedTab:"home";
    if(role==="student"&&!u.isAnonymous&&(!profile.displayName||!profile.className||!profile.board||!profile.medium)){showStudentProfileSetup(u,profile);return;}
    if(u.isAnonymous){const target=sessionStorage.getItem("ef_guest_target");sessionStorage.removeItem("ef_guest_target");sessionStorage.removeItem("ef_guest_class");sessionStorage.removeItem("ef_guest_board");sessionStorage.removeItem("ef_guest_medium");if(["batches","aichat","lab"].includes(target))tab=target;}
    render();
    const pendingDetails=sessionStorage.getItem("sm-enroll-pending-details");if(pendingDetails)setTimeout(()=>window.studyMeldCollectEnrollmentDetails?.(pendingDetails),0);
  }catch(e){
    console.warn("StudyMeld AI role verification is temporarily unavailable; opening the learner workspace:",e);
    role=isStudyMeldOwner(u)?"superadmin":"student";
    const displayName=u.displayName||u.email||"Learner";
    window.studymeldUserRole=role;
    window.studymeldRoleFallback=true;
    window.studymeldUserProfile={displayName,role:"student",className:"Class 10",medium:localStorage.getItem("sm-ai-language")||"Hindi"};
    if($("landingLogin")){$("landingLogin").textContent="Hi, "+displayName+" • Settings";$("landingLogin").classList.add("is-signed-in");}
    $("identity").textContent=displayName;
    $("avatarInitial").textContent=(displayName.trim().charAt(0)||"U").toLocaleUpperCase("hi-IN");
    $("profileName").textContent=displayName;$("profileEmail").textContent=u.email||"";
    $("profileClass").textContent="Learner workspace · role verification pending";
    $("profileRole").textContent=role==="superadmin"?"Head Teacher":"Student";$("roleBadge").textContent="✓ "+$("profileRole").textContent.toUpperCase();
    $("profileMenu").hidden=true;
    openApp();tab="home";render();
    workspaceToast("Waking up StudyMeld AI server...");
    scheduleRoleRetry(u);
  }
});

async function showStudentProfileSetup(current,profile={}){
  panel("Complete Your Student Profile",'<div class="profile-setup-card"><span class="eyebrow">StudyMeld AI • STUDENT PROFILE</span><h2>Set up your learning profile</h2><p>Choose your class, board and study language so lessons match your school level.</p><label for="studentFullName">Full Name</label><input id="studentFullName" maxlength="80" value="'+esc(profile.displayName||current.displayName||"")+'" placeholder="Your full name"><label for="studentClassName">Class</label><select id="studentClassName">'+[6,7,8,9,10,11,12].map(n=>'<option value="Class '+n+'" '+(String(profile.className||"").toLowerCase().includes(String(n))?"selected":"") +'>Class '+n+'</option>').join("")+'</select><label for="studentBoard">Board</label><select id="studentBoard">'+["CBSE","Bihar Board","UP Board","Maharashtra Board","Other State Board"].map(x=>'<option '+((profile.board||"Bihar Board")===x?"selected":"")+'>'+x+'</option>').join("")+'</select><label for="studentMedium">Learning Medium</label><select id="studentMedium">'+["Hindi","English","Hinglish"].map(x=>'<option '+((profile.medium||"Hindi")===x?"selected":"")+'>'+x+'</option>').join("")+'</select><button id="saveStudentProfile" class="success-action">Save Profile</button><p id="profileSetupStatus" class="hint" role="status"></p></div>');
  $("saveStudentProfile").onclick=async()=>{
    const button=$("saveStudentProfile"),displayName=$("studentFullName").value.trim(),className=$("studentClassName").value.trim();
    const board=String($("studentBoard")?.value||"").trim();
    const medium=String($("studentMedium")?.value||"").trim();
    if(displayName.length<2||!className){$("profileSetupStatus").textContent="Full Name और कक्षा दोनों भरें।";return}
    button.disabled=true;$("profileSetupStatus").textContent="Saving profile…";
    try{
      const saved=await call("saveStudentProfile",{displayName,className,board,medium});
      await updateProfile(current,{displayName:saved.displayName});
      $("identity").textContent=saved.displayName;$("avatarInitial").textContent=saved.displayName.charAt(0).toLocaleUpperCase("hi-IN");$("profileName").textContent=saved.displayName;
      if($("profileClass"))$("profileClass").textContent=[saved.className,board,medium].filter(Boolean).join(" • ");
      render();
      const pendingDetails=sessionStorage.getItem("sm-enroll-pending-details");if(pendingDetails)setTimeout(()=>window.studyMeldCollectEnrollmentDetails?.(pendingDetails),0);
    }catch(e){$("profileSetupStatus").textContent=e.message;button.disabled=false}
  };
}
async function appearanceSettingsPage(){
 const current=auth.currentUser,stored=(()=>{try{return JSON.parse(localStorage.getItem("sm-appearance-v109")||"{}")}catch{return {}}})();
 const defaults={mode:"system",contrast:"system",preset:"blue",accent:"blue",background:"#F4F8FD",foreground:"#1E293B",advanced:false};
 let settings={...defaults,...stored};
 if(current&&!current.isAnonymous){try{const remote=await call("getAppearanceSettings");if(remote?.appearance){settings={...settings,...remote.appearance};localStorage.setItem("sm-appearance-v109",JSON.stringify(settings));}}catch(error){console.warn("Appearance profile sync unavailable:",error.message);}}
 const presets={blue:{bg:"#F4F8FD",card:"#FFFFFF",text:"#1E293B",muted:"#64748B",line:"#DBEAFE",accent:"#2563EB"},emerald:{bg:"#F0FDF8",card:"#FFFFFF",text:"#15352B",muted:"#527568",line:"#CDEFE0",accent:"#2563EB"},slate:{bg:"#F1F5F9",card:"#FFFFFF",text:"#1E293B",muted:"#64748B",line:"#CBD5E1",accent:"#475569"},sand:{bg:"#FAF7F0",card:"#FFFEFA",text:"#3F3425",muted:"#796B58",line:"#E8DDC9",accent:"#B7791F"},midnight:{bg:"#0B1220",card:"#111C2E",text:"#E5EDF9",muted:"#9AAAC0",line:"#26364D",accent:"#60A5FA"}};
 const accents={blue:"#2563EB",emerald:"#2563EB",indigo:"#4F46E5",amber:"#D97706",rose:"#E11D48"};
 const apply=()=>{const p=presets[settings.preset]||presets.blue,root=document.documentElement,mode=settings.mode==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):settings.mode;const dark=mode==="dark"||settings.preset==="midnight";root.style.setProperty("--sm108-bg",settings.advanced?settings.background:(dark?"#0B1220":p.bg));root.style.setProperty("--sm108-card",dark?"#111C2E":p.card);root.style.setProperty("--sm108-text",settings.advanced?settings.foreground:(dark?"#E5EDF9":p.text));root.style.setProperty("--sm108-muted",p.muted);root.style.setProperty("--sm108-line",p.line);root.style.setProperty("--sm108-blue",accents[settings.accent]||p.accent);root.style.setProperty("--sm108-hover",accents[settings.accent]||p.accent);root.dataset.smColorMode=dark?"dark":"light";root.dataset.smContrast=settings.contrast;if(dark){root.style.colorScheme="dark";root.style.setProperty("--sm108-bg",settings.advanced?settings.background:"#0B1220");root.style.setProperty("--sm108-card","#111C2E");root.style.setProperty("--sm108-text",settings.advanced?settings.foreground:"#E5EDF9");}else root.style.colorScheme="light";root.classList.toggle("sm-high-contrast",settings.contrast==="on"||(settings.contrast==="system"&&matchMedia("(prefers-contrast: more)").matches));};
 const save=async()=>{apply();localStorage.setItem("sm-appearance-v109",JSON.stringify(settings));const status=document.getElementById("smAppearanceStatus");if(status)status.textContent="Appearance saved on this device.";if(current&&!current.isAnonymous){try{await call("saveAppearanceSettings",{appearance:settings});if(status)status.textContent="Appearance saved to your account and this device.";}catch(error){if(status)status.textContent="Saved on this device. Account sync unavailable: "+error.message;}}};
 const card=(value,label,desc)=>'<button type="button" class="sm109-mode-card '+(settings.mode===value?"active":"")+'" data-mode="'+value+'" aria-pressed="'+(settings.mode===value)+'"><strong>'+label+'</strong><small>'+desc+'</small></button>';
 panel("Appearance",'<section class="sm109-appearance"><header><span class="sm109-eyebrow">PERSONALIZE YOUR WORKSPACE</span><h2>Appearance</h2><p>Choose how Study Meld looks across your learning workspace.</p></header><section class="sm109-setting-group"><h3>Color Mode</h3><div class="sm109-mode-grid">'+card("system","System","Match your device")+card("light","Light","Bright and clear")+card("dark","Dark","Low-light workspace")+'</div></section><section class="sm109-setting-group"><label for="sm109Contrast">High Contrast Mode</label><select id="sm109Contrast"><option value="system">System</option><option value="off">Off</option><option value="on">On</option></select></section><section class="sm109-setting-group"><label for="sm109Preset">Theme Preset</label><div class="sm109-inline"><select id="sm109Preset"><option value="blue">Study Meld Blue (Default)</option><option value="emerald">Emerald Mint</option><option value="slate">Soft Slate</option><option value="sand">Warm Sand</option><option value="midnight">Midnight Dark</option></select><button type="button" id="sm109Reset">Reset to Default</button></div></section><section class="sm109-setting-group"><label for="sm109Accent">Accent Color</label><select id="sm109Accent"><option value="blue">Royal Blue (Default)</option><option value="emerald">Emerald</option><option value="indigo">Indigo</option><option value="amber">Amber</option><option value="rose">Rose</option></select></section><details class="sm109-advanced" '+(settings.advanced?"open":"")+'><summary>Advanced color customization</summary><div class="sm109-color-grid"><label>Background<input id="sm109Background" type="color" value="'+esc(settings.background)+'"></label><label>Foreground / Text<input id="sm109Foreground" type="color" value="'+esc(settings.foreground)+'"></label></div><p>Custom colors override the selected preset background and text colors.</p></details><p id="smAppearanceStatus" role="status" aria-live="polite"></p><button type="button" class="sm109-save" id="sm109Save">Save Appearance</button></section>');
 const preset=document.getElementById("sm109Preset"),accent=document.getElementById("sm109Accent"),contrast=document.getElementById("sm109Contrast"),bg=document.getElementById("sm109Background"),fg=document.getElementById("sm109Foreground");
 preset.value=settings.preset;accent.value=settings.accent;contrast.value=settings.contrast;
 document.querySelectorAll("[data-mode]").forEach(button=>button.addEventListener("click",()=>{settings.mode=button.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>{x.classList.toggle("active",x===button);x.setAttribute("aria-pressed",String(x===button));});save();}));
 preset.addEventListener("change",()=>{settings.preset=preset.value;save();});accent.addEventListener("change",()=>{settings.accent=accent.value;save();});contrast.addEventListener("change",()=>{settings.contrast=contrast.value;save();});
 bg.addEventListener("input",()=>{settings.background=bg.value;apply();localStorage.setItem("sm-appearance-v109",JSON.stringify(settings));});fg.addEventListener("input",()=>{settings.foreground=fg.value;apply();localStorage.setItem("sm-appearance-v109",JSON.stringify(settings));});
 document.querySelector(".sm109-advanced")?.addEventListener("toggle",e=>{settings.advanced=e.target.open;apply();localStorage.setItem("sm-appearance-v109",JSON.stringify(settings));});
 document.getElementById("sm109Reset").addEventListener("click",()=>{settings={...defaults};preset.value="blue";accent.value="blue";contrast.value="system";bg.value=defaults.background;fg.value=defaults.foreground;document.querySelectorAll("[data-mode]").forEach(x=>{x.classList.toggle("active",x.dataset.mode==="system");x.setAttribute("aria-pressed",String(x.dataset.mode==="system"));});const details=document.querySelector(".sm109-advanced");if(details)details.open=false;apply();save();});
 document.getElementById("sm109Save").addEventListener("click",save);apply();
}
async function managerSettingsPage(){
 const current=auth.currentUser,profile=window.studymeldUserProfile||{};
 panel("System Settings",'<section class="sm-v76-admin-panel"><span class="sm-classroom-kicker">ADMIN PROFILE</span><h2>Admin Profile &amp; System Settings</h2><p><b>Name:</b> '+esc(profile.displayName||current?.displayName||"Management account")+'</p><p><b>Email:</b> '+esc(current?.email||"Signed in")+'</p><p><b>Role:</b> '+esc(String(role||profile.role||"manager").toUpperCase())+'</p><button type="button" id="smManagerSignOut">Sign Out</button></section>');
 $("smManagerSignOut")?.addEventListener("click",()=>signOut(auth));
}
const studentTabs=[["home","Dashboard"],["progress","My Progress"],["aichat","Chat"],["jack","Jack • Spoken English"],["adaptive","Adaptive Tutor"],["notesmaker","AI Notes & PDF"],["studyvault","Study Vault"],["textbook","Textbook QR Scanner"],["studyplan","Personal Study Plan"],["notices","Notices"],["quiz","Online Tests"],["notes","Study Notes"],["pyq","Previous Year Papers"],["leaderboard","Leaderboard"],["results","My Results"],["doubts","Ask a Question"],["tasks","Daily Goals"],["planner","Study Planner"],["cards","Flashcards"]];
window.studyMeldCollectEnrollmentDetails=async function(batchId){
 const current=auth.currentUser,batch=(window.studyMeldBatchCatalog?.list?.()||[]).find(x=>x.key===String(batchId));
 if(!current||current.isAnonymous){sessionStorage.setItem("sm-pending-enroll",String(batchId));window.studyMeldRequestAuth?.("signup");return;}
 if(!batch)return;
 document.getElementById("smEnrollmentDetailsModal")?.remove();
 const modal=document.createElement("div");modal.id="smEnrollmentDetailsModal";modal.className="sm-v100-enroll-backdrop";
 modal.innerHTML='<form class="sm-v100-enroll-dialog" id="smEnrollmentDetailsForm"><button type="button" class="sm-v100-enroll-close" aria-label="Close">×</button><span class="sm-classroom-kicker">BATCH ENROLLMENT</span><h2>Complete Student Details</h2><p>'+esc(batch.batchName||batch.title||"Selected Batch")+'</p><label for="smEnrollStudentName">Student Name</label><input id="smEnrollStudentName" name="studentName" maxlength="100" required value="'+esc(window.studymeldUserProfile?.displayName||current.displayName||"")+'"><label for="smEnrollFatherName">Father&#39;s Name</label><input id="smEnrollFatherName" name="fatherName" maxlength="100" required value="'+esc(window.studymeldUserProfile?.fatherName||"")+'"><label for="smEnrollParentMobile">Parent&#39;s 10-digit Mobile Number</label><input id="smEnrollParentMobile" name="parentMobile" type="tel" inputmode="numeric" autocomplete="tel" maxlength="10" pattern="[0-9]{10}" required value="'+esc(window.studymeldUserProfile?.parentMobile||"")+'"><label for="smEnrollCity">City / District</label><input id="smEnrollCity" name="city" maxlength="100" required value="'+esc(window.studymeldUserProfile?.city||window.studymeldUserProfile?.district||"")+'"><p id="smEnrollStatus" role="status"></p><button type="submit" class="sm-classroom-primary" id="smEnrollSubmit">Confirm Enrollment</button></form>';
 document.body.append(modal);
 const close=()=>modal.remove();modal.querySelector(".sm-v100-enroll-close").onclick=close;modal.addEventListener("click",e=>{if(e.target===modal)close();});
 modal.querySelector("form").onsubmit=async event=>{
  event.preventDefault();const form=event.currentTarget,status=modal.querySelector("#smEnrollStatus"),button=modal.querySelector("#smEnrollSubmit");
  const data={batchId:String(batchId),studentName:form.studentName.value.trim(),fatherName:form.fatherName.value.trim(),parentMobile:form.parentMobile.value.replace(/\D/g,""),city:form.city.value.trim()};
  if(data.studentName.length<2||data.fatherName.length<2||!/^\d{10}$/.test(data.parentMobile)||data.city.length<2){status.textContent="सभी विवरण सही भरें। Parent mobile ठीक 10 digits होना चाहिए।";return;}
  button.disabled=true;status.textContent="Enrollment सुरक्षित रूप से save हो रहा है…";
  try{
   const result=await window.studyMeldBatchApi.enroll(data),saved=result.enrollment||{},all=window.studyMeldBatchContext?.list?.()||[];
   const enrolled={...batch,...saved,key:String(batchId),batchName:batch.batchName||batch.title};
   const next=all.filter(x=>x.key!==String(batchId));next.push(enrolled);
   localStorage.setItem("sm-ai-course-enrollments",JSON.stringify(next));localStorage.setItem("sm-ai-active-batch",String(batchId));
   window.dispatchEvent(new CustomEvent("studymeld:batchchange",{detail:{batch:enrolled}}));sessionStorage.removeItem("sm-enroll-pending-details");close();tab="batchclassroom";render();
  }catch(error){status.textContent=error.message;button.disabled=false;}
 };
};
function closeWorkspaceMenu(){
  $("app").classList.remove("menu-open");
  $("menuToggle").setAttribute("aria-expanded","false");
}

async function learningLabPage(){
 const view=$("view");
 view.innerHTML='<section class="sm3d-lab sm3d-lab-v100"><header><span class="sm-classroom-kicker">INTERACTIVE SCIENCE &amp; MATHEMATICS</span><h1>3D Learning Lab</h1><p>Choose your class, explore a model, rotate it and ask the AI Teacher to explain the concept.</p></header><div class="sm3d-lab-grid"><div class="sm3d-stage sm3d-three-stage" id="sm3dStage"><div class="sm3d-loading" id="sm3dLoading">Loading interactive 3D model…</div></div><section class="sm3d-info"><label for="sm3dClass">Select Class</label><select id="sm3dClass"><option>Class 6</option><option>Class 7</option><option>Class 8</option><option>Class 9</option><option>Class 10</option><option>Class 11</option><option>Class 12</option></select><label for="sm3dModel">Science &amp; Maths Model</label><select id="sm3dModel"></select><h2 id="sm3dTitle">Interactive model</h2><p id="sm3dDescription">A simplified learning model. Dimensions and motion may not represent physical scale.</p><div class="sm3d-control-row"><button type="button" id="sm3dRotate" class="sm-classroom-primary">Pause auto-rotate</button><button type="button" id="sm3dReset" class="sm-classroom-secondary">Reset view</button></div><label for="sm3dZoom">Model scale</label><input id="sm3dZoom" type="range" min="0.65" max="1.65" step="0.05" value="1"><button type="button" id="sm3dExplain" class="sm-classroom-secondary">AI Concept Explainer</button><p class="sm3d-note">Drag to rotate · Scroll or use the scale slider to zoom · Use Reset view to restore the model.</p></section></div></section>';
 const stage=$("sm3dStage"),classSelect=$("sm3dClass"),modelSelect=$("sm3dModel"),title=$("sm3dTitle"),description=$("sm3dDescription"),rotate=$("sm3dRotate"),reset=$("sm3dReset"),zoom=$("sm3dZoom"),loading=$("sm3dLoading");
 const catalogue=[
  {id:"solar",name:"Solar System & Planetary Orbits",classes:[6,7,8],description:"The Sun and planetary paths are simplified; orbital distances and planet sizes are not to scale."},
  {id:"geometry",name:"3D Geometry: Cube, Sphere, Cone & Cylinder",classes:[6,7,8],description:"Compare common solids and connect their 3D shapes to surface area and volume."},
  {id:"matter",name:"States of Matter & Molecular Motion",classes:[6,7,8],description:"Particle arrangements illustrate solid, liquid and gas states; particle sizes are illustrative."},
  {id:"cell",name:"Human Cell & Plant Cell",classes:[6,7,8],description:"Explore a simplified cell membrane, nucleus and organelles."},
  {id:"atom",name:"Bohr's Atomic Structure",classes:[9,10],description:"A simplified atomic model showing a nucleus and electron shells; it is not a scale model."},
  {id:"optics",name:"Reflection & Refraction of Light",classes:[9,10],description:"A simplified optical setup for discussing lenses, mirrors and ray paths."},
  {id:"carbon",name:"Carbon, Covalent Bonds & Diamond Lattice",classes:[9,10],description:"Connected atoms represent covalent bonding and a simplified carbon lattice."},
  {id:"magnetic",name:"Magnetic Field Lines & Solenoid",classes:[9,10],description:"Field loops and a coil are illustrative representations of magnetic fields."},
  {id:"dna",name:"DNA Double Helix",classes:[11,12],description:"Two strands and connecting base-pair rungs form a simplified DNA double helix."},
  {id:"vsepr",name:"Molecular Geometry (VSEPR)",classes:[11,12],description:"A central atom and surrounding atoms illustrate common molecular arrangements."},
  {id:"projectile",name:"Projectile Motion",classes:[11,12],description:"A curved trajectory illustrates horizontal and vertical components of motion."},
  {id:"waves",name:"Wave Interference",classes:[11,12],description:"Wave curves help compare constructive and destructive interference."},
  {id:"induction",name:"Electromagnetic Induction",classes:[11,12],description:"A magnet and coil illustrate the idea of changing magnetic flux."},
  {id:"vectors",name:"3D Vectors & Components",classes:[11,12],description:"Three-dimensional arrows illustrate vector direction and components."},
  {id:"neural",name:"Neural Network",classes:[11,12],description:"Connected nodes illustrate layers in a simplified neural network."},
  {id:"logic",name:"Logic Gates & Digital Circuits",classes:[11,12],description:"A simplified circuit layout introduces AND, OR and NOT logic."}
 ];
 const classNumber=()=>Number(String(classSelect.value).replace(/\D/g,""))||6;
 const fillModels=()=>{const allowed=catalogue.filter(x=>x.classes.includes(classNumber()));modelSelect.innerHTML=allowed.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join("");return allowed[0];};
 let THREE=null,renderer=null,scene=null,camera=null,root=null,raf=0,drag=false,lastX=0,lastY=0,auto=true,scale=1,disposed=false;
 const materials={};
 const mat=(color,roughness=.55)=>{const key=color+":"+roughness;return materials[key]||(materials[key]=new THREE.MeshStandardMaterial({color,roughness,metalness:.12}));};
 const sphere=(group,x,y,z,r,color)=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(r,24,18),mat(color));mesh.position.set(x,y,z);group.add(mesh);return mesh;};
 const tube=(group,points,color,r=.025)=>{const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2])));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(32,points.length*5),r,8,false),mat(color));group.add(mesh);return mesh;};
 const ring=(group,r,color,rotation=[0,0,0],tubeRadius=.025)=>{const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,tubeRadius,10,80),mat(color));mesh.rotation.set(...rotation);group.add(mesh);return mesh;};
 const rod=(group,a,b,color,r=.025)=>{const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,dir.length(),12),mat(color));mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());group.add(mesh);return mesh;};
 function buildModel(id){
  if(root){scene.remove(root);root.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
  root=new THREE.Group();scene.add(root);
  if(id==="solar"){
   sphere(root,0,0,0,.52,0xf59e0b);
   [0.9,1.35,1.85,2.35,2.9,3.4].forEach((r,i)=>{ring(root,r,0x64748b,[Math.PI/2,0,0],.009);const a=i*.9;sphere(root,Math.cos(a)*r,0,Math.sin(a)*r,.09+i*.012,[0x38bdf8,0xd97706,0x16a34a,0xb45309,0xfacc15,0x60a5fa][i]);});
  }else if(id==="geometry"){
   const cube=new THREE.Mesh(new THREE.BoxGeometry(.9,.9,.9),mat(0x0d9488));cube.position.set(-1.25,0,0);root.add(cube);
   sphere(root,0,0,0,.53,0x0ea5e9);
   const cone=new THREE.Mesh(new THREE.ConeGeometry(.48,1,32),mat(0x8b5cf6));cone.position.x=1.2;root.add(cone);
   const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,1,32),mat(0xf59e0b));cylinder.position.set(2.35,0,0);root.add(cylinder);
  }else if(id==="matter"){
   [-1.7,0,1.7].forEach((offset,state)=>{for(let x=0;x<3;x++)for(let y=0;y<3;y++)for(let z=0;z<2;z++){const jitter=state===2?(Math.random()-.5)*.55:state===1?(Math.random()-.5)*.18:0;sphere(root,offset+(x-1)*.32+jitter,(y-1)*.32+jitter,(z-.5)*.32+jitter,.09,[0x0d9488,0x0ea5e9,0xf59e0b][state]);}});
  }else if(id==="cell"){
   const outer=new THREE.Mesh(new THREE.SphereGeometry(1.55,32,24),new THREE.MeshStandardMaterial({color:0x86efac,transparent:true,opacity:.22,roughness:.3}));root.add(outer);ring(root,1.55,0x059669,[0,0,0],.035);sphere(root,0,0,0,.48,0x7c3aed);[[.7,.5,.2],[-.8,.2,.4],[.4,-.8,-.4],[-.5,-.6,-.5],[.9,-.4,-.2]].forEach(p=>sphere(root,...p,.15,0xf59e0b));
  }else if(id==="atom"){
   sphere(root,0,0,0,.42,0xf97316);[.85,1.3,1.75].forEach((r,i)=>{ring(root,r,0x0ea5e9,[i*.75,Math.PI/2-i*.35,0],.018);sphere(root,r,0,0,.11,0x2563eb);});
  }else if(id==="optics"){
   const lens=new THREE.Mesh(new THREE.SphereGeometry(.8,32,24),new THREE.MeshStandardMaterial({color:0x38bdf8,transparent:true,opacity:.38}));lens.scale.set(.3,1.15,1.15);root.add(lens);[-2,-1.5,-1,-.5,.5,1,1.5,2].forEach(y=>tube(root,[[-2.7,y,0],[-.3,y,0],[2.7,y*-.45,0]],0xf59e0b,.018));rod(root,[-.3,-1.5,0],[-.3,1.5,0],0x0f766e,.035);
  }else if(id==="carbon"){
   const pts=[[0,1,0],[1,0,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]];pts.forEach((p,i)=>sphere(root,...p,.18,0x374151));pts.forEach(p=>rod(root,[0,0,0],p,0x0d9488,.035));sphere(root,0,0,0,.18,0xf59e0b);
  }else if(id==="magnetic"||id==="induction"){
   const coil=id==="induction";for(let i=0;i<8;i++)ring(root,coil?.72:.8,coil?0x0ea5e9:0x7c3aed,[0,Math.PI/2,0],[.035][0]);if(coil){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,2,24),mat(0xef4444));bar.rotation.z=Math.PI/2;root.add(bar);}else{const bar=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,1.8,24),mat(0x64748b));bar.rotation.z=Math.PI/2;root.add(bar);}
  }else if(id==="dna"){
   const a=[],b=[];for(let i=0;i<60;i++){const t=i/59*Math.PI*5,y=(i/59-.5)*3.8,p1=[Math.cos(t)*.7,y,Math.sin(t)*.7],p2=[Math.cos(t+Math.PI)*.7,y,Math.sin(t+Math.PI)*.7];a.push(p1);b.push(p2);if(i%4===0)rod(root,p1,p2,0xf59e0b,.018);sphere(root,...p1,.07,0x0d9488);sphere(root,...p2,.07,0x2563eb);}tube(root,a,0x0d9488,.035);tube(root,b,0x2563eb,.035);
  }else if(id==="vsepr"){
   sphere(root,0,0,0,.23,0xf59e0b);[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1]].forEach(p=>{const q=p.map(v=>v*1.25);rod(root,[0,0,0],q,0x64748b,.025);sphere(root,...q,.2,0x0ea5e9);});
  }else if(id==="projectile"||id==="waves"){
   const pts=[];for(let i=0;i<=70;i++){const x=(i/70-.5)*4.5,y=id==="waves"?Math.sin(i/70*Math.PI*5)*.55:1.3-(i/70)*2.6-((i/70-.5)**2)*-0.0;pts.push([x,y,0]);}tube(root,pts,id==="waves"?0x0ea5e9:0x059669,.04);sphere(root,-2.25,1.3,0,.13,0xf59e0b);
   if(id==="waves"){const pts2=pts.map(p=>[p[0],-p[1],0]);tube(root,pts2,0x8b5cf6,.035);}
  }else if(id==="vectors"){
   const origin=new THREE.Vector3(0,0,0);[[2,0,0],[0,2,0],[0,0,2],[1.4,1.4,1.4]].forEach((p,i)=>root.add(new THREE.ArrowHelper(new THREE.Vector3(...p).normalize(),origin,new THREE.Vector3(...p).length(),[0x059669,0x0ea5e9,0x8b5cf6,0xf59e0b][i],.22,.12)));
  }else if(id==="neural"||id==="logic"){
   const layers=id==="logic"?[2,2,1]:[3,4,3,2],nodes=[];let x=-1.8;
   layers.forEach((count,li)=>{const layer=[];for(let i=0;i<count;i++){const p=[x,(i-(count-1)/2)*.7,0];layer.push(p);sphere(root,...p,.16,[0x059669,0x0ea5e9,0x8b5cf6,0xf59e0b][li%4]);}nodes.push(layer);x+=layers.length===1?0:3.6/(layers.length-1);});
   for(let li=0;li<nodes.length-1;li++)nodes[li].forEach(p=>nodes[li+1].forEach(q=>rod(root,p,q,0x94a3b8,.012)));
  }
  root.scale.setScalar(scale);
 }
 try{
  THREE=await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
  if(disposed||!stage.isConnected)return;
  scene=new THREE.Scene();scene.background=new THREE.Color(0xf4fbf7);
  camera=new THREE.PerspectiveCamera(45,stage.clientWidth/Math.max(1,stage.clientHeight),.1,100);camera.position.set(4.4,3.2,6.2);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(stage.clientWidth,stage.clientHeight);stage.innerHTML="";stage.append(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff,0x94a3b8,2));const light=new THREE.DirectionalLight(0xffffff,2.1);light.position.set(4,6,5);scene.add(light);
  const floor=new THREE.GridHelper(8,16,0xd1fae5,0xe2e8f0);floor.position.y=-1.65;scene.add(floor);
  const first=fillModels();modelSelect.value=first.id;title.textContent=first.name;description.textContent=first.description;buildModel(first.id);
  const resize=()=>{if(!renderer||!camera)return;const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};const observer=new ResizeObserver(resize);observer.observe(stage);
  const down=e=>{drag=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture?.(e.pointerId);};const move=e=>{if(!drag||!root)return;root.rotation.y+=(e.clientX-lastX)*.008;root.rotation.x+=(e.clientY-lastY)*.008;lastX=e.clientX;lastY=e.clientY;};const up=()=>{drag=false;};const wheel=e=>{e.preventDefault();scale=Math.max(.65,Math.min(1.65,scale+(e.deltaY<0?.06:-.06)));zoom.value=String(scale);if(root)root.scale.setScalar(scale);};
  renderer.domElement.addEventListener("pointerdown",down);renderer.domElement.addEventListener("pointermove",move);renderer.domElement.addEventListener("pointerup",up);renderer.domElement.addEventListener("pointercancel",up);renderer.domElement.addEventListener("wheel",wheel,{passive:false});
  const animate=()=>{if(disposed||!stage.isConnected)return;raf=requestAnimationFrame(animate);if(auto&&root)root.rotation.y+=.003;renderer.render(scene,camera);};animate();
  window.studyMeldLabDispose=()=>{disposed=true;cancelAnimationFrame(raf);observer.disconnect();renderer?.dispose();renderer?.domElement?.remove();window.studyMeldLabDispose=null;};
  modelSelect.addEventListener("change",()=>{const m=catalogue.find(x=>x.id===modelSelect.value);if(!m)return;title.textContent=m.name;description.textContent=m.description;scale=1;zoom.value="1";buildModel(m.id);});
  classSelect.addEventListener("change",()=>{const m=fillModels();if(m){title.textContent=m.name;description.textContent=m.description;scale=1;zoom.value="1";buildModel(m.id);}});
  rotate.onclick=()=>{auto=!auto;rotate.textContent=auto?"Pause auto-rotate":"Resume auto-rotate";};
  reset.onclick=()=>{if(root){root.rotation.set(0,0,0);scale=1;root.scale.setScalar(1);}camera.position.set(4.4,3.2,6.2);camera.lookAt(0,0,0);zoom.value="1";};
  zoom.oninput=()=>{scale=Number(zoom.value);if(root)root.scale.setScalar(scale);};
  $("sm3dExplain").onclick=()=>{const m=catalogue.find(x=>x.id===modelSelect.value);sessionStorage.setItem("sm_ai_prefill","Teach me "+m.name+" for "+classSelect.value+". Explain the concept, what this 3D model represents, its limitations, and give me three practice questions in my selected language.");window.studyMeldNavigate?.("aichat");};
 }catch(error){
  loading?.remove();stage.innerHTML='<div class="sm3d-fallback"><b>3D preview is unavailable in this browser.</b><p>Try a current Chrome or Edge browser with WebGL enabled. You can still ask the AI Teacher to explain the selected topic.</p></div>';
  const first=fillModels();if(first){title.textContent=first.name;description.textContent=first.description;}
  classSelect.onchange=()=>{const m=fillModels();if(m){title.textContent=m.name;description.textContent=m.description;}};
  $("sm3dExplain").onclick=()=>{const m=catalogue.find(x=>x.id===modelSelect.value)||first;sessionStorage.setItem("sm_ai_prefill","Explain "+m.name+" for "+classSelect.value+" in simple language.");window.studyMeldNavigate?.("aichat");};
 }
}

async function studentCertificateHubPage(){
 const current=auth.currentUser;if(!current){openLogin();return;}
 let profile=window.studymeldUserProfile||{};
 try{const snap=await getDoc(doc(db,"roles",current.uid));if(snap.exists())profile={...profile,...snap.data()};}catch(e){console.warn("Settings profile read:",e);}
 const arr=v=>Array.isArray(v)?v:(v&&typeof v==="object"?Object.values(v):[]);
 let courses=arr(profile.enrolledCourses).concat(arr(profile.courses),arr(profile.courseProgress)).filter(x=>x&&typeof x==="object");
 if(!current.isAnonymous){try{const remote=await window.studyMeldBatchApi.myEnrollments(),catalog=window.studyMeldBatchCatalog?.list?.()||[];courses=remote.map(e=>({...catalog.find(b=>b.key===e.batchId),...e,key:e.batchId,title:e.batchTitle||catalog.find(b=>b.key===e.batchId)?.batchName||"Enrolled Batch",batchName:e.batchTitle||""}));}catch(error){console.warn("Settings batch enrollment sync unavailable:",error.message);}}
 let certificates=arr(profile.skillCertificates).concat(arr(profile.certificates)).filter(x=>x&&typeof x==="object");
 if(!current.isAnonymous){try{const issued=await window.studyMeldBatchApi.myCertificates();certificates=certificates.concat(issued.map(c=>({...c,courseName:c.batchTitle||"StudyMeld Skill Batch",status:c.status==="issued"?"approved":c.status,certificateId:c.verificationId})));}catch(error){console.warn("Issued certificate sync unavailable:",error.message);}}
 const badges=arr(profile.badges).filter(x=>x&&typeof x==="object"||typeof x==="string");
 const safeUrl=v=>{const s=String(v||"");return /^(https:\/\/|\.\/|\/)/i.test(s)?s:"";};
 const pct=c=>Math.max(0,Math.min(100,Number(c.progress??c.completionPercent??c.percent??(c.completed?100:0))||0));
 const courseHtml=courses.length?courses.map((c,i)=>{const p=pct(c),done=p>=100||c.completed===true;const url=safeUrl(c.resumeUrl||c.url),notes=safeUrl(c.notesUrl||c.revisionNotesUrl);return '<article class="sm69-course-row"><div><b>'+esc(c.title||c.name||("Enrolled course "+(i+1)))+'</b><small>'+esc(c.batchName||c.board||c.category||"Enrolled learning")+'</small><div class="sm69-progress"><i style="width:'+p+'%"></i></div><small>'+p+'% complete · '+(done?"Completed":"In progress")+'</small></div><div><a class="sm69-action" href="'+(url||"./learn.html")+'">Continue Learning</a>'+(notes?'<a class="sm69-action secondary" href="'+notes+'" download>Download Notes</a>':'<button class="sm69-action secondary" type="button" data-sm69-notes="'+esc(c.title||c.name||"Course")+'">Download Notes</button>')+'</div></article>';}).join(""):'<p class="sm69-empty">No enrolled or completed course records were returned for this account yet.</p>';
 const certHtml=certificates.length?certificates.map((c,i)=>{const status=String(c.status||c.approvalStatus||"pending").toLowerCase(),approved=["approved","admin-approved","verified"].includes(status),id=String(c.certificateId||c.verificationId||c.id||"Not assigned");return '<article class="sm69-cert-row"><div><b>'+esc(c.courseName||c.courseTitle||c.title||"Skill Course Certificate")+'</b><small>Certificate ID: '+esc(id)+'</small><small>'+esc(status)+'</small></div>'+(approved?'<button class="sm69-action" type="button" data-sm69-print="'+i+'">Print / Download</button>':'<span class="sm69-pending">Pending admin approval</span>')+'</article>';}).join(""):'<p class="sm69-empty">No certificate records have been returned yet. Eligibility is not the same as certificate approval.</p>';
 const language=String(profile.motherTongue||profile.medium||localStorage.getItem("sm-ai-language")||"Hindi");
 const isAdmin=["admin","superadmin","headteacher"].includes(String(profile.role||window.studymeldUserRole||"").toLowerCase()); const tabMarkup='<div class="sm69-tabs" role="tablist"><button type="button" class="active" data-sm69-tab="certs">My Certificates & Badges</button><button type="button" data-sm69-tab="courses">Enrolled & Completed Courses</button><button type="button" data-sm69-tab="profile">Student & Parent Profile</button>'+(isAdmin?'<button type="button" data-sm69-tab="admin">Admin Course & Batch Launch</button>':"")+'</div><section id="sm69SettingsPanel"></section>';
 panel("Student & Certificate Hub",'<div class="sm69-hub">'+tabMarkup+'<div class="sm69-account-bar"><div><b>Account</b><small>'+esc(current.email||"Signed in")+'</small></div><button type="button" id="sm69Logout"> Logout</button></div></div>');
 const host=$("sm69SettingsPanel");
 const enrolledBatches=window.studyMeldBatchContext?.list?.()||[],activeBatch=window.studyMeldBatchContext?.getActive?.();
 const mountActiveBatchSwitcher=()=>{if(host.querySelector(".sm-active-batch-settings"))return;host.insertAdjacentHTML("afterbegin",'<section class="sm69-card sm-active-batch-settings"><h2>Active Batch Switcher</h2><p>Switch the active classroom context used by AI Tutor Chat and your lessons.</p><label for="smSettingsActiveBatch">Active learning batch</label><select id="smSettingsActiveBatch" '+(enrolledBatches.length?'':'disabled')+'>'+(enrolledBatches.length?enrolledBatches.map(b=>'<option value="'+esc(b.key)+'" '+(activeBatch?.key===b.key?'selected':'')+'>'+esc(b.batchName||b.title||b.name||b.skill||"Enrolled Batch")+'</option>').join(""):'<option>No enrolled batches yet</option>')+'</select><small>'+(enrolledBatches.length?'Your active batch context updates immediately.':'Enroll in a batch from Batches to activate a learning path.')+'</small></section>');host.querySelector("#smSettingsActiveBatch")?.addEventListener("change",event=>window.studyMeldBatchContext?.set(event.target.value));};
 host.insertAdjacentHTML("afterbegin",'<section class="sm69-card sm-guest-account-card" '+(user?.isAnonymous?'':'hidden')+'><h2>Sign In / Create Account</h2><p>Sign in to save your learning progress and enroll in batches.</p><button type="button" id="smGuestSignIn" class="sm-classroom-primary">Sign In / Create Free Account</button></section><section class="sm69-card sm-active-batch-settings"><h2>Active Batch Switcher</h2><p>Switch the batch that controls your learning context in Chat and the classroom.</p><label for="smSettingsActiveBatch">Active learning batch</label><select id="smSettingsActiveBatch" '+(enrolledBatches.length?'':'disabled')+'>'+(enrolledBatches.length?enrolledBatches.map(b=>'<option value="'+esc(b.key)+'" '+(activeBatch?.key===b.key?'selected':'')+'>'+esc(b.batchName||b.title||b.name||b.skill||"Enrolled Batch")+'</option>').join(""):'<option>No enrolled batches yet</option>')+'</select><small>'+(enrolledBatches.length?'Your active batch context updates immediately.':'Enroll in a batch from Batches to activate a learning path.')+'</small></section>');
 $("smSettingsActiveBatch")?.addEventListener("change",event=>window.studyMeldBatchContext?.set(event.target.value));$("smGuestSignIn")?.addEventListener("click",()=>window.studyMeldRequestAuth?.("login"));
 const show=tab=>{
  document.querySelectorAll("[data-sm69-tab]").forEach(b=>b.classList.toggle("active",b.dataset.sm69Tab===tab));
  if(tab==="certs"){
   host.innerHTML='<div class="sm69-card"><h2>Earned badges</h2><div class="sm69-badges">'+(badges.length?badges.map(b=>'<span>· '+esc(typeof b==="string"?b:b.title||b.name||"Earned badge")+'</span>').join(""):'<p class="sm69-empty">No earned badges recorded yet.</p>')+'</div></div><div class="sm69-card"><h2>Skill certificate eligibility tracker</h2><p>Certificate pathway requirements — each item must be completed and reviewed.</p><ol class="sm69-checklist"><li>Lessons 100%</li><li>Practical assessment</li><li>Concept viva</li><li>50-MCQ exam: at least 75% (38/50)</li><li>Admin approval</li></ol><p class="sm69-note">Class 6–12 School Board courses are exam-preparation only and do not issue StudyMeld skill certificates.</p></div><div class="sm69-card"><h2>My certificates</h2>'+certHtml+'</div>';
   host.querySelectorAll("[data-sm69-print]").forEach(b=>b.onclick=()=>{const c=certificates[Number(b.dataset.sm69Print)];const w=window.open("","_blank","width=1100,height=800");if(!w)return;w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>StudyMeld Verified Certificate</title><style>@page{size:A4 landscape;margin:0}body{margin:0;font-family:Georgia,serif;color:#10243a}.sheet{width:297mm;height:210mm;position:relative;display:grid;place-items:center;overflow:hidden}.template{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}.content{position:relative;text-align:center;padding:20mm 28mm;background:rgba(255,255,255,.78);width:100%;box-sizing:border-box}h1{color:#1D4ED8;font-size:30px}h2{font-size:25px}p{line-height:1.6;font-size:16px}</style></head><body><main class="sheet">'+(c.templateUrl?'<img class="template" src="'+esc(c.templateUrl)+'" alt="">':'')+'<div class="content"><h1>STUDYMELD AI</h1><h2>Certificate of Achievement</h2><p>This certifies that</p><h2>'+esc(c.studentName||current.displayName||"Student")+'</h2><p>has successfully completed</p><h2>'+esc(c.courseName||c.courseTitle||c.title||"Skill Course")+'</h2><p>Father’s Name: '+esc(c.fatherName||"—")+'</p><p>Score: '+esc(c.percentage??"—")+'% · Verification ID: '+esc(c.certificateId||c.verificationId||c.id||"")+'</p><p>Officially issued by StudyMeld AI · Developed by Faij Raja</p></div></main><script>window.onload=()=>window.print()<\\/script></body></html>');w.document.close();});
  }else if(tab==="courses"){
   host.innerHTML='<div class="sm69-card"><h2>All enrolled & completed courses</h2><p>Progress is displayed only when supplied by the learner record.</p><div class="sm69-course-list">'+courseHtml+'</div></div>';
   host.querySelectorAll("[data-sm69-notes]").forEach(b=>b.onclick=()=>{sessionStorage.setItem("sm_ai_prefill","Create concise downloadable revision notes for my course: "+b.dataset.sm69Notes+". Use only the lesson content available in my learning workspace.");window.studyMeldNavigate("aichat");});
  }else if(tab==="admin"&&isAdmin){
   const boardNames=["Bihar Board","CBSE","UP Board","Jharkhand Board"];
   const classes=[6,7,8,9,10,11,12];
   const skillNames=["Prompt Engineering","AI Workflow Automation","AI Content & Media","AI Agents & Chatbots","RAG Systems","Python for AI & Data","Fine-Tuning","Machine Learning","Deep Learning","Natural Language Processing","Computer Vision","Data Science & Analytics","AI Ethics & Safety","Voice & Audio AI","Vector Databases","MLOps","AI App Development","Web Development"];
   const items=boardNames.flatMap(board=>classes.map(cls=>({key:board.toLowerCase().replace(/\W+/g,"-")+"-class-"+cls,title:board+" · Class "+cls,kind:"Board Prep"}))).concat(skillNames.map((title,i)=>({key:"skill-"+(i+1),title,kind:"Skill"})));
   const key="sm69-admin-course-launch-drafts";
   const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"{}")}catch{return {}}};
   const write=v=>localStorage.setItem(key,JSON.stringify(v));
   const state=read();
   host.innerHTML='<div class="sm69-card"><h2>Course & Batch Visibility</h2><p class="sm69-admin-warning">Important: these controls are saved as drafts in this browser only. The current backend exposes no secured global course-catalog publish/lock API, so changes here do not yet change visibility for other students or devices.</p><div class="smw-v69-admin-grid">'+items.map(x=>{const v=state[x.key]||{};return '<article class="smw-v69-admin-item"><div><b>'+esc(x.title)+'</b><small>'+esc(x.kind)+' · '+(v.live?"Live / Enrollable":"Coming Soon / Locked")+'</small><label>Price (₹) <input type="number" min="0" max="100000" step="1" data-price="'+esc(x.key)+'" value="'+esc(v.price??0)+'"></label></div><label><input type="checkbox" data-live="'+esc(x.key)+'" '+(v.live?"checked":"")+'> Live</label></article>';}).join("")+'</div><button type="button" id="sm69SaveLaunch">Save launch drafts</button><span id="sm69LaunchStatus" role="status"></span></div><div class="sm69-card"><h2>Batch Plan Generator</h2><p>Create a proposed batch plan with AI; review it before using it.</p><label>Course / batch <select id="sm69PlanCourse">'+items.map(x=>'<option>'+esc(x.title)+'</option>').join("")+'</select></label><button type="button" id="sm69GeneratePlan">Generate AI batch plan</button></div><div class="sm69-card"><h2>All Courses & Student Certificate Overview</h2><div class="smw-table-wrap"><table><thead><tr><th>Course / Batch</th><th>Track</th><th>Launch draft</th><th>Price</th><th>Certificate data</th></tr></thead><tbody>'+items.map(x=>{const v=state[x.key]||{};return '<tr><td>'+esc(x.title)+'</td><td>'+esc(x.kind)+'</td><td>'+(v.live?"Live draft":"Coming soon draft")+'</td><td>₹'+esc(v.price??0)+'</td><td>'+(x.kind==="Board Prep"?"Not applicable · exam prep only":"Requires connected learner certificate records")+'</td></tr>';}).join("")+'</tbody></table></div><p class="sm69-note">Student-wide eligibility cannot be inspected here because the current API does not expose a cross-student certificate overview. This page does not invent approval or exam results.</p></div>';
   $("sm69SaveLaunch").onclick=()=>{const next={};items.forEach(x=>{const p=host.querySelector('[data-price="'+x.key+'"]'),l=host.querySelector('[data-live="'+x.key+'"]');const price=Number(p?.value??0);if(!Number.isFinite(price)||price<0||price>100000){$("sm69LaunchStatus").textContent="Enter a valid non-negative price for each item.";return;}next[x.key]={live:Boolean(l?.checked),price};});write(next);$("sm69LaunchStatus").textContent="Launch and price drafts saved on this device only.";};
   $("sm69GeneratePlan").onclick=()=>{const name=$("sm69PlanCourse").value;sessionStorage.setItem("sm_ai_prefill","Create a complete batch plan for "+name+". Include learner outcomes, prerequisites, a weekly lesson sequence, practical work, concept viva, a fair 50-MCQ assessment, notes after every lesson, and admin review checkpoints. Mark assumptions and do not publish changes.");window.studyMeldNavigate("aichat");};
  }else{
   host.innerHTML='<div class="sm69-card"><h2>Student & Parent Profile</h2><div class="sm69-form"><label>Student Name<input id="sm69Student" maxlength="100"></label><label>Father’s Name<input id="sm69Father" maxlength="100"></label><label>Parent’s Mobile Number<input id="sm69Mobile" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}"></label><label>District / City<input id="sm69City" maxlength="100"></label><label>Mother-Tongue Preference<select id="sm69Tongue">'+["Hindi","English","Hinglish","Maithili","Bhojpuri","Magahi"].map(x=>'<option '+(language.toLowerCase()===x.toLowerCase()?"selected":"")+'>'+x+'</option>').join("")+'</select></label><label>Theme<select id="sm69Theme"><option value="light">Light Mint</option><option value="dark">Dark</option></select></label></div><button type="button" id="sm69SaveProfile">Save Profile</button><p id="sm69ProfileStatus" role="status"></p><p class="sm69-note">Profile save uses the existing profile API. If the server does not accept parent details, this device keeps a local copy and shows the save result.</p></div>';
   const local=(()=>{try{return JSON.parse(localStorage.getItem("sm69-student-profile")||"{}")}catch{return {}}})();
   $("sm69Student").value=local.studentName||profile.displayName||current.displayName||"";
   $("sm69Father").value=local.fatherName||profile.fatherName||"";
   $("sm69Mobile").value=local.parentMobile||profile.parentMobile||"";
   $("sm69City").value=local.city||profile.city||profile.district||"";
   $("sm69Theme").value=localStorage.getItem("sm-ai-theme")==="dark"?"dark":"light";
   $("sm69Theme").onchange=()=>{localStorage.setItem("sm-ai-theme",$("sm69Theme").value);document.documentElement.dataset.theme=$("sm69Theme").value;};
   $("sm69SaveProfile").onclick=async()=>{
    const data={studentName:$("sm69Student").value.trim(),displayName:$("sm69Student").value.trim(),fatherName:$("sm69Father").value.trim(),parentMobile:$("sm69Mobile").value.trim(),city:$("sm69City").value.trim(),motherTongue:$("sm69Tongue").value};
    if(data.studentName.length<2){$("sm69ProfileStatus").textContent="Enter the student name.";return;}
    if(data.parentMobile&&!/^[6-9][0-9]{9}$/.test(data.parentMobile)){$("sm69ProfileStatus").textContent="Enter a valid 10-digit parent mobile number.";return;}
    localStorage.setItem("sm69-student-profile",JSON.stringify(data));localStorage.setItem("sm-ai-language",data.motherTongue);
    try{await call("saveStudentProfile",{displayName:data.displayName,motherTongue:data.motherTongue,fatherName:data.fatherName,parentMobile:data.parentMobile,city:data.city});$("sm69ProfileStatus").textContent="Profile sent to the existing profile service; local backup saved.";}
    catch(e){$("sm69ProfileStatus").textContent="Local copy saved. Server update unavailable: "+e.message;}
    const identity=$("identity");if(identity)identity.textContent=data.displayName;
   };
  }
 };
 document.querySelectorAll("[data-sm69-tab]").forEach(b=>b.onclick=()=>{show(b.dataset.sm69Tab);mountActiveBatchSwitcher();});
 $("sm69Logout").onclick=()=>signOut(auth);
 show("certs");mountActiveBatchSwitcher();
}
function enhanceChatComposer(){
 const root=document.querySelector(".ef-chat-compose");
 if(!root||root.dataset.sm69Enhanced==="1")return;
 const question=$("tutorQuestion"),attach=$("tutorAttach"),fileInput=$("tutorImage"),mic=$("tutorMic"),hand=$("smHandwritingPreset"),send=$("tutorSend"),stop=$("tutorStop");
 if(!question||!attach||!fileInput||!mic||!hand||!send)return;
 root.dataset.sm69Enhanced="1";
 root.closest(".ef-chat-page")?.querySelector(".ef-chat-test-launch")?.remove();
 const menuWrap=document.createElement("div");menuWrap.className="sm69-plus-wrap";
 const plus=document.createElement("button");plus.type="button";plus.className="sm69-plus";plus.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
 plus.setAttribute("aria-label","Add a file, image or handwritten answer");plus.setAttribute("aria-expanded","false");
 const menu=document.createElement("div");menu.className="sm69-plus-menu";menu.hidden=true;
 const item=(label,action)=>{const b=document.createElement("button");b.type="button";b.className="sm69-plus-item";b.textContent=label;b.onclick=action;menu.append(b);};
 const close=()=>{menu.hidden=true;plus.setAttribute("aria-expanded","false");};
 item("Add File / PDF",()=>{fileInput.setAttribute("accept","application/pdf,.pdf");attach.click();close();});
 item("Upload Image",()=>{fileInput.setAttribute("accept","image/png,image/jpeg,image/webp");attach.click();close();});
 item("Handwritten Answer Check",()=>{hand.click();close();});
 [attach,hand].forEach(el=>{el.classList.add("sm69-menu-source");menuWrap.append(el);});
 menuWrap.append(plus,menu);
 const bar=document.createElement("div");bar.className="sm69-composer-bar";
 const tools=document.createElement("div");tools.className="sm69-composer-tools";
 const actions=document.createElement("div");actions.className="sm69-composer-actions";
 const mediaMode=$("tutorMediaMode");if(mediaMode)tools.append(mediaMode);
 mic.classList.add("sm69-mic-button");mic.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"/></svg>';
 const toolbar=root.closest(".ef-chat-main")?.querySelector(".ef-chat-toolbar");
 const languagePill=toolbar?.querySelector("#smChatLanguage")?.closest("label"),modelPill=toolbar?.querySelector("#smwChatModel")?.closest("label");
 if(languagePill)languagePill.hidden=true;if(modelPill)modelPill.hidden=true;
 const voiceToggle=document.createElement("button");voiceToggle.type="button";voiceToggle.className="sm-v102-live-voice";voiceToggle.setAttribute("aria-label","Start two-way live voice teacher");voiceToggle.setAttribute("title","Live voice teacher");voiceToggle.setAttribute("aria-pressed","false");
 voiceToggle.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4m4-7v10m4-13v16m4-12v8m4-10v12m2-8v4"/></svg>';
 const listenButton=document.createElement("button");listenButton.type="button";listenButton.className="sm-v100-voice-listen";listenButton.textContent="Listen";listenButton.hidden=true;
 const speedSelect=document.createElement("select");speedSelect.className="sm-v100-voice-speed";speedSelect.setAttribute("aria-label","Speech speed");speedSelect.innerHTML='<option value="1">1x</option><option value="1.25">1.25x</option>';speedSelect.hidden=true;
 let liveVoice=false,lastAssistantAnswer=root.closest(".ef-chat-main")?.querySelector("#tutorChat .ef-ai-message:last-child .ef-message-body")?.textContent||"",speaking=false,recognition=null;
 const speechAvailable=Boolean("speechSynthesis" in window&&"SpeechSynthesisUtterance" in window);
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 voiceToggle.disabled=!speechAvailable||!Recognition;
 const stopRecognition=()=>{try{recognition?.stop();}catch{}};
 const startRecognition=()=>{if(!liveVoice||!Recognition||speaking||send.disabled)return;try{recognition=new Recognition();recognition.lang="hi-IN";recognition.continuous=true;recognition.interimResults=false;recognition.onresult=e=>{const result=e.results?.[e.results.length-1]?.[0]?.transcript||"";if(result.trim()){question.value=result.trim();question.dispatchEvent(new Event("input",{bubbles:true}));send.click();}};recognition.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){liveVoice=false;voiceToggle.setAttribute("aria-pressed","false");voiceToggle.title="Microphone permission is required";$("tutorStatus").textContent="Allow microphone access to use Live Voice Teacher.";}};recognition.onend=()=>{if(liveVoice&&!speaking&&!send.disabled)setTimeout(startRecognition,250);};recognition.start();}catch(e){$("tutorStatus").textContent="Live voice is unavailable in this browser.";}}
 const stopSpeech=()=>{if(speechAvailable)window.speechSynthesis.cancel();speaking=false;};
 const speak=text=>{if(!speechAvailable||!text)return;stopRecognition();stopSpeech();const clean=String(text).replace(/<[^>]*>/g," ").replace(/[*_#]/g," ").replace(/\s+/g," ").trim();const utterance=new SpeechSynthesisUtterance(clean);const english=(clean.match(/[A-Za-z]/g)||[]).length>(clean.match(/[\u0900-\u097f]/g)||[]).length;utterance.lang=english?"en-IN":"hi-IN";utterance.rate=Number(speedSelect.value)||1;const voices=window.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang.toLowerCase().startsWith(utterance.lang.slice(0,2)));if(voice)utterance.voice=voice;utterance.onstart=()=>{speaking=true;};utterance.onend=()=>{speaking=false;if(liveVoice)startRecognition();};utterance.onerror=()=>{speaking=false;if(liveVoice)startRecognition();};window.speechSynthesis.speak(utterance);};
 voiceToggle.onclick=()=>{liveVoice=!liveVoice;voiceToggle.setAttribute("aria-pressed",String(liveVoice));voiceToggle.classList.toggle("is-active",liveVoice);voiceToggle.setAttribute("aria-label",liveVoice?"Stop two-way live voice teacher":"Start two-way live voice teacher");if(liveVoice){$("tutorStatus").textContent="Live Voice Teacher is listening. Speak your question.";startRecognition();}else{stopRecognition();stopSpeech();$("tutorStatus").textContent="Live Voice Teacher stopped.";};};
 window.addEventListener("studymeld:assistant-answer",event=>{lastAssistantAnswer=String(event.detail?.text||"");if(liveVoice&&lastAssistantAnswer)speak(lastAssistantAnswer);});
 if(stop)actions.append(stop);actions.append(mic,voiceToggle,listenButton,speedSelect,send);if(mediaMode)bar.append(tools);bar.append(actions);if(toolbar)toolbar.hidden=true;
 root.insertBefore(menuWrap,root.firstChild);root.insertBefore(question,menuWrap.nextSibling);root.append(bar);
 plus.onclick=()=>{menu.hidden=!menu.hidden;plus.setAttribute("aria-expanded",String(!menu.hidden));};
 document.addEventListener("click",e=>{if(!menuWrap.contains(e.target))close();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
 question.placeholder="Ask StudyMeld AI...";question.rows=1;
 const syncAction=()=>{const hasText=Boolean(question.value.trim());voiceToggle.hidden=hasText;send.hidden=!hasText;};
 const resize=()=>{question.style.height="auto";question.style.height=Math.min(question.scrollHeight,80)+"px";syncAction();};
 question.addEventListener("input",resize);resize();
 root.classList.add("sm69-composer","sm-v102-pill-composer");
 send.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-7 7 7-7 7 7"/></svg>';send.setAttribute("aria-label","Send message");
}
function render(){
  if(tab!=="home"||!user?.isAnonymous){const core=document.querySelector(".sm-ai-core-wrap"),hero=document.querySelector(".sm-ai-hero");if(core&&hero&&core.parentElement?.id==="smGuestCoreMount")hero.append(core);}
  if(tab!=="batchclassroom")window.studyMeldAdminPreviewBatch=null;
  if(tab!=="lab")window.studyMeldLabDispose?.();
  if(tab!=="jack"&&window.jackTenTimer){clearInterval(window.jackTenTimer);window.jackTenTimer=null;}
  if(tab!=="textbook"&&activeQrStop){activeQrStop();activeQrStop=null;}
  const premiumAction=$("premiumTopAction");
  if(premiumAction){premiumAction.hidden=true;premiumAction.style.display="none";}
  const enrolledBatches=window.studyMeldBatchContext.list(),isGuest=Boolean(user?.isAnonymous||!isAuthenticated());
  const hasStudyBatch=enrolledBatches.some(b=>b.batchMode!=="scheduled-quiz"&&b.batchMode!=="quiz"),hasQuizBatch=enrolledBatches.some(b=>["scheduled-quiz","quiz"].includes(b.batchMode));
  const isManagerRole=["admin","superadmin","headteacher"].includes(String(role||"").toLowerCase())||String(user?.email||"").toLowerCase()==="faijraja28@gmail.com";
  window.studyMeldIsManagerRole=()=>["admin","superadmin","headteacher"].includes(String(window.studymeldUserRole||role||"").toLowerCase())||String(auth.currentUser?.email||"").toLowerCase()==="faijraja28@gmail.com";
  const guestTabs=[["home","Explore Hub","home"],["batches","Batches","book"],["aichat","AI Tutor Chat","chat"]];
  const learnerTabs=[["home","Dashboard","home"],["batches","Batches & Classrooms","book"],["aichat","AI Tutor Chat","chat"],...(hasStudyBatch?[["progress","My Progress","award"]]:[]),...(hasQuizBatch?[["leaderboard","Batch Leaderboard","trophy"]]:[])];
  const tabs=isManagerRole?[["admin","Command Overview","shield"],["batches","Batch & Curriculum Studio","layers"],["certificateapprovals","Batch Join & Certificate Approvals","award"],["manageadmins","Faculty & Admin Access","users"]]:(isGuest?guestTabs:learnerTabs);
  const navSvg=key=>{const paths={home:'<path d="m3 10 9-7 9 7v10H4z"/><path d="M9 21v-7h6v7"/>',layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',book:'<path d="M4 4h16v17H6a2 2 0 0 1-2-2z"/><path d="M4 17a2 2 0 0 1 2-2h14M8 8h8M8 11h8"/>',chat:'<path d="M21 11.5a8.5 8.5 0 0 1-9 8.5 9 9 0 0 1-4-.9L3 21l2-4.5A8.5 8.5 0 1 1 21 11.5z"/>',atom:'<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="9" ry="4"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(60 12 12)"/>',trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 13v5M8 21h8M9 18h6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',award:'<circle cx="12" cy="8" r="5"/><path d="m8 12-1 9 5-2 5 2-1-9"/>',users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8M18 15a6 6 0 0 1 4 6"/>',shield:'<path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6z"/><path d="m9 12 2 2 4-4"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.4 1.6c-1.1 1.1-2 1.5-2 3M12 17h.01"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M19 13.5a7 7 0 0 0 0-3l2-1.5-2-3.5-2.3 1a7 7 0 0 0-2.6-1.5L13.7 2h-3.4l-.4 3a7 7 0 0 0-2.6 1.5L5 5.5 3 9l2 1.5a7 7 0 0 0 0 3L3 15l2 3.5 2.3-1a7 7 0 0 0 2.6 1.5l.4 3h3.4l.4-3a7 7 0 0 0 2.6-1.5l2.3 1 2-3.5z'};return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]||paths.layers}</svg>`;};
  const mobileTabs=[...tabs,["settings","Settings","settings"]];
  const managerTabs=["admin","batches","certificateapprovals","manageadmins","settings"];
  const pages={overview:superOverviewPage,progress:studentProgressPage,analytics:teacherAnalyticsPage,activity:adminActivityPage,pyqdiscover:pyqDiscoveryAdminPage,home:role==="superadmin"?superHomePage:homePage,workspace:()=>window.studyMeldWorkspacePage("workspace"),models:()=>window.studyMeldWorkspacePage("models"),agents:()=>window.studyMeldWorkspacePage("agents"),research:()=>window.studyMeldWorkspacePage("research"),projects:()=>window.studyMeldWorkspacePage("projects"),library:()=>window.studyMeldWorkspacePage("library"),settings:appearanceSettingsPage,certificateapprovals:certificateStudioPage,manageadmins:superPage,lab:learningLabPage,education:()=>window.studyMeldWorkspacePage("education"),batches:()=>window.batchesHubPage(),courseadmin:()=>window.studyMeldWorkspacePage("course-admin"),aichat:()=>window.aiChatPage(),batchclassroom:()=>window.batchClassroomPage(),jack:()=>window.jackSpokenPage(),adaptive:()=>window.adaptiveTutorPage(),notesmaker:()=>window.studentNotesGeneratorPage(),studyvault:()=>window.studyVaultPage(),textbook:textbookQrPage,studyplan:()=>window.studyPlanPage(),ainotes:()=>window.aiNotesPage(),notices:importantNoticesPage,quiz:quizPage,notes:notesPage,pyq:pyqPage,leaderboard:leaderboardPage,results:resultsPage,doubts:doubtsPage,teacher:teacherPage,tasks:tasksPage,planner:plannerPage,cards:cardsPage,memberships:membershipAdminPage,admin:adminOverviewPage,aiquestions:aiQuestionBankPage,createquiz:createQuizPage,objectivebuilder:()=>quizBuilderPage("objective"),subjectivebuilder:()=>quizBuilderPage("subjective"),notesupload:()=>contentUploadPage("note"),pyqupload:()=>contentUploadPage("pyq"),super:superPage};
  const restrictedManagementTabs=["admin","certificateapprovals","manageadmins","super","memberships","activity","analytics","overview","pyqdiscover","courseadmin","notesupload","pyqupload"];
  if(isManagerRole&&!managerTabs.includes(tab))tab="admin";
  else if(!isManagerRole&&restrictedManagementTabs.includes(tab))tab="batches";
  else if(isGuest&&tab!=="settings"&&!guestTabs.some(x=>x[0]===tab))tab="batches";
  else if(!isGuest&&role==="student"&&tab==="progress"&&!hasStudyBatch)tab="batches";
  else if(!isGuest&&role==="student"&&tab==="leaderboard"&&!hasQuizBatch)tab="batches";
  else if(!pages[tab]||tab==="learning")tab="batches";
  /* v72: persistent app shell stays visible on every tab. */
  window.studyMeldCurrentTab=tab;
  if(tab==="batches")window.studyMeldBatchStore?.refresh?.().then(()=>window.studyMeldRenderPublicCatalog?.()).catch(()=>{});
  const viewTitles={home:isGuest?"Explore Hub":isManagerRole?"Command Overview":"Dashboard",batches:isManagerRole?"Batch & Curriculum Studio":isGuest?"Launch Batches":"Batches & Classrooms",aichat:"AI Tutor Chat",leaderboard:"Batch Leaderboard",settings:isManagerRole?"System Settings":"Settings",admin:"Command Overview",certificateapprovals:"Certificate & Approval Desk",manageadmins:"Faculty & Admin Access"};
  const activeTitle=viewTitles[tab]||"StudyMeld AI";
  const topTitle=document.querySelector(".topbar-title strong");if(topTitle)topTitle.textContent=activeTitle;
  $("nav").innerHTML=tabs.map(x=>'<button type="button" data-tab="'+x[0]+'" aria-current="'+(tab===x[0]?"page":"false")+'" class="nav-link '+(tab===x[0]?"active":"")+'"><span class="nav-icon">'+navSvg(x[2])+'</span><span>'+x[1]+'</span></button>').join("");
  document.getElementById("smBatchSwitcher")?.remove();
  
  const sidebarSettings=$("sidebarSettings");if(sidebarSettings){const label=sidebarSettings.querySelector("span:last-child");if(label)label.textContent=isGuest?"Sign In / Get Started":isManagerRole?"System Settings":"Settings";sidebarSettings.setAttribute("aria-label",isGuest?"Sign In / Get Started":isManagerRole?"Open System Settings":"Open Settings");sidebarSettings.classList.toggle("active",tab==="settings");sidebarSettings.onclick=()=>{if(isGuest){openAuthModal("login").catch(()=>{});return;}tab="settings";render();closeWorkspaceMenu();};}
  const bottom=$("mobileBottomNav");
  if(bottom){
    bottom.hidden=false;
    bottom.innerHTML=mobileTabs.map(x=>'<button type="button" data-bottom="'+x[0]+'" class="'+(x[0]===tab?"active":"")+'"><span>'+navSvg(x[2])+'</span><small>'+x[1]+'</small></button>').join("");
    bottom.querySelectorAll("[data-bottom]").forEach(b=>b.onclick=()=>{const next=b.dataset.bottom;tab=next;render();});
  }
  $("nav").querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{const next=b.dataset.tab;if(next==="newchat"){sessionStorage.setItem("sm_ai_new_chat","1");tab="aichat";}else tab=next;render();closeWorkspaceMenu()});
  (pages[tab]||homePage)().then(()=>{if(tab==="aichat")enhanceChatComposer();}).catch(e=>panel("Error",'<p class="error">'+esc(e.message)+"</p>"));
}
async function adminOverviewPage(){
 const batches=window.studyMeldBatchCatalog?.list?.()||[];
 let enrolledStudents=0,pending=0,activeQuizzes=0;
 try{const data=await call("getBatchEnrollmentCount");enrolledStudents=Number(data.enrolledStudents||0);}catch{}
 try{const data=await window.studyMeldBatchApi.certificateRequests();pending=(data.requests||[]).filter(x=>!["approved","declined"].includes(String(x.status||"").toLowerCase())&&Number(x.percentage??x.bestPercentage??x.scorePercentage??0)>=75).length;}catch{}
 try{const snap=await getDocs(query(collection(db,"quizzes"),where("status","==","published")));activeQuizzes=snap.docs.filter(d=>{const q=d.data(),start=q.startsAt?.toMillis?.()||q.publishedAt?.toMillis?.()||0,close=q.closesAt?.toMillis?.()||0;return (!start||Date.now()>=start)&&(!close||Date.now()<close);}).length;}catch{activeQuizzes=batches.filter(x=>x.batchMode==="scheduled-quiz"&&x.published!==false&&Date.now()>=Number(x.quizStartAt||0)&&Date.now()<Number(x.quizCloseAt||0)).length;}
 const launchCount=batches.filter(x=>String(x.key||"").startsWith("launch-")).length;
 panel("Command Overview",'<section class="sm-v100-admin-overview"><span class="sm-classroom-kicker">STUDYMELD AI · COMMAND OVERVIEW</span><h2>Institution Overview</h2><p>Monitor the 34 launch pathways, enrolled learners, certificate reviews and active assessments.</p><div class="grid"><div class="stat"><strong>'+launchCount+'</strong><span>Launch Batches</span></div><div class="stat"><strong>'+enrolledStudents+'</strong><span>Enrolled Students</span></div><div class="stat"><strong>'+pending+'</strong><span>Pending ≥75% Certificate Approvals</span></div><div class="stat"><strong>'+activeQuizzes+'</strong><span>Active Quizzes</span></div></div><div class="overview-actions"><button type="button" id="smOverviewBatches">Batch &amp; Curriculum Studio</button><button type="button" id="smOverviewCertificates">Certificate &amp; Approval Desk</button><button type="button" id="smOverviewStaff">Faculty &amp; Admin Access</button></div></section>');
 $("smOverviewBatches").onclick=()=>{tab="batches";render();};
 $("smOverviewCertificates").onclick=()=>{tab="certificateapprovals";render();};
 $("smOverviewStaff").onclick=()=>{tab="manageadmins";render();};
}

async function certificateStudioV102ApprovalQueue(){
 panel("Certificate & Approval Desk",'<section class="sm-v102-certificate-studio"><span class="sm-classroom-kicker">CERTIFICATE DESIGN &amp; VERIFICATION</span><h2>Certificate &amp; Approval Desk</h2><p>Upload a shared certificate template and review skill-course learners who have met the minimum 75% exam threshold. Practical work, concept viva and final approval remain mandatory.</p><div class="sm-v102-template-card"><label for="smV102CertificateTemplate">Certificate Template (PNG, JPG or SVG)</label><input id="smV102CertificateTemplate" type="file" accept="image/png,image/jpeg,image/svg+xml"><div id="smV102TemplatePreview" class="sm-v85-template-preview">No shared template preview loaded.</div><p id="smV102TemplateStatus" role="status"></p></div><h3>Eligible Approval Queue · ≥75%</h3><div id="smV102ApprovalQueue" aria-live="polite">Loading eligible requests…</div></section>');
 const input=$("smV102CertificateTemplate"),preview=$("smV102TemplatePreview"),status=$("smV102TemplateStatus"),queue=$("smV102ApprovalQueue");
 const renderQueue=async()=>{queue.textContent="Loading eligible requests…";try{const data=await window.studyMeldBatchApi.certificateRequests();if(data.template?.imageUrl)preview.innerHTML='<img src="'+esc(data.template.imageUrl)+'" alt="Current certificate template">';else if(data.template?.name)preview.textContent="Current template: "+data.template.name;const requests=(data.requests||[]).filter(r=>Number(r.exam?.bestPercentage??r.percentage??r.bestPercentage??r.scorePercentage??0)>=75&&!["approved","declined"].includes(String(r.status||"").toLowerCase()));if(!requests.length){queue.innerHTML='<p class="sm-v102-empty">No pending requests currently meet the 75% threshold.</p>';return;}queue.innerHTML=requests.map(r=>{const score=Number(r.exam?.bestPercentage??r.percentage??r.bestPercentage??r.scorePercentage??0),attempts=Number(r.exam?.attemptCount??r.attemptCount??r.attempt??0),maxAttempts=Number(r.exam?.maxAttempts??2),progress=r.progress||{},practical=progress.practicalStatus||"not_submitted",viva=progress.vivaStatus||"not_submitted",ready=progress.allLessonsComplete&&practical==="passed"&&viva==="passed"&&attempts<=maxAttempts&&score>=75;return '<article class="sm-v102-approval-card"><div><h3>'+esc(r.studentName||"Student")+'</h3><p>'+esc(r.batchTitle||r.batchId||"Skill Batch")+'</p><p><b>Score: '+score+'%</b> · Attempts: '+attempts+' / '+maxAttempts+'</p><small>Lessons: '+(progress.completedLessonCount||0)+' / '+(progress.lessonCount||0)+' · Practical: '+esc(practical)+' · Viva: '+esc(viva)+'</small><details><summary>Review practical &amp; viva submissions</summary><h4>Practical work</h4><pre>'+esc(r.submissions?.practical||"No practical submission yet.")+'</pre><div class="sm-v102-review-actions">'+(r.submissions?.practical?'<button type="button" data-cert-assess="'+esc(r.id)+'" data-assessment-type="practicalStatus" data-assessment-status="passed">Mark Practical Passed</button><button type="button" data-cert-assess="'+esc(r.id)+'" data-assessment-type="practicalStatus" data-assessment-status="needs_revision">Needs Revision</button>':'')+'</div><h4>Concept viva</h4><pre>'+esc(r.submissions?.viva||"No viva submission yet.")+'</pre><div class="sm-v102-review-actions">'+(r.submissions?.viva?'<button type="button" data-cert-assess="'+esc(r.id)+'" data-assessment-type="vivaStatus" data-assessment-status="passed">Mark Viva Passed</button><button type="button" data-cert-assess="'+esc(r.id)+'" data-assessment-type="vivaStatus" data-assessment-status="needs_revision">Needs Revision</button>':'')+'</div></details></div><div class="sm-v102-approval-actions"><button type="button" data-cert-accept="'+esc(r.id)+'" '+(ready?"":"disabled title=\"Complete lessons, pass practical and viva, and remain within exam attempts before issuing.\"")+'>Accept &amp; Issue</button><button type="button" data-cert-decline="'+esc(r.id)+'">Decline</button></div></article>';}).join("");queue.querySelectorAll("[data-cert-assess]").forEach(button=>button.onclick=async()=>{button.disabled=true;const data={[button.dataset.assessmentType]:button.dataset.assessmentStatus};try{await window.studyMeldBatchApi.reviewAssessment(button.dataset.certAssess,data);status.textContent="Assessment review saved.";await renderQueue();}catch(error){status.textContent=error.message;button.disabled=false;}});queue.querySelectorAll("[data-cert-accept]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{const result=await window.studyMeldBatchApi.decideCertificate(button.dataset.certAccept,"approved");status.textContent="Certificate issued. Verification ID: "+(result.verificationId||"issued");await renderQueue();}catch(error){status.textContent=error.message;button.disabled=false;}});queue.querySelectorAll("[data-cert-decline]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{await window.studyMeldBatchApi.decideCertificate(button.dataset.certDecline,"declined");status.textContent="Certificate request declined.";await renderQueue();}catch(error){status.textContent=error.message;button.disabled=false;}});}catch(error){queue.textContent="Approval queue unavailable: "+error.message;}};
 input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(file.size>3*1024*1024){status.textContent="Template must be 3 MB or smaller.";input.value="";return;}if(!["image/png","image/jpeg","image/svg+xml"].includes(file.type)){status.textContent="Choose a PNG, JPG or SVG certificate template.";input.value="";return;}try{const reader=new FileReader();reader.onload=()=>{preview.innerHTML='<img alt="Certificate template preview" src="'+String(reader.result||"")+'">';};reader.readAsDataURL(file);status.textContent="Uploading shared template…";const uploaded=await uploadContentFile("studymeld-certificate-template",file);await window.studyMeldBatchApi.saveCertificateTemplate({name:file.name,storagePath:uploaded.storagePath});status.textContent="Shared certificate template saved.";}catch(error){status.textContent="Template upload failed: "+error.message;}};
 await renderQueue();
}

async function superOverviewPage(){
  const [quizSnap,admins,students]=await Promise.all([
    getDocs(collection(db,"quizzes")),
    call("listAdmins").catch(()=>({admins:[]})),
    call("listStudents").catch(()=>({students:[]}))
  ]);
  const publishedQuizzes = quizSnap.docs.filter(d => d.data().status === "published").length;
  panel("Super Admin Overview",'<div class="admin-welcome"><span class="eyebrow">StudyMeld AI • SYSTEM CONTROL</span><h2>Your Institution, One Control Center</h2><p>Users, teachers, quizzes और learning operations पर नज़र रखें।</p><div class="overview-actions"><button data-super-admin>Admin Management</button><button data-super-tools>Open Admin Dashboard</button></div></div><div class="grid"><div class="stat"><strong>'+Number(students.students?.length||0)+'</strong><span>Registered Students</span></div><div class="stat"><strong>'+Number(admins.admins?.length||0)+'</strong><span>Admins & Super Admins</span></div><div class="stat"><strong>'+publishedQuizzes+'</strong><span>Published Quizzes</span></div></div><div class="super-welcome-note"><b>Super Admin Access</b><p>यह workspace केवल संस्थान के मुख्य नियंत्रण के लिए है। Student dashboard अलग account role में ही उपलब्ध होगा।</p></div>');
  $("view").querySelector("[data-super-admin]").onclick=()=>{tab="super";render()};
  $("view").querySelector("[data-super-tools]").onclick=()=>{tab="admin";render()};
}
async function superHomePage(){
  const [quizSnap,studentData,adminData,gradeData]=await Promise.all([getDocs(query(collection(db,"quizzes"),where("status","==","published"))),call("listStudents").catch(()=>({students:[]})),call("listAdmins").catch(()=>({admins:[]})),call("listSubjectiveSubmissions").catch(()=>({submissions:[]}))]);
  const published=quizSnap.docs.filter(d=>d.data().status==="published").length;
  panel("Dashboard",'<div class="admin-welcome"><span class="eyebrow">StudyMeld AI • मुख्य व्यवस्थापक</span><h2>आपका संस्थान Dashboard</h2><p>Manage tests, students, teachers, and learning resources in one place.</p><div class="overview-actions"><button data-super-create>＋ Create New Test</button><button data-super-teacher>Teacher Workspace</button><button data-super-manage>Admin Settings</button></div></div><div class="grid"><div class="stat"><strong>'+studentData.students.length+'</strong><span>Total Students</span></div><div class="stat"><strong>'+adminData.admins.length+'</strong><span>Teachers / Administrators</span></div><div class="stat"><strong>'+quizSnap.size+'</strong><span>Total Tests</span></div><div class="stat"><strong>'+published+'</strong><span>Published Tests</span></div><div class="stat"><strong>'+gradeData.submissions.reduce((n,x)=>n+x.questions.length,0)+'</strong><span>Answers to Review</span></div></div><div class="dashboard-shortcuts"><button data-super-notes>Add Notes</button><button data-super-pyq>Add Previous Year Papers</button><button data-super-results>View Test Results</button></div>');
  const go=(selector,target)=>$("view").querySelector(selector).onclick=()=>{tab=target;render()};
  go("[data-super-create]","createquiz");go("[data-super-teacher]","teacher");go("[data-super-manage]","super");go("[data-super-notes]","notesupload");go("[data-super-pyq]","pyqupload");go("[data-super-results]","admin");
}

async function premiumPage(){
  const membership=await call("getMyMembership");
  const active=membership.active===true;
  const expiry=membership.expiresAt?dateText(membership.expiresAt):"—";
  panel("StudyMeld AI Premium Upgrade",'<div class="dashboard-hero"><span class="eyebrow">StudyMeld AI • PREMIUM MEMBERSHIP</span><h2>Take Your Learning to the Next Level</h2><p>Get additional learning features with one Premium Plan.</p><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><strong style="font-size:42px">₹100</strong><span>/ 5 महीने</span></div><div class="grid"><div class="stat"><strong>✓</strong><span>Premium Test Series</span></div><div class="stat"><strong>✓</strong><span>Premium Notes & PDF</span></div><div class="stat"><strong>✓</strong><span>PYQ & Important Questions</span></div><div class="stat"><strong>✓</strong><span>Premium AI Study Features</span></div><div class="stat"><strong>✓</strong><span>Detailed Test Results</span></div></div><section class="item"><h3>Your Membership</h3><p><b>Status:</b> '+(active?'<span style="color:#1D4ED8">Active</span>':'Free Plan')+'</p><p><b>समाप्ति तिथि:</b> '+esc(expiry)+'</p><p class="hint">'+(active?'आपकी Premium सदस्यता सक्रिय है।':'Payments are being prepared. Please do not make any payment yet.')+'</p><button type="button" disabled style="opacity:.65;cursor:not-allowed">Payments Coming Soon</button></section></div>');
}
async function membershipAdminPage(){
  if(!["admin","superadmin"].includes(role))return panel("Access Denied","<p>This page is available to Admins only.</p>");
  const result=await call("listPremiumMemberships");
  const rows=(result.memberships||[]).map(m=>'<tr><td>'+esc(m.displayName||m.email||m.uid)+'</td><td>'+esc(m.status||"inactive")+'</td><td>'+esc(m.expiresAt?dateText(m.expiresAt):"—")+'</td></tr>').join("");
  panel("Premium Membership Management",'<p class="hint">यहाँ सदस्यताओं की स्थिति दिखाई जाती है। Payment सत्यापन जुड़ने तक Admin भी किसी भुगतान को सफल घोषित नहीं कर सकता।</p><div class="table-wrap"><table><thead><tr><th>Student</th><th>Status</th><th>Expiry</th></tr></thead><tbody>'+(rows||'<tr><td colspan="3">अभी कोई Premium Membership रिकॉर्ड नहीं है।</td></tr>')+'</tbody></table></div>');
}

async function studentProgressPage(){
  const [stats,results,batchResults,enrollments]=await Promise.all([
    call("getStudentProgress"),call("getMyResults"),
    window.studyMeldBatchApi.myExamResults().catch(()=>[]),
    window.studyMeldBatchApi.myEnrollments().catch(()=>[])
  ]);
  const weak=stats.weakTopics||[];
  const topics=weak.map(x=>{
    const accuracy=Math.min(100,Math.max(0,Number(x.accuracy)||0));
    const status=accuracy>=85?"Mastered":accuracy>=65?"Building confidence":"Needs review";
    return '<article class="ef-mastery-row"><div class="ef-mastery-head"><b>'+esc(x.topic)+'</b><span>'+accuracy+'% • '+status+'</span></div><div class="ef-mastery-track"><span style="width:'+accuracy+'%"></span></div><small>'+esc(x.correct)+' correct of '+esc(x.total)+' attempts</small></article>';
  }).join("");
  const batchProgress=await Promise.all(enrollments.map(async e=>{try{return {enrollment:e,progress:await window.studyMeldBatchApi.progress(e.batchId||e.key)}}catch{return {enrollment:e,progress:null}}}));
  const batchHtml=batchProgress.map(({enrollment:e,progress:p})=>'<article class="item"><b>'+esc(e.batchTitle||e.batchName||"Enrolled batch")+'</b>'+(p?'<p>'+Number(p.completedLessonCount||0)+' / '+Number(p.lessonCount||0)+' lessons complete · '+Number(p.completionPercent||0)+'%</p>':'<p class="hint">Progress is not available yet.</p>')+'</article>').join("");
  const recent=(results.results||[]).slice(0,12).map(x=>'<article class="item"><b>'+esc(x.title||"Quiz")+'</b><p>'+(x.released?esc(x.score)+' / '+esc(x.total)+' Marks':"Result अभी जारी नहीं हुआ")+'</p></article>').join("");
  const batchRecent=batchResults.map(x=>'<article class="item"><b>'+esc(enrollments.find(e=>(e.batchId||e.key)===x.batchId)?.batchTitle||"Batch Quiz")+'</b><p>'+(x.feedbackReleased?Number(x.score||0)+' / '+Number(x.totalMarks||0)+' Marks · '+Number(x.percentage||0)+'%':"Marks locked until "+dateText(x.releaseAt))+'</p></article>').join("");
  const recommended=weak.length?'<section class="ef-focus-recommendation"><span class="eyebrow">YOUR NEXT FOCUS</span><h3>'+esc(weak[0].topic)+'</h3><p>इस topic के notes दोबारा पढ़ें, फिर 5–10 practice questions हल करें। इसके बाद Progress फिर देखें।</p></section>':'<section class="ef-focus-recommendation"><span class="eyebrow">YOUR NEXT FOCUS</span><h3>Keep building your mastery</h3><p>एक chapter चुनें, थोड़ा अभ्यास करें और अपनी समझ को नियमित रूप से जाँचें।</p></section>';
  panel("मेरी पढ़ाई की Progress",'<div class="grid"><div class="stat"><strong>'+stats.attempts+'</strong><span>Quiz शुरू किए</span></div><div class="stat"><strong>'+stats.completed+'</strong><span>Quiz पूरे किए</span></div><div class="stat"><strong>'+stats.score+'/'+stats.total+'</strong><span>कुल Marks</span></div><div class="stat"><strong>'+stats.accuracy+'%</strong><span>सही उत्तर</span></div></div>'+recommended+'<section class="item"><h3>Batch Lesson Progress</h3>'+(batchHtml||'<p>No enrolled batch progress is available yet.</p>')+'</section><section class="item"><h3>Topic Mastery</h3><p class="hint">प्रदर्शन के आधार पर topics की स्थिति। यह अभ्यास के परिणामों पर आधारित है, कोई परीक्षा-गारंटी नहीं।</p>'+(topics||'<p>अभी पर्याप्त विषय-आधारित परिणाम उपलब्ध नहीं हैं। Quiz पूरा करने के बाद यहाँ mastery दिखाई देगी।</p>')+'</section><section class="item"><h3>हाल के Quiz</h3>'+(batchRecent+recent||'<p>अभी कोई Quiz Attempt नहीं किया।</p>')+'</section>');
}
async function teacherAnalyticsPage(){
  const a=await call("getTeacherAnalytics");
  const rows=(a.subjects||[]).map(x=>'<tr><td>'+esc(x.subject)+'</td><td>'+x.attempts+'</td><td>'+x.accuracy+'%</td></tr>').join("");
  panel("Teacher Analytics",'<div class="grid"><div class="stat"><strong>'+a.studentCount+'</strong><span>विद्यार्थी</span></div><div class="stat"><strong>'+a.submissions+'</strong><span>Quiz Submissions</span></div><div class="stat"><strong>'+a.average+'%</strong><span>औसत प्रदर्शन</span></div></div><section class="item"><h3>विषय के अनुसार प्रदर्शन</h3><div class="table-wrap"><table><thead><tr><th>विषय</th><th>Attempts</th><th>Accuracy</th></tr></thead><tbody>'+(rows||'<tr><td colspan="3">अभी Analytics डेटा उपलब्ध नहीं है।</td></tr>')+'</tbody></table></div></section>');
}
async function adminActivityPage(){
  const r=await call("listAdminActivity");
  const rows=(r.items||[]).map(x=>'<article class="item"><b>'+esc(x.action)+' • '+esc(x.entityType)+'</b><p>'+esc(x.details?.topic||x.details?.title||x.entityId||"")+'</p><small>'+esc(x.actorUid)+' • '+dateText(x.createdAt)+'</small></article>').join("");
  panel("Admin Activity Log",rows||'<div class="empty-state">अभी कोई Admin activity दर्ज नहीं है।</div>');
}
async function homePage(){
  if(user?.isAnonymous){
    const catalog=window.studyMeldBatchCatalog?.list?.()||[];
    panel("Explore Hub",'<section class="sm-v102-guest-hub"><div class="sm-v102-guest-copy"><span class="sm-classroom-kicker">STUDYMELD AI · EXPLORE</span><h2>Explore a better way to learn.</h2><p>Browse the free launch batches or ask the AI Tutor a learning question. Sign in is only needed to save your enrolment and progress.</p><div class="sm-v102-guest-actions"><button id="smGuestBrowseBatches" class="sm-classroom-primary">Explore Launch Batches</button><button id="smGuestOpenTutor" class="sm-classroom-secondary">Open AI Tutor Chat</button></div><small>'+catalog.length+' published learning pathways are currently listed.</small></div><div class="sm-v102-guest-visual"><div id="smGuestCoreMount"></div><p>Interactive 3D StudyMeld learning core</p></div></section>');
    const core=document.querySelector(".sm-ai-core-wrap"),mount=$("smGuestCoreMount");if(core&&mount)mount.append(core);
    $("smGuestBrowseBatches").onclick=()=>{tab="batches";render();};$("smGuestOpenTutor").onclick=()=>{tab="aichat";render();};
    return;
  }
  const [quizSnap,resultData,certificateData]=await Promise.all([getDocs(query(collection(db,"quizzes"),where("status","==","published"))),call("getMyResults").catch(()=>({results:[]})),window.studyMeldBatchApi.myCertificates().catch(()=>({certificates:[]}))]);
  const activeQuizCount=quizSnap.docs.filter(d=>{
    const q=d.data(),published=q.publishedAt?.toMillis?.()||0;
    const release=q.resultsAt?.toMillis?.()||published+72*60*60*1000;
    return !release||Date.now()<release;
  }).length;
  const myResults=resultData.results||[];
  const released=myResults.filter(x=>x.released).sort((a,b)=>new Date(b.releaseAt||0)-new Date(a.releaseAt||0)), tests=myResults.length;
  const marks=released.reduce((n,x)=>n+Number(x.score||0),0), total=released.reduce((n,x)=>n+Number(x.total||0),0);
  const accuracy=total?Math.round(marks/total*100):0;
  let rankText="—";
  if(released.length){try{const board=await call("getLeaderboard",{id:released[0].quizId});const mine=board.rows.find(x=>x.uid===user.uid);if(mine)rankText="#"+mine.rank}catch{}}
  const enrolled=window.studyMeldBatchContext?.list?.()||[],profileBadges=Array.isArray(window.studymeldUserProfile?.badges)?window.studymeldUserProfile.badges:[],certBadges=Array.isArray(certificateData.certificates)?certificateData.certificates:[],badges=[...profileBadges,...certBadges],latestRank=rankText;
  const batchCards=enrolled.length?enrolled.map(b=>{const startAt=new Date(b.startAt||b.startDate||"2027-02-01T00:00:00"),future=Number.isFinite(startAt.getTime())&&startAt.getTime()>Date.now();return '<article class="sm-v102-student-batch"><div><small>'+esc(b.track||b.type||"LEARNING BATCH")+'</small><h3>'+esc(b.batchName||b.title||b.skill||"Enrolled Batch")+'</h3><p>'+(future?'Starts 1 February 2027':'Your classroom is ready to resume')+'</p></div><button type="button" data-resume-batch="'+esc(b.key)+'">'+(future?'View Batch':'Resume Classroom')+'</button></article>';}).join(""):'<p class="sm-v102-empty">No enrolled batch yet. Explore the free launch catalogue to choose your learning path.</p>';
  const badgeHtml=badges.length?badges.map(b=>'<span class="sm-v102-badge">'+esc(typeof b==="string"?b:b.title||b.name||"Achievement")+'</span>').join(""):'<span class="sm-v102-empty">Badges you earn will appear here.</span>';
  const achievementText="My StudyMeld AI learning update: "+enrolled.length+" enrolled batch(es), "+badges.length+" earned badge(s), latest quiz rank "+latestRank+".";

  $("view").insertAdjacentHTML("afterbegin",'<section class="sm-v102-student-hub"><header><span class="sm-classroom-kicker">YOUR LEARNING SPACE</span><h2>My Batches &amp; Achievements</h2><p>Continue a classroom or check the launch date for your enrolled batch.</p></header><div class="sm-v102-student-batches">'+batchCards+'</div><div class="sm-v102-achievement-row"><section><h3>Earned Badges</h3><div class="sm-v102-badges">'+badgeHtml+'</div></section><section class="sm-v102-share-card"><h3>Share Achievement</h3><p>Share your learning progress or latest rank with your parents.</p><a target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(achievementText)+'">Share with Parents on WhatsApp</a><button type="button" id="smShareAchievement">Share to Social Media</button></section></div></section>');
  $("view").querySelectorAll("[data-resume-batch]").forEach(button=>button.onclick=()=>{const key=button.dataset.resumeBatch;if(enrolled.some(x=>x.key===key)){window.studyMeldBatchContext?.set(key);tab="batchclassroom";render();}});
  $("smShareAchievement")?.addEventListener("click",async()=>{try{if(navigator.share)await navigator.share({title:"StudyMeld AI Achievement",text:achievementText});else if(navigator.clipboard){await navigator.clipboard.writeText(achievementText);workspaceToast("Achievement summary copied.");}}catch(error){if(error.name!=="AbortError")workspaceToast("Sharing is not available on this device.");}});
  const noticePreview=await call("listNotices").catch(()=>({notices:[]}));
  const noticeHtml=noticePreview.notices?.length?'<section class="item"><div class="question-head"><h3> Important Notice</h3><button data-open-notices>View All</button></div>'+noticePreview.notices.slice(0,2).map(n=>'<article><b>'+esc(n.title||"School Notice")+'</b><p>'+esc(n.body||"")+'</p><small>'+dateText(n.createdAt)+'</small></article>').join("")+'</section>':'<section class="item"><h3> Important Notice</h3><p>There are no new notices yet.</p></section>';
  panel("Welcome, "+(user.displayName||"StudyMeld AI User"),'<div class="dashboard-hero ef-dashboard-hero"><div class="ef-hero-copy"><span class="eyebrow">StudyMeld AI • LEARNING WORKSPACE</span><h2>आज सीखें, कल आगे बढ़ें।</h2><p>अपना अगला learning goal चुनें। AI Tutor से doubt पूछें, Lab में concepts समझें और tests से अपनी तैयारी जाँचें।</p><div class="ef-hero-actions"><button data-goquiz>Start a Test <span aria-hidden="true">→</span></button><button class="secondary" data-goai>Ask AI Tutor</button></div></div><div class="ef-hero-art" aria-hidden="true"><span class="ef-orbit ef-orbit-one"></span><span class="ef-orbit ef-orbit-two"></span><span class="ef-hero-symbol">EF</span><span class="ef-float ef-float-top">· AI</span><span class="ef-float ef-float-bottom">✓ Learn</span></div></div><div class="ef-section-heading"><div><span class="eyebrow">YOUR OVERVIEW</span><h3>Learning at a glance</h3></div><span class="ef-live-label"><i></i> Updated from your activity</span></div><div class="grid ef-dashboard-stats"><div class="stat"><strong>'+quizSnap.size+'</strong><span>Available Quizzes</span></div><div class="stat"><strong>'+tests+'</strong><span>Tests Attempted</span></div><div class="stat"><strong>'+marks+'/'+total+'</strong><span>Marks Earned</span></div><div class="stat"><strong>'+accuracy+'%</strong><span>Accuracy</span></div><div class="stat"><strong>'+rankText+'</strong><span>Latest Quiz Rank</span></div></div><div class="ef-section-heading"><div><span class="eyebrow">QUICK ACCESS</span><h3>What would you like to do?</h3></div></div><div class="ef-action-grid"><button class="ef-action-card" data-goai><span class="ef-action-icon">·</span><span><b>AI Study Tutor</b><small>Ask questions and understand concepts</small></span><span class="ef-action-arrow">→</span></button><button class="ef-action-card" data-golab><span class="ef-action-icon"></span><span><b>Interactive Lab</b><small>Explore Science and Maths activities</small></span><span class="ef-action-arrow">→</span></button><button class="ef-action-card" data-goplan><span class="ef-action-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v18H7.5A2.5 2.5 0 0 0 5 22z"/><path d="M5 4.5V22M9 7h7M9 11h7M9 15h5"/></svg></span><span><b>Personal Study Plan</b><small>Organise your study goals</small></span><span class="ef-action-arrow">→</span></button><button class="ef-action-card" data-godoubts><span class="ef-action-icon">?</span><span><b>Ask a Doubt</b><small>Send a question to your teacher</small></span><span class="ef-action-arrow">→</span></button><button class="ef-action-card" data-gonotes><span class="ef-action-icon">▧</span><span><b>Study Notes</b><small>Open your learning material</small></span><span class="ef-action-arrow">→</span></button><button class="ef-action-card" data-goresults><span class="ef-action-icon">◷</span><span><b>Test History</b><small>Review your submitted attempts</small></span><span class="ef-action-arrow">→</span></button></div>');
  const goTo=next=>{tab=next;render()};
  const heroTitle=$("view").querySelector(".ef-hero-copy h2"),heroText=$("view").querySelector(".ef-hero-copy p"),batchAction=$("view").querySelector("[data-goquiz]");
  if(heroTitle)heroTitle.textContent="Your learning journey, one step at a time.";
  if(heroText)heroText.textContent="Open your enrolled classroom, explore free launch batches, or ask the AI Tutor to explain a concept.";
  if(batchAction)batchAction.textContent="Explore Batches";
  if(batchAction)batchAction.onclick=()=>goTo("batches");
  $("view").querySelectorAll("[data-goai]").forEach(b=>b.onclick=()=>goTo("aichat"));
  $("view").querySelector("[data-golab]").onclick=()=>goTo("learning");
  $("view").querySelector("[data-goplan]").onclick=()=>goTo("studyplan");
  $("view").querySelector("[data-godoubts]").onclick=()=>goTo("doubts");
  $("view").querySelector("[data-goresults]").onclick=()=>goTo("results");
  $("view").querySelector("[data-gonotes]").onclick=()=>goTo("notes");
  $("view").insertAdjacentHTML("beforeend",noticeHtml);
  $("view").querySelector("[data-open-notices]")?.addEventListener("click",()=>{tab="notices";render()});
}
async function quizPage(){
  const [s,profileSnap]=await Promise.all([
    getDocs(query(collection(db,"quizzes"),where("status","==","published"))),
    getDoc(doc(db,"roles",user.uid))
  ]);
  const studentClass=String(profileSnap.exists()?profileSnap.data().className||"": "").toLowerCase().replace(/^(class|कक्षा)\s*/i,"").replace(/[^\p{L}\p{N}]/gu,"");
  const activeDocs=s.docs.filter(d=>{
    const q=d.data(), published=q.publishedAt?.toMillis?.()||0;
    const release=q.resultsAt?.toMillis?.()||published+72*60*60*1000;
    const quizClass=String(q.className||"").trim();
    const generalClass=!quizClass||["all","general","All"].includes(quizClass.toLowerCase());
    const normalizedQuizClass=quizClass.toLowerCase().replace(/^(class|कक्षा)\s*/i,"").replace(/[^\p{L}\p{N}]/gu,"");
    const matchesClass=generalClass||(studentClass&&studentClass===normalizedQuizClass);
    return matchesClass&&(!release||Date.now()<release);
  });
  const cards=await Promise.all(activeDocs.map(async d=>{
    const q=d.data(), attemptSnap=await getDoc(doc(db,"quizzes",d.id,"attempts",user.uid));
    const attempt=attemptSnap.exists()?attemptSnap.data():null;
    const closeMs=q.closesAt?.toMillis?.() || (q.publishedAt?.toMillis?.()||0)+72*60*60*1000;
    const resultMs=q.resultsAt?.toMillis?.() || (q.publishedAt?.toMillis?.()||0)+72*60*60*1000;
    let action="";
    if(attempt?.status==="submitted"){
      action='<div class="quiz-status submitted"><b>✓ Attempt जमा हो चुका है</b><p>Result और Rank जारी होने में <strong data-countdown="'+resultMs+'"></strong></p><small>जारी होने का समय: '+dateText(new Date(resultMs).toISOString())+'</small></div>';
    }else if(attempt?.status==="started"){
      action='<div class="quiz-status in-progress"><b>आपका attempt जारी है</b><p>बचा हुआ समय: <strong data-countdown="'+attempt.expiresAt.toMillis()+'"></strong></p><button data-start="'+d.id+'">Continue Quiz</button></div>';
    }else if(Date.now()>=closeMs){
      action='<div class="quiz-status unavailable"><b>यह प्रश्नपत्र अब उपलब्ध नहीं है</b><p>Attempt करने की 48 घंटे की अवधि समाप्त हो गई।</p></div>';
    }else{
      action='<div class="quiz-status available"><b>अभी उपलब्ध • 48 घंटे तक</b><p>Attempt बंद होने में <strong data-countdown="'+closeMs+'"></strong></p><button data-start="'+d.id+'">Start Quiz</button></div>';
    }
    return '<article class="item quiz-window-card"><div class="question-meta"><span>'+esc(q.subject||"General")+'</span><span>'+(q.quizType==="subjective"?"SUBJECTIVE":q.quizType==="objective"?"OBJECTIVE":"MIXED TEST")+'</span><span>'+Number(q.questionCount||0)+' प्रश्न</span><span>'+Number(q.duration||0)+' मिनट</span></div><h3>'+esc(q.title)+'</h3>'+action+'</article>';
  }));
  panel("Available Quizzes",'<div class="quiz-window-banner"><span class="eyebrow">StudyMeld AI • LIMITED ATTEMPT WINDOW</span><h2>हर प्रश्नपत्र के लिए 48 घंटे</h2><p>पहले 48 घंटे में attempt करें। Result और All की Rank प्रश्नपत्र upload होने के 72 घंटे बाद खुलेंगे।</p></div>'+(cards.length?cards.join(""):"<p>No quizzes are currently available. Quizzes past the 72-hour window have been archived. Previous results are saved in My Results.</p>"));
  const tick=()=>{$("view").querySelectorAll("[data-countdown]").forEach(el=>{const ms=Number(el.dataset.countdown)-Date.now();if(ms<=0){el.textContent="अब उपलब्ध है — पेज refresh करें";return}const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),sec=Math.floor(ms%60000/1000);el.textContent=h+"घं "+m+"मि "+sec+"से"});};
  tick();clearInterval(window.quizCountdownTimer);window.quizCountdownTimer=setInterval(tick,1000);
  $("view").querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>startQuiz(b.dataset.start));
}
async function startQuiz(id){
  if(user?.isAnonymous){openLogin();msg("Sign in or create an account to take an official Quiz and receive a ranking.");return;}
  try{
    const d=await call("startQuiz",{id});
    const activeBatch=(window.studyMeldBatchContext?.list?.()||[]).find(batch=>batch.quizId===id);activeQuiz={id:id,...d,batchId:activeBatch?.key||null};answers={};
    const deadline=new Date(d.expiresAt).getTime();
    let currentQuestion=0;
    const questions=activeQuiz.questions||[];
    const bookmarkKey="StudyMeld AI-quiz-bookmarks-"+user.uid+"-"+id;
    const reviewKey="StudyMeld AI-quiz-review-"+user.uid+"-"+id;
    const readSet=key=>{try{return new Set(JSON.parse(localStorage.getItem(key)||"[]"))}catch{return new Set()}};
    const bookmarks=readSet(bookmarkKey),reviewFlags=readSet(reviewKey);
    const persistSet=(key,set)=>{try{localStorage.setItem(key,JSON.stringify([...set]))}catch{}};
    if(!questions.length)throw new Error("इस Quiz में कोई प्रश्न उपलब्ध नहीं है।");
    function draw(){
      const q=questions[currentQuestion];
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      const progress=Math.round(((currentQuestion+1)/questions.length)*100);
      const answer=answers[q.id],difficulty=String(q.difficulty||"Medium").toLowerCase();
      const answered=Object.prototype.hasOwnProperty.call(answers,q.id)&&answers[q.id]!=="";
      const questionBody=q.type==="subjective"
        ? '<label class="question-label" for="currentSubjectiveAnswer">Write your answer</label><textarea id="currentSubjectiveAnswer" class="subjective-answer" maxlength="5000" rows="7" placeholder="यहाँ अपना उत्तर लिखें">'+esc(answer||"")+'</textarea>'
        : '<div class="quiz-options">'+(Array.isArray(q.options)?q.options:[]).map((o,j)=>'<label class="option '+(answer===j?"selected":"")+'"><span class="option-index">'+String.fromCharCode(65+j)+'</span><input type="radio" name="currentQuestionOption" value="'+j+'" '+(answer===j?"checked":"")+'> <span>'+esc(o)+'</span></label>').join("")+'</div>';
      $("view").innerHTML='<section class="panel quiz-attempt-panel ef-exam-shell"><header class="ef-exam-header"><div class="ef-exam-title"><span class="eyebrow">StudyMeld AI • ONLINE EXAM</span><h2>'+esc(activeQuiz.title)+'</h2><p>'+esc(activeQuiz.subject||"Practice Test")+' · '+questions.length+' Questions</p></div><div class="ef-exam-controls"><div class="timer" id="quizClock" role="timer" aria-live="off">'+Math.floor(left/60)+':'+String(left%60).padStart(2,"0")+'</div><button id="submitQuizTop" class="success-action" type="button">Submit Quiz</button></div></header><nav class="ef-question-strip" aria-label="Question navigator">'+questions.map((item,i)=>'<button type="button" data-question-index="'+i+'" class="'+(i===currentQuestion?"active ":"")+(Object.prototype.hasOwnProperty.call(answers,item.id)&&answers[item.id]!==""?"answered ":"")+(bookmarks.has(item.id)?"bookmarked ":"")+(reviewFlags.has(item.id)?"review-flag":"")+'" aria-label="Question '+(i+1)+(Object.prototype.hasOwnProperty.call(answers,item.id)?" answered":" unanswered")+'">'+(i+1)+(Object.prototype.hasOwnProperty.call(answers,item.id)&&answers[item.id]!==""?'<i>✓</i>':"")+'</button>').join("")+'<span class="ef-strip-hint">☷ All questions</span></nav><div class="ef-exam-progress"><div class="quiz-progress-meta"><b>Question '+(currentQuestion+1)+' of '+questions.length+'</b><span>'+progress+'% completed</span></div><div class="quiz-progress-track"><i style="width:'+progress+'%"></i></div></div><article class="question quiz-single-question ef-question-card"><div class="ef-question-toolbar"><div class="question-meta"><span class="ef-difficulty '+(difficulty==="easy"?"easy":difficulty==="hard"?"hard":"medium")+'">'+esc(difficulty.toUpperCase())+'</span><span>'+(q.type==="subjective"?"SUBJECTIVE":"OBJECTIVE")+'</span><span>'+Number(q.marks||1)+' Marks</span></div><div class="ef-question-tools"><button type="button" id="bookmarkQuestion" class="ef-icon-action '+(bookmarks.has(q.id)?"is-on":"")+'" aria-pressed="'+String(bookmarks.has(q.id))+'" title="Bookmark question"> <span>'+(bookmarks.has(q.id)?"Saved":"Bookmark")+'</span></button><button type="button" id="flagQuestion" class="ef-icon-action '+(reviewFlags.has(q.id)?"is-on":"")+'" aria-pressed="'+String(reviewFlags.has(q.id))+'" title="Mark for review">⚑ <span>'+(reviewFlags.has(q.id)?"Review marked":"Mark for review")+'</span></button><button type="button" id="reportQuestion" class="ef-icon-action" title="Report question"> <span>Report</span></button></div></div><h3>'+esc(q.text)+'</h3>'+questionBody+'</article><div class="ef-answer-legend"><span><i class="legend-answered"></i> Answered</span><span><i class="legend-current"></i> Current</span><span><i class="legend-bookmark"></i> Bookmarked</span><span><i class="legend-review"></i> Review</span></div><div class="quiz-step-actions ef-exam-actions"><button id="previousQuestion" class="secondary" '+(currentQuestion===0?"disabled":"")+'>← Previous</button><span class="ef-save-state">'+(answered?"Answer saved":"Not answered yet")+'</span>'+(currentQuestion<questions.length-1?'<button id="nextQuestion" class="primary">Next Question →</button>':'<button id="submitQuiz" class="success-action">Submit Quiz</button>')+'</div><details class="quiz-question-jump ef-all-questions"><summary>View all questions</summary><div>'+questions.map((item,i)=>'<button type="button" data-question-index="'+i+'" class="'+(i===currentQuestion?"active ":"")+(Object.prototype.hasOwnProperty.call(answers,item.id)&&answers[item.id]!==""?"answered ":"")+(bookmarks.has(item.id)?"bookmarked ":"")+(reviewFlags.has(item.id)?"review-flag":"")+'">'+(i+1)+'</button>').join("")+'</div></details></section>';
      window.renderEduMath?.($("view"));
      $("view").querySelectorAll('input[name="currentQuestionOption"]').forEach(x=>x.onchange=()=>{answers[q.id]=Number(x.value);draw()});
      const area=$("currentSubjectiveAnswer");
      if(area)area.oninput=()=>{answers[q.id]=area.value;const state=$("view").querySelector(".ef-save-state");if(state)state.textContent=area.value.trim()?"Answer saved":"Not answered yet";};
      $("previousQuestion").onclick=()=>{if(currentQuestion>0){currentQuestion--;draw()}};
      $("nextQuestion")?.addEventListener("click",()=>{if(currentQuestion<questions.length-1){currentQuestion++;draw()}});
      const submit=()=>{const unanswered=questions.filter(item=>!Object.prototype.hasOwnProperty.call(answers,item.id)||answers[item.id]==="").length;if(unanswered&&!confirm(unanswered+" प्रश्नों के उत्तर बाकी हैं। क्या फिर भी Quiz Submit करना है?"))return;submitQuiz()};
      $("submitQuiz")?.addEventListener("click",submit);$("submitQuizTop")?.addEventListener("click",submit);
      $("view").querySelectorAll("[data-question-index]").forEach(b=>b.onclick=()=>{currentQuestion=Number(b.dataset.questionIndex);draw()});
      $("bookmarkQuestion").onclick=()=>{bookmarks.has(q.id)?bookmarks.delete(q.id):bookmarks.add(q.id);persistSet(bookmarkKey,bookmarks);draw()};
      $("flagQuestion").onclick=()=>{reviewFlags.has(q.id)?reviewFlags.delete(q.id):reviewFlags.add(q.id);persistSet(reviewKey,reviewFlags);draw()};
      $("reportQuestion").onclick=async()=>{const reason=prompt("इस प्रश्न में क्या समस्या है? उदाहरण: गलत उत्तर, अस्पष्ट भाषा, गलत विकल्प।");if(reason===null||!reason.trim())return;const b=$("reportQuestion");b.disabled=true;try{await call("reportQuizQuestion",{quizId:id,questionId:q.id,reason:reason.trim().slice(0,500)});alertMsg("Report भेज दी गई। धन्यवाद!");}catch(e){alertMsg("Report नहीं भेजी जा सकी: "+e.message);if($("reportQuestion"))$("reportQuestion").disabled=false;}};
    }
    draw();clearInterval(timer);
    timer=setInterval(()=>{const n=Math.max(0,Math.ceil((deadline-Date.now())/1000));if($("quizClock"))$("quizClock").textContent=Math.floor(n/60)+":"+String(n%60).padStart(2,"0");if(!n)submitQuiz()},1000);
  }catch(e){alertMsg(e.message)}
}
async function submitQuiz(){
  if(!activeQuiz||activeQuiz.submitting)return;
  clearInterval(timer);const q=activeQuiz;q.submitting=true;
  try{
    if(q.batchId){
      const result=await window.studyMeldBatchApi.submitExam({batchId:q.batchId,quizId:q.id,answers:answers});
      activeQuiz=null;
      panel("Batch Final Exam Submitted",'<div class="success-box"><h3>Your server-verified attempt has been saved.</h3><p>Score: <b>'+result.score+'/'+result.totalMarks+' ('+result.percentage+'%)</b></p><p>Attempt: <b>'+result.attemptCount+'/'+result.maxAttempts+'</b> · Remaining: '+result.attemptsRemaining+'</p><p>Best percentage: '+result.bestPercentage+'%</p>'+(result.certificateRequestId?'<p> Certificate request sent to Admin approval queue.</p>':'')+'</div>');
      return;
    }
    const r=await call("submitQuiz",{id:q.id,attemptId:q.attemptId,answers:answers});
    activeQuiz=null;
    panel("Quiz Submitted",'<div class="success-box"><h3>Your attempt has been saved.</h3><p>Result और Rank प्रश्नपत्र upload होने के 72 घंटे बाद खुलेंगे।</p><p>खुलने का समय: <b>'+dateText(r.releaseAt)+'</b></p></div>');
  }catch(e){q.submitting=false;alertMsg(e.message)}
}
window.studyMeldStartQuiz=id=>startQuiz(id);
window.studyMeldOpenResults=()=>{tab="results";render()};
window.studyMeldOpenLeaderboard=()=>{tab="leaderboard";render()};
async function leaderboardPage(){
  const s=await getDocs(query(collection(db,"quizzes"),where("status","==","published")));
  const batchRows=(window.studyMeldBatchContext?.list?.()||[]);
  panel("Objective & Subjective Rankings",'<section class="leaderboard-banner"><span class="eyebrow">STUDYMELD AI · BATCH RANKINGS</span><h2>Unified Batch Leaderboard</h2><p>Server-backed best scores across enrolled learners.</p></section>'+(batchRows.length?batchRows.map(b=>'<article class="leaderboard-quiz"><h3>'+esc(b.batchName||b.title||"Batch")+'</h3><button type="button" data-batch-rank="'+esc(b.key)+'">View Batch Rank</button><div class="leaderboard-output" id="batch-rank-'+esc(b.key)+'"></div></article>').join(""):'<p>Enroll in a batch to see its leaderboard.</p>')+'<hr><h2>Quiz Rankings</h2>'+'<div class="leaderboard-banner"><span class="eyebrow">StudyMeld AI • HALL OF FAME</span><h2>आपकी मेहनत, आपकी पहचान</h2><p>हर Quiz में अपनी रैंक और कुल प्रतिभागियों की संख्या देखें।</p></div>'+(s.empty?"<p>अभी कोई quiz नहीं है।</p>":s.docs.map(d=>'<article class="leaderboard-quiz"><div><h3>'+esc(d.data().title)+'</h3><p class="hint">'+(d.data().quizType==="subjective"?"Subjective Written Test":d.data().quizType==="objective"?"Objective MCQ Test":"Objective + Subjective Test")+'</p></div><div class="rank-actions"><button data-rank="'+d.id+'" data-rank-type="objective">Objective Rank</button><button class="secondary" data-rank="'+d.id+'" data-rank-type="subjective">Subjective Rank</button></div><div class="leaderboard-output" id="rank-'+d.id+'-objective"></div><div class="leaderboard-output" id="rank-'+d.id+'-subjective"></div></article>').join("")));
  $("view").querySelectorAll("[data-batch-rank]").forEach(button=>button.onclick=async()=>{
    const out=$("batch-rank-"+button.dataset.batchRank);out.textContent="Loading unified rank…";
    try{const result=await window.studyMeldBatchApi.leaderboard(button.dataset.batchRank);const rows=result.rows||[],analysis=result.myAnalysis;const analysisHtml=analysis?'<section class="sm-v85-mistake-analysis"><h4>Your result · '+Number(analysis.score||0)+'/'+Number(analysis.totalMarks||0)+' · '+Number(analysis.percentage||0)+'%</h4><p>Attempts used: '+Number(analysis.attemptCount||0)+' / '+Number(analysis.maxAttempts||1)+'</p>'+(analysis.mistakes||[]).map((m,i)=>'<article><b>Q'+(Number(m.questionIndex||i)+1)+'. '+esc(m.question||m.topic||"Question")+'</b><p>Your answer: '+(m.selectedAnswer===null?"Not answered":esc(m.options?.[m.selectedAnswer]??String(m.selectedAnswer)))+'</p><p>Correct answer: '+esc(m.options?.[m.correctAnswer]??String(m.correctAnswer??"—"))+'</p>'+(m.explanation?'<p>Explanation: '+esc(m.explanation)+'</p>':"")+'</article>').join("")+'</section>':'';out.innerHTML=(rows.length?'<div class="rank-table">'+rows.map(row=>'<div class="rank-row '+(row.isMe?'my-rank':'')+'"><b class="rank-number">#'+row.rank+'</b><span class="rank-name">'+esc(row.studentName)+(row.isMe?' <em>YOU</em>':'')+'</span><strong>'+row.score+'</strong><span class="rank-percent">'+row.percentage+'%</span></div>').join("")+'</div>':'<p>No final exam results yet.</p>')+analysisHtml;}catch(error){out.textContent=error.message;}
  });
  $("view").querySelectorAll("[data-rank]").forEach(b=>b.onclick=async()=>{
    const id=b.dataset.rank,type=b.dataset.rankType,out=$("rank-"+id+"-"+type);
    $("view").querySelectorAll("#rank-"+id+"-objective,#rank-"+id+"-subjective").forEach(x=>{if(x!==out)x.innerHTML=""});
    out.innerHTML='<p class="hint">'+(type==="objective"?"Objective":"Subjective")+' Rank लोड हो रही है…</p>';
    try{
      const r=await call("getLeaderboard",{id,rankingType:type});
      if(!r.released){out.innerHTML='<div class="locked-note"> '+(type==="subjective"?"Teacher अभी written answers जाँच रहे हैं। All जाँच पूरी होने और result खुलने के बाद Subjective Rank दिखाई देगी।":"Objective Rank निर्धारित समय पर खुलेगी।")+' '+(r.releaseAt?'समय: '+dateText(r.releaseAt):"")+'</div>';return}
      if(!r.rows.length){out.innerHTML='<p>No results are available yet.</p>';return}
      const medals=["1","2","3"];
      const mine=r.rows.find(x=>x.uid===user.uid);
      const rankSummary='<div class="rank-summary"><b>कुल प्रतिभागी: '+r.rows.length+'</b>'+(mine?'<span>आपकी रैंक: #'+mine.rank+' / '+r.rows.length+'</span>':'<span>आपने अभी यह Quiz Attempt नहीं किया है।</span>')+'</div>';
      out.innerHTML=rankSummary+'<h4>'+(type==="objective"?"Objective Ranking":"Subjective Ranking")+'</h4><div class="podium">'+r.rows.slice(0,3).map((x,i)=>'<div class="podium-card podium-'+(i+1)+'"><span class="medal">'+medals[i]+'</span><strong>#'+x.rank+'</strong><b>'+esc(x.name)+'</b><small>'+x.score+'/'+x.total+' Marks</small></div>').join("")+'</div><div class="rank-table">'+r.rows.map(x=>'<div class="rank-row '+(x.uid===user.uid?'my-rank':'')+'"><b class="rank-number">#'+x.rank+'</b><span class="rank-name">'+esc(x.name)+(x.uid===user.uid?' <em>YOU</em>':'')+'</span><strong>'+x.score+'/'+x.total+'</strong><span class="rank-percent">'+Math.round(x.total?x.score/x.total*100:0)+'%</span></div>').join("")+'</div>';
    }catch(e){out.textContent=e.message}
  });
}
async function resultsPage(){
  let batchResults=[];
  try{batchResults=await window.studyMeldBatchApi.myExamResults();}catch(error){console.warn("Batch results unavailable:",error.message);}
  if(batchResults.length){
    const rows=await Promise.all(batchResults.map(async x=>{
      const title=window.studyMeldBatchContext?.list?.().find(b=>b.key===x.batchId)?.batchName||x.batchTitle||"Scheduled Batch Quiz";
      if(!x.feedbackReleased)return '<article class="item"><h3>'+esc(title)+'</h3><p class="locked-note">Marks and question analysis are locked until '+dateText(x.releaseAt)+'.</p></article>';
      let rankText="Rank unavailable";
      try{const board=await window.studyMeldBatchApi.leaderboard(x.batchId);const mine=(board.rows||[]).find(row=>row.uid===user.uid);if(mine)rankText="#"+mine.rank;}catch{}
      const mistakes=Array.isArray(x.mistakes)?x.mistakes:[];
      const review=mistakes.length?'<details class="review-details"><summary>Question-by-question mistake analysis ('+mistakes.length+')</summary>'+mistakes.map((q,i)=>'<section class="review-question review-wrong"><h4>Q'+(i+1)+'. '+esc(q.question||q.prompt||"Question")+'</h4><p><b>Your answer:</b> '+esc(q.selectedAnswer??q.answer??"Not available")+'</p><p><b>Correct answer:</b> '+esc(q.correctAnswer??q.answerKey??"Not available")+'</p>'+(q.explanation?'<p>'+esc(q.explanation)+'</p>':"")+'</section>').join("")+'</details>':'<p class="hint">No item-level mistake records were returned for this attempt.</p>';
      return '<article class="result-card"><div class="result-head"><div><span class="eyebrow">STUDYMELD BATCH RESULT</span><h3>'+esc(title)+'</h3><p>'+esc(rankText)+' · '+Number(x.percentage||0)+'%</p></div><div class="score-ring"><strong>'+Number(x.score||0)+'/'+Number(x.totalMarks||0)+'</strong><small>Score</small></div></div>'+review+'</article>';
    }));
    panel("My Results",rows.join(""));
    return;
  }
  const r=await call("getMyResults");
  panel("My Results",r.results.length?r.results.map(x=>{
    if(!x.released)return '<article class="item"><h3>'+esc(x.title)+'</h3><p class="locked-note"> Result और Rank 72 घंटे बाद खुलेंगे — '+dateText(x.releaseAt)+'</p></article>';
    const correct=x.review.filter(q=>q.type!=="subjective"&&q.isCorrect).length, wrong=x.review.filter(q=>q.type!=="subjective"&&q.selectedAnswer!==null&&!q.isCorrect).length, skipped=x.review.filter(q=>q.selectedAnswer===null||q.selectedAnswer==="").length, pending=x.review.filter(q=>q.type==="subjective"&&q.awardedMarks===null).length;
    const topicMap={};x.review.forEach(q=>{const t=q.topic||"General";if(!topicMap[t])topicMap[t]={total:0,correct:0};topicMap[t].total++;if(q.isCorrect)topicMap[t].correct++});
    const topicHtml=Object.entries(topicMap).map(([t,v])=>'<div class="topic-progress"><span>'+esc(t)+'</span><b>'+v.correct+'/'+v.total+'</b><div><i style="width:'+Math.round(v.correct/v.total*100)+'%"></i></div></div>').join("");
    return '<article class="result-card"><div class="result-head"><div><span class="eyebrow">StudyMeld AI PERFORMANCE REPORT</span><h3>'+esc(x.title)+'</h3></div><div class="score-ring"><strong>'+x.score+'/'+x.total+'</strong><small>Score</small></div></div><div class="result-stats"><div><b>'+correct+'</b><span>सही</span></div><div><b>'+wrong+'</b><span>गलत</span></div><div><b>'+skipped+'</b><span>छूटे</span></div><div><b>'+pending+'</b><span>जाँच बाकी</span></div><div><b>'+Math.round(x.total?correct/x.total*100:0)+'%</b><span>Objective Accuracy</span></div></div><div class="topic-analysis"><h4>Topic-wise Performance</h4>'+topicHtml+'</div><details class="review-details"><summary>हर प्रश्न का Answer Analysis देखें</summary>'+x.review.map((q,i)=>{const subjective=q.type==="subjective";const selected=subjective?(q.selectedAnswer||"उत्तर नहीं दिया"):(q.selectedAnswer===null?"उत्तर नहीं दिया":(q.options[q.selectedAnswer]??"Invalid option"));const status=subjective?(q.awardedMarks===null?"Teacher review pending":"जाँचा गया: "+q.awardedMarks+"/"+q.marks):(q.isCorrect?"सही ✓":q.selectedAnswer===null?"छूटा":"गलत ✕");return '<section class="review-question '+(q.isCorrect?'review-correct':q.selectedAnswer===null?'review-skipped':'review-wrong')+'"><h4>Q'+(i+1)+'. '+esc(q.question)+'</h4><p class="hint">Topic: '+esc(q.topic)+' • Difficulty: '+esc(q.difficulty)+' • '+esc(q.type||"objective")+'</p><p><b>आपका उत्तर:</b> '+esc(selected)+'</p>'+(subjective?'<p><b>Model Answer:</b> '+esc(q.modelAnswer||"Teacher review")+'</p>':'<p><b>सही उत्तर:</b> '+esc(q.options[q.correctAnswer]??"")+'</p>')+'<p>'+esc(status)+'</p></section>';}).join("")+'</details></article>';
  }).join(""):'<p class="hint">अभी कोई परिणाम उपलब्ध नहीं है।</p>');
}
async function contentLibraryPage(kind,title){
  const s=await getDocs(query(collection(db,"content"),where("published","==",true)));
  let docs=s.docs.filter(d=>(d.data().type||"note")===kind);
  if(kind==="note"){
    const profileSnap=await getDoc(doc(db,"roles",user.uid)),profile=profileSnap.exists()?profileSnap.data():{};
    const className=String(profile.className||"").trim();
    const norm=v=>String(v||"").toLowerCase().replace(/^(class|कक्षा)\s*/i,"").replace(/[^\p{L}\p{N}]/gu,"");
    if(className)docs=docs.filter(d=>!d.data().className||norm(d.data().className)===norm(className));
  }
  if(kind==="pyq"){
    const profileSnap=await getDoc(doc(db,"roles",user.uid)),profile=profileSnap.exists()?profileSnap.data():{};
    const className=String(profile.className||"").trim();
    const normalizeClass=v=>String(v||"").toLowerCase().replace(/^(class|कक्षा)\s*/i,"").replace(/[^\p{L}\p{N}]/gu,"");
    docs=docs.filter(d=>normalizeClass(d.data().className)===normalizeClass(className));
    const boards=[...new Set(docs.map(d=>String(d.data().board||"")).filter(Boolean))].sort();
    const subjects=[...new Set(docs.map(d=>String(d.data().subject||"")).filter(Boolean))].sort();
    const years=[...new Set(docs.map(d=>String(d.data().year||"")).filter(Boolean))].sort((a,b)=>Number(b)-Number(a));
    let selectedYear="all",selectedBoard="all",selectedSubject="all";
    const cards=()=>docs.filter(d=>{const x=d.data();return (selectedYear==="all"||String(x.year||"")===selectedYear)&&(selectedBoard==="all"||String(x.board||"")===selectedBoard)&&(selectedSubject==="all"||String(x.subject||"")===selectedSubject)}).map(d=>{const x=d.data();return '<article class="ef-library-card"><div class="question-meta"><span>'+esc(x.board||"Board")+' • '+esc(x.subject||"General")+'</span><span>'+esc(x.year||"—")+'</span></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p>'+(x.storagePath?'<button class="secondary" data-secure-download="'+esc(d.id)+'">Open / Download</button>':'<a href="'+esc(x.url||"")+'" target="_blank" rel="noopener">Open / Download</a>')+'</article>'}).join("");
    panel(title,'<div class="ef-library-intro"><h2>Previous Year Question Papers</h2><p>Browse published papers for your class by board, subject and year.</p></div><div class="item"><b>Your Class: '+esc(className||"Not set")+'</b><div class="grid"><div><label>Board</label><select id="pyqBoardFilter"><option value="all">All Boards</option>'+boards.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("")+'</select></div><div><label>Subject</label><select id="pyqSubjectFilter"><option value="all">All Subjects</option>'+subjects.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("")+'</select></div><div><label>Year</label><select id="pyqYearFilter"><option value="all">All Years</option>'+years.map(y=>'<option value="'+esc(y)+'">'+esc(y)+'</option>').join("")+'</select></div></div></div><div id="pyqCards" class="ef-library-grid">'+(cards()||'<div class="empty-state">No published question papers are available for your class yet.</div>')+'</div>');
    const bindDownloads=()=>{$("view").querySelectorAll("[data-secure-download]").forEach(b=>b.onclick=async()=>{try{b.disabled=true;const result=await call("getContentDownload",{id:b.dataset.secureDownload});window.location.assign(result.url)}catch(e){alertMsg("Unable to open file: "+e.message)}finally{b.disabled=false}})};
    const updateFilters=()=>{selectedYear=$("pyqYearFilter").value;selectedBoard=$("pyqBoardFilter").value;selectedSubject=$("pyqSubjectFilter").value;$("pyqCards").innerHTML=cards()||'<div class="empty-state">No papers match these filters.</div>';bindDownloads()};
    $("pyqYearFilter").onchange=updateFilters;$("pyqBoardFilter").onchange=updateFilters;$("pyqSubjectFilter").onchange=updateFilters;
    bindDownloads();return;
  }
  let aiNotes=[];
  if(kind==="note"){try{const r=await call("listPublishedAiNotes"),profileSnap=await getDoc(doc(db,"roles",user.uid)),profile=profileSnap.exists()?profileSnap.data():{},className=String(profile.className||"").trim(),norm=v=>String(v||"").toLowerCase().replace(/^(class|कक्षा)\\s*/i,"").replace(/[^\\p{L}\\p{N}]/gu,"");aiNotes=(r.notes||[]).filter(n=>!className||!n.className||norm(n.className)===norm(className));}catch(e){console.warn("AI published notes:",e.message)}}
  const uploaded=docs.map(d=>{const x=d.data();return '<article class="ef-library-card"><div class="question-meta"><span>'+esc(x.subject||"General")+'</span><span>STUDY NOTES</span></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p>'+(x.storagePath?'<button class="secondary" data-secure-download="'+esc(d.id)+'">Open / Download</button>':'<a href="'+esc(x.url||"")+'" target="_blank" rel="noopener">Open / Download</a>')+'</article>'}).join("");
  const generated=aiNotes.map(n=>'<article class="ef-library-card ef-ai-published-card"><div class="question-meta"><span>'+esc(n.className)+'</span><span>AI STUDY NOTES</span></div><h3>'+esc(n.topic)+'</h3><p>'+esc(n.subject)+' • StudyMeld AI AI</p><button class="secondary" data-ai-open="'+esc(n.id)+'">Read Notes</button></article>').join("");
  panel(title,'<div class="ef-library-intro"><h2>Resources for Reading and Revision</h2><p>Read your chapter notes here.</p></div>'+(uploaded||generated?'<div class="ef-library-grid">'+uploaded+generated+'</div>':'<div class="empty-state">No resources are currently available.</div>')+'<section id="studentAiNotePreview" class="ef-student-note-preview" hidden></section>');
  $("view").querySelectorAll("[data-secure-download]").forEach(b=>b.onclick=async()=>{try{b.disabled=true;const result=await call("getContentDownload",{id:b.dataset.secureDownload});window.location.assign(result.url)}catch(e){alertMsg("Could not open file: "+e.message)}finally{b.disabled=false}});
  $("view").querySelectorAll("[data-ai-open]").forEach(b=>b.onclick=()=>{const n=aiNotes.find(x=>x.id===b.dataset.aiOpen);if(!n)return;const box=$("studentAiNotePreview");box.hidden=false;box.innerHTML='<div class="ef-note-preview-head"><div><span>'+esc(n.className)+' • '+esc(n.subject)+'</span><h2>'+esc(n.topic)+'</h2></div><button id="studentNotePdf" class="success-action">PDF / Print</button></div><div class="ai-notes-content">'+formatAiNotesContent(n.content)+'</div>'+(n.imageUrls||[]).map(url=>'<img class="ef-note-image" src="'+esc(url)+'" alt="अध्ययन चित्र">').join("");window.renderEduMath?.(box);$("studentNotePdf").onclick=()=>{const w=window.open("","_blank");if(!w)return alertMsg("Pop-up allow करें।");w.document.write('<html lang="hi"><meta charset="utf-8"><title>'+esc(n.topic)+'</title><script>window.MathJax={tex:{inlineMath:[["$","$"],["\\\\(","\\\\)"]],displayMath:[["$","$"],["\\\\[","\\\\]"]],processEscapes:true}};<\\/script><script async src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js"></script><style>body{font-family:Arial,sans-serif;line-height:1.8;padding:28px;max-width:850px;margin:auto;color:#263449}h1,h2,h3{color:#1e3a8a}p{margin:7px 0}ul,ol{padding-left:26px}@page{size:A4;margin:18mm}</style><h1>'+esc(n.topic)+'</h1><p>'+esc(n.className)+' • '+esc(n.subject)+'</p>'+formatAiNotesContent(n.content)+(n.imageUrls||[]).map(url=>'<img src="'+esc(url)+'" style="display:block;max-width:100%;max-height:650px;object-fit:contain;margin:18px auto">').join("")+'<script>onload=async()=>{await Promise.all([...document.images].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.onload=img.onerror=resolve})));try{await MathJax.typesetPromise()}catch(e){}setTimeout(()=>print(),150)}<\\/script></html>');w.document.close()};box.scrollIntoView({behavior:"smooth",block:"start"})});
}
async function notesPage(){return contentLibraryPage("note","Study Notes")}
async function pyqPage(){return contentLibraryPage("pyq","Previous Year Questions")}
async function doubtsPage(){
  const mine=await call("listDoubts");
  panel("Doubt Solving",'<div class="doubt-compose"><h3>अपना सवाल पूछें</h3><label>Subject</label><input id="doubtSubject" placeholder="For example, Science, Maths"><label>Topic (वैकल्पिक)</label><input id="doubtTopic" placeholder="Chapter / Topic"><label>Question</label><textarea id="doubtQuestion" maxlength="5000" placeholder="Describe your question…"></textarea><button id="sendDoubt">Submit Doubt</button></div><h3>मेरे सवाल</h3>'+(mine.doubts.length?mine.doubts.map(x=>'<article class="item"><div class="question-meta"><span>'+esc(x.subject)+'</span><span>'+esc(x.status)+'</span></div><h4>'+esc(x.topic||"General")+'</h4><p>'+esc(x.question)+'</p>'+(x.reply?'<div class="teacher-reply"><b>Teacher Reply</b><p>'+esc(x.reply)+'</p></div>':'<p class="hint">Teacher के जवाब का इंतज़ार है।</p>')+'</article>').join(""):'<p>अभी कोई सवाल नहीं पूछा गया है।</p>'));
  $("sendDoubt").onclick=async()=>{
    const button=$("sendDoubt"),subject=$("doubtSubject").value.trim(),topic=$("doubtTopic").value.trim(),question=$("doubtQuestion").value.trim();
    if(button.disabled)return;
    button.disabled=true;
    try{
      const requestId=window.crypto?.randomUUID?window.crypto.randomUUID():("doubt_"+Date.now()+"_"+Math.random().toString(36).slice(2));
      await call("createDoubt",{requestId,subject,topic,question});
      alertMsg("Your question has been sent to the teacher.");doubtsPage();
    }catch(e){alertMsg(e.message);button.disabled=false}
  };
}
async function teacherPage(cursor=null, quizId=null, attemptCursor=null){
  const [r,graded,students]=await Promise.all([
    call("listDoubts"),
    call("listSubjectiveSubmissions",quizId?{quizId,attemptCursor}:{cursor,limit:20,attemptLimit:25}),
    call("listTeacherStudents")
  ]);
  const uniqueDoubts=[...new Map((r.doubts||[]).map(x=>[x.id,x])).values()];
  const uniqueStudents=[...new Map((students.students||[]).map(x=>[x.uid,x])).values()];
  const orderedDoubts=[...uniqueDoubts].sort((a,b)=>(a.status==="open"?0:1)-(b.status==="open"?0:1));
  const doubtHtml=orderedDoubts.length?orderedDoubts.map(x=>'<article class="item teacher-doubt-card"><div class="question-meta"><span>'+esc(x.subject)+'</span><span class="doubt-status '+(x.status==="open"?"pending":"answered")+'">'+(x.status==="open"?"Awaiting Reply":"Replied")+'</span></div><div class="doubt-student-head"><h3>'+esc(x.studentName||"Student")+'</h3><span>'+esc(x.studentClass||"Class not available")+'</span></div><p><b>विषय:</b> '+esc(x.subject)+' • <b>टॉपिक:</b> '+esc(x.topic||"General")+'</p><div class="student-question"><b>Student Question</b><p>'+esc(x.question)+'</p></div>'+(x.reply?'<div class="teacher-reply"><b>Your Reply</b><p>'+esc(x.reply)+'</p></div>':'')+'<label>'+(x.reply?"Update Reply":"Reply to Student")+'</label><textarea data-reply="'+esc(x.id)+'" placeholder="Enter your reply">'+esc(x.reply||"")+'</textarea><button data-sendreply="'+esc(x.id)+'">'+(x.reply?"Update Reply":"Send Answer")+'</button></article>').join(""):'<div class="empty-state"><b>No student questions yet.</b><p>जैसे ही Student सवाल भेजेगा, वह यहाँ दिखाई देगा।</p></div>';
  const gradeHtml=graded.submissions.length?graded.submissions.map(x=>'<article class="item"><div class="question-meta"><span>'+esc(x.subject||"General")+'</span><span>'+esc(x.topic||"")+'</span></div><h3>'+esc(x.studentName)+' • '+esc(x.quizTitle)+'</h3>'+x.questions.map(q=>{const key=esc(x.quizId)+'|'+esc(x.uid)+'|'+esc(q.questionId)+'|'+q.maxMarks;return '<div class="review-question"><b>'+esc(q.question)+'</b><p><b>Student Answer:</b> '+esc(q.studentAnswer)+'</p><p class="hint">Maximum Marks: '+q.maxMarks+(q.graded?' • पहले दिए गए Marks: '+q.awardedMarks:' • अभी जाँचा नहीं गया')+'</p>'+(q.modelAnswer?'<details><summary>Model answer देखें</summary><p>'+esc(q.modelAnswer)+'</p></details>':'')+'<label>'+(q.graded?"Update Award Marks":"Award Marks")+'</label><input type="number" min="0" max="'+q.maxMarks+'" step="0.5" value="'+(q.graded?q.awardedMarks:"")+'" data-grade="'+key+'"><label>Teacher Feedback (वैकल्पिक)</label><textarea rows="2" data-feedback="'+key+'" placeholder="Student के लिए feedback">'+esc(q.feedback||"")+'</textarea><button data-savegrade="'+key+'">'+(q.graded?"Update Grade":"Save Grade")+'</button></div>'}).join("")+(x.hasMoreAttempts&&x.quizId?'<button class="secondary" data-more-attempts="'+esc(x.quizId)+'" data-attempt-cursor="'+esc(x.attemptCursor||"")+'">View Next Attempts →</button>':"")+'</article>').join(""):'<p>इस पेज पर अभी कोई subjective answer नहीं है।</p>';
  panel(role==="superadmin"?"Teacher Workspace":"Teacher Dashboard",'<div class="dashboard-hero"><span class="eyebrow">StudyMeld AI • TEACHER WORKSPACE</span><h2>Student Doubt & Answer Desk</h2><p>Subject के अनुसार लिखित उत्तर Check। पहले जाँचे गए उत्तरों के marks और feedback भी अपडेट कर सकते हैं।</p></div><div class="grid"><div class="stat"><strong>'+uniqueDoubts.length+'</strong><span>Student Doubts</span></div><div class="stat"><strong>'+uniqueDoubts.filter(x=>x.status==="open").length+'</strong><span>Pending Replies</span></div><div class="stat"><strong>'+graded.submissions.reduce((n,x)=>n+x.questions.length,0)+'</strong><span>Answers on This Page</span></div></div><h3>Student Roster</h3><div class="student-roster">'+(uniqueStudents.length?uniqueStudents.map(x=>'<div class="admin-row"><span>'+esc(x.displayName||"Student")+' <b>'+esc(x.className||"Class not provided")+'</b></span><small>'+esc(x.email)+'</small></div>').join(""):'<p>No students yet.</p>')+'</div><h3>Student Doubts — यहाँ जवाब दें</h3>'+doubtHtml+'<h3>Subjective Answer Review</h3>'+gradeHtml+(graded.hasMoreQuizzes&&graded.quizCursor?'<button id="nextTeacherQuizPage" class="secondary">View Next Quizzes →</button>':"")+(quizId&&graded.hasMoreAttempts&&graded.attemptCursor?'<button id="nextTeacherAttemptPage" class="secondary">View Next Student Attempts →</button>':""));
  $("view").querySelectorAll("[data-sendreply]").forEach(b=>b.onclick=async()=>{try{const id=b.dataset.sendreply;await call("replyDoubt",{id,reply:$("view").querySelector('[data-reply="'+id+'"]').value.trim()});alertMsg("Reply sent.");teacherPage()}catch(e){alertMsg(e.message)}});
  $("view").querySelectorAll("[data-savegrade]").forEach(b=>b.onclick=async()=>{try{const [qid,uid,qid2,max]=b.dataset.savegrade.split("|");const marks=Number($("view").querySelector('[data-grade="'+b.dataset.savegrade+'"]').value),feedback=$("view").querySelector('[data-feedback="'+b.dataset.savegrade+'"]').value;if(!Number.isFinite(marks)||marks<0||marks>Number(max))throw Error("Enter marks within the allowed range.");const result=await call("gradeSubjective",{quizId:qid,uid,questionId:qid2,marks,feedback});alertMsg(result.updated?"Previous marks and feedback have been updated.":"Marks saved.");teacherPage()}catch(e){alertMsg(e.message)}});
  const next=$("nextTeacherQuizPage");if(next)next.onclick=()=>teacherPage(graded.quizCursor);
  const more=$("nextTeacherAttemptPage");if(more)more.onclick=()=>teacherPage(null,quizId,graded.attemptCursor);
  $("view").querySelectorAll("[data-more-attempts]").forEach(b=>b.onclick=()=>teacherPage(null,b.dataset.moreAttempts,b.dataset.attemptCursor));
}
async function plannerPage(){
  const ref=doc(db,"users",user.uid,"private","planner"),s=await getDoc(ref),d=s.exists()?s.data():{};
  panel("Study Routine",'<label>My Aim</label><textarea id="aim">'+esc(d.aim)+'</textarea><label>Study Routine</label><textarea id="routine">'+esc(d.routine)+'</textarea><label>Main Goal for Today</label><textarea id="mainTarget">'+esc(d.target)+'</textarea><button id="saveRoutine">Save Routine</button>');
  $("saveRoutine").onclick=async()=>{await setDoc(ref,{aim:$("aim").value,routine:$("routine").value,target:$("mainTarget").value,updatedAt:serverTimestamp()});alertMsg("Study routine saved.")};
}
async function tasksPage(){
  const ref=collection(db,"users",user.uid,"tasks"),s=await getDocs(ref);
  panel("Daily Targets",'<div class="inline-form"><input id="newTask" placeholder="Today&#39;s goal"><button id="addTask">Add</button></div>'+(s.empty?"<p>No goals yet.</p>":s.docs.map(d=>'<label class="task-row"><input type="checkbox" data-task="'+d.id+'" '+(d.data().done?"checked":"")+'> <span class="'+(d.data().done?"done":"")+'">'+esc(d.data().text)+'</span></label>').join("")));
  $("addTask").onclick=async()=>{const t=$("newTask").value.trim();if(!t)return alertMsg("Enter a goal first.");await addDoc(ref,{text:t,done:false,createdAt:serverTimestamp()});tasksPage()};
  $("view").querySelectorAll("[data-task]").forEach(x=>x.onchange=async()=>{await updateDoc(doc(ref,x.dataset.task),{done:x.checked});x.nextElementSibling.classList.toggle("done",x.checked)});
}
async function cardsPage(){
  const ref=collection(db,"users",user.uid,"flashcards"),snap=await getDocs(ref);
  const cards=snap.docs.map(d=>({id:d.id,...d.data()}));
  const due=cards.filter(c=>{const t=c.nextReviewAt?.toDate?c.nextReviewAt.toDate().getTime():c.nextReviewAt?new Date(c.nextReviewAt).getTime():0;return !t||t<=Date.now();}).sort((a,b)=>(a.nextReviewAt?.toMillis?.()||0)-(b.nextReviewAt?.toMillis?.()||0));
  const current=due[0],upcoming=cards.filter(c=>!due.some(d=>d.id===c.id)).length;
  panel("Flashcards & Spaced Review",'<div class="ef-library-intro"><h3>Remember more with spaced review</h3><p>Review due cards, then schedule them again based on how well you remembered the answer.</p></div><div class="grid"><div class="stat"><strong>'+cards.length+'</strong><span>Total Cards</span></div><div class="stat"><strong>'+due.length+'</strong><span>Due Today</span></div><div class="stat"><strong>'+upcoming+'</strong><span>Scheduled</span></div></div><section class="item"><h3>Create a Flashcard</h3><label for="front">Question / Front</label><input id="front" maxlength="500" placeholder="Question or key concept"><label for="back">Answer / Back</label><textarea id="back" maxlength="2500" placeholder="Answer, definition or formula"></textarea><button id="saveCard" class="primary" type="button">Save Flashcard</button></section>'+(current?'<section class="ef-srs-card"><span class="eyebrow">CARD '+(due.length)+' DUE</span><h3>'+esc(current.front)+'</h3><details id="srsAnswer"><summary>Reveal Answer</summary><p>'+esc(current.back)+'</p></details><p class="hint">How well did you remember it?</p><div class="ef-srs-rating"><button data-srs="again" class="secondary" type="button">Again</button><button data-srs="hard" class="secondary" type="button">Hard</button><button data-srs="good" class="primary" type="button">Good</button><button data-srs="easy" class="success-action" type="button">Easy</button></div></section>':'<section class="item"><h3>All caught up!</h3><p>No cards are due right now. Add a card or come back when your next review is scheduled.</p></section>')+(cards.length?'<section class="item"><h3>Your Flashcards</h3>'+cards.map(c=>'<article class="ef-srs-list-row"><b>'+esc(c.front)+'</b><details><summary>Answer</summary><p>'+esc(c.back)+'</p></details><small>'+(c.nextReviewAt?.toDate?dateText(c.nextReviewAt.toDate()):"Due for first review")+'</small></article>').join("")+'</section>':''));
  $("saveCard").onclick=async()=>{const f=$("front").value.trim(),b=$("back").value.trim();if(!f||!b)return alertMsg("Enter both a question and an answer.");await addDoc(ref,{front:f,back:b,createdAt:serverTimestamp(),intervalDays:0,nextReviewAt:null});cardsPage();};
  if(current)$("view").querySelectorAll("[data-srs]").forEach(b=>b.onclick=async()=>{
    const rating=b.dataset.srs,old=Math.max(0,Number(current.intervalDays)||0);
    const days=rating==="again"?0:rating==="hard"?Math.max(1,old?old*1.2:1):rating==="good"?Math.max(2,old?old*2:2):Math.max(4,old?old*3:4);
    const next=rating==="again"?Date.now()+10*60*1000:Date.now()+days*24*60*60*1000;
    b.disabled=true;
    await updateDoc(doc(ref,current.id),{intervalDays:days,lastReviewedAt:serverTimestamp(),nextReviewAt:new Date(next),lastRating:rating});
    cardsPage();
  });
}
async function textbookQrPage(){
 panel("Textbook QR Scanner",'<div class="ef-library-intro"><h3>Scan a textbook QR code</h3><p>Read the QR code printed in your textbook and inspect its linked resource. Camera access is used only while scanning.</p></div><section class="item ef-qr-card"><div class="ef-qr-video-wrap"><video id="qrCameraVideo" playsinline muted hidden></video><div id="qrCameraPlaceholder" class="ef-qr-placeholder"><span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></span><b>Textbook QR Reader</b><small>Start camera or paste the QR value manually.</small></div></div><div class="ef-qr-actions"><button id="startQrCamera" class="primary" type="button">Start Camera</button><button id="stopQrCamera" class="secondary" type="button" disabled>Stop Camera</button></div><label for="qrManualValue">QR code value or resource URL</label><input id="qrManualValue" maxlength="2000" placeholder="Paste QR code text or link"><button id="decodeQrManual" class="secondary" type="button">Read QR Value</button><div id="qrReaderStatus" class="hint" role="status"></div><section id="qrDecodedPanel" class="ef-qr-result" hidden><b>QR code detected</b><p id="qrDecodedText"></p><div class="ef-qr-actions"><button id="copyQrValue" class="secondary" type="button">Copy QR value</button><button id="openQrResource" class="primary" type="button" hidden>Open HTTPS link</button></div></section></section>');
 const video=$("qrCameraVideo"),status=$("qrReaderStatus"),placeholder=$("qrCameraPlaceholder");
 let stream=null,detector=null,active=false,frame=0;
 const stop=()=>{active=false;if(frame)cancelAnimationFrame(frame);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;video.hidden=true;placeholder.hidden=false;$("startQrCamera").disabled=false;$("stopQrCamera").disabled=true;};
 activeQrStop=stop;
 const showValue=value=>{
  const text=String(value||"").trim();if(!text)return;
  $("qrDecodedPanel").hidden=false;$("qrDecodedText").textContent=text;$("qrManualValue").value=text;
  let safeUrl=null;try{const u=new URL(text);if(u.protocol==="https:")safeUrl=u.href;}catch{}
  const open=$("openQrResource");open.hidden=!safeUrl;open.onclick=()=>{if(safeUrl)window.open(safeUrl,"_blank","noopener,noreferrer");};
  $("copyQrValue").onclick=async()=>{try{await navigator.clipboard.writeText(text);status.textContent="QR value copied."}catch{status.textContent="Copy is unavailable in this browser."}};
  status.textContent=safeUrl?"QR detected. Check the link before opening it.":"QR text detected. It may be a content code rather than a direct URL.";
  stop();
 };
 $("decodeQrManual").onclick=()=>showValue($("qrManualValue").value);
 $("startQrCamera").onclick=async()=>{
  if(!("BarcodeDetector" in window)){status.textContent="Built-in QR scanning is not supported in this browser. Use your phone's QR reader and paste the value here.";return;}
  try{
   detector=new BarcodeDetector({formats:["qr_code"]});
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
   video.srcObject=stream;video.hidden=false;placeholder.hidden=true;await video.play();active=true;$("startQrCamera").disabled=true;$("stopQrCamera").disabled=false;status.textContent="Camera active. Hold the QR code steady in view.";
   const scan=async()=>{if(!active)return;try{const codes=await detector.detect(video);if(codes.length&&codes[0].rawValue){showValue(codes[0].rawValue);return;}}catch{}frame=requestAnimationFrame(scan);};scan();
  }catch{stop();status.textContent="Camera permission or camera access failed. Paste the QR value manually.";}
 };
 $("stopQrCamera").onclick=()=>{stop();activeQrStop=null;};
}

window.studyMeldOpenBatchEditor=key=>{window.studyMeldEditBatchKey=String(key||'');tab='admin';render();setTimeout(()=>{const card=Array.from(document.querySelectorAll('[data-editor]')).find(x=>x.dataset.editor===String(key||''));card?.scrollIntoView({behavior:'smooth',block:'center'});},80);};
async function certificateStudioPage(){
 if(!window.studyMeldIsManagerRole?.())return;
 const batches=(window.studyMeldBatchCatalog?.list?.()||[]).filter(b=>b.type!=="school-board");
 panel("Certificate Studio & Approvals",'<section class="sm-v101-cert-studio"><header><span class="sm-classroom-kicker">SKILL CERTIFICATION · VERIFIED REVIEW</span><h2>Certificate Studio</h2><p>Templates are configured per skill batch. Approval is blocked until lessons, practical work, viva and final-exam requirements are verified on the server.</p></header><h3>Batch Certificate Templates</h3><div id="smV101BatchTemplates">'+(batches.length?batches.map(b=>'<article class="sm-v101-template-card" data-v101-batch="'+esc(b.key)+'"><div><b>'+esc(b.batchName||b.title||"Skill batch")+'</b><small>Allow Certificate: '+(b.certificateEligible===true?"Yes":"No")+'</small></div>'+(b.certificateEligible===true?'<label>Certificate Template Upload<input type="file" accept="image/png,image/jpeg,image/webp" data-v101-template="'+esc(b.key)+'"></label><small>'+(b.certificateTemplate?.name?"Current template: "+esc(b.certificateTemplate.name):"No batch template uploaded")+'</small><p data-v101-template-status role="status"></p>':'<p class="sm-v101-muted">Certificate is disabled. Enable Allow Certificate in Manage Batches &amp; Schedule to upload a template.</p>')+'</article>').join(""):'<p>No skill batches found.</p>')+'</div><h3>Certificate Approval Queue</h3><p class="sm-v101-muted">Review each submitted practical and viva response before approving a certificate.</p><div id="smV101ApprovalQueue" aria-live="polite">Loading approval requests…</div></section>');
 const templateRoot=$("smV101BatchTemplates"),queue=$("smV101ApprovalQueue");
 templateRoot?.querySelectorAll("[data-v101-template]").forEach(input=>input.addEventListener("change",async()=>{
  const file=input.files?.[0],card=input.closest("[data-v101-batch]"),status=card?.querySelector("[data-v101-template-status]");if(!file)return;
  if(file.size>3*1024*1024){status.textContent="Template 3 MB से छोटी रखें।";return;}
  input.disabled=true;status.textContent="Uploading template securely…";
  try{const storage=await uploadContentFile("batch-certificate-"+input.dataset.v101Template,file),item=batches.find(x=>x.key===input.dataset.v101Template);if(!item)throw Error("Batch not found.");
   const full=await window.studyMeldBatchApi.getBatch(input.dataset.v101Template);
   const saved=await window.studyMeldBatchCatalog.save({...full,certificateTemplate:{name:file.name,storagePath:storage}});
   if(saved?.localOnly)throw Error("Server unavailable; template was not saved to the shared batch.");
   status.textContent="Template saved to this batch.";
  }catch(error){status.textContent=error.message;}finally{input.disabled=false;}
 }));
 const refresh=async()=>{
  queue.textContent="Loading approval requests…";
  try{
   const data=await window.studyMeldBatchApi.certificateRequests(),requests=data.requests||[];
   if(!requests.length){queue.innerHTML='<p class="sm-v101-muted">No certificate requests yet. Eligible learners appear here after scoring at least 75%.</p>';return;}
   queue.innerHTML=requests.map(r=>{
    const p=r.progress||{},e=r.exam||{},eligible=p.allLessonsComplete&&p.practicalStatus==="passed"&&p.vivaStatus==="passed"&&Number(e.bestPercentage)>=75&&Number(e.attemptCount)>0&&Number(e.attemptCount)<=2,submitted=r.submissions||{};
    return '<article class="sm-v101-approval-card"><div class="sm-v101-approval-head"><div><b>'+esc(r.studentName||"Student")+'</b><small>'+esc(r.batchTitle||r.batchId)+' · '+esc(r.id)+'</small></div><span>'+esc(r.status||"pending")+'</span></div><div class="sm-v101-check-grid"><span>Lessons: <b>'+(p.completedLessonCount||0)+' / '+(p.lessonCount||0)+'</b></span><span>Practical: <b>'+esc(p.practicalStatus||"not_submitted")+'</b></span><span>Concept viva: <b>'+esc(p.vivaStatus||"not_submitted")+'</b></span><span>Final exam: <b>'+Number(e.bestPercentage||r.percentage||0)+'%</b></span><span>Attempts: <b>'+Number(e.attemptCount||r.attemptCount||0)+'/2</b></span></div>'+(submitted.practical?'<details><summary>Review practical submission</summary><p>'+esc(submitted.practical.slice(0,1400))+'</p></details>':'<p class="sm-v101-muted">Practical submission not received.</p>')+(submitted.viva?'<details><summary>Review concept viva answer</summary><p>'+esc(submitted.viva.slice(0,1400))+'</p></details>':'<p class="sm-v101-muted">Concept viva answer not received.</p>')+'<div class="sm-v101-approval-actions">'+(submitted.practical&&p.practicalStatus!=="passed"?'<button data-assess="practical" data-id="'+esc(r.id)+'">Mark Practical Passed</button>':'')+(submitted.viva&&p.vivaStatus!=="passed"?'<button data-assess="viva" data-id="'+esc(r.id)+'">Mark Viva Passed</button>':'')+'<button data-decision="approved" data-id="'+esc(r.id)+'" '+(eligible&&["pending","pending_admin_approval"].includes(r.status)?"":"disabled")+'>Approve &amp; Issue Certificate</button><button data-decision="declined" data-id="'+esc(r.id)+'" '+(["pending","pending_admin_approval"].includes(r.status)?"":"disabled")+'>Decline</button></div><p class="sm-v101-muted">'+(eligible?"All server-verified requirements are satisfied.":"Approval locked until every requirement is passed.")+'</p></article>';
   }).join("");
   queue.querySelectorAll("[data-assess]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{await window.studyMeldBatchApi.reviewAssessment(button.dataset.id,{[button.dataset.assess+"Status"]:"passed"});await refresh();}catch(error){alertMsg(error.message);button.disabled=false;}});
   queue.querySelectorAll("[data-decision]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{const result=await window.studyMeldBatchApi.decideCertificate(button.dataset.id,button.dataset.decision);if(result.verificationId)alertMsg("Certificate issued: "+result.verificationId);await refresh();}catch(error){alertMsg(error.message);button.disabled=false;}});
  }catch(error){queue.textContent="Approval queue unavailable: "+error.message;}
 };
 await refresh();
}
async function adminPage(){
 if(!["admin","superadmin","headteacher"].includes(String(role||"").toLowerCase()))return;
 const catalog=window.studyMeldBatchCatalog?.list?.()||[];
 panel("Admin Control Center",'<div class="sm-v76-admin-grid"><section class="sm-v76-admin-panel"><span class="sm-classroom-kicker">PEOPLE &amp; ACCESS</span><h2>Add &amp; Manage Admins / Teachers</h2><p>Assign an existing registered account as an administrator or teacher.</p><label>Email address</label><input id="v76StaffEmail" type="email" placeholder="teacher@example.com"><label>Role</label><select id="v76StaffRole"><option value="teacher">Teacher</option><option value="admin">Admin</option></select><label>Subjects (teacher)</label><input id="v76StaffSubjects" placeholder="Maths, Science"><label>Classes (teacher)</label><input id="v76StaffClasses" placeholder="Class 9, Class 10"><button id="v76AssignStaff" class="sm-classroom-primary">Assign Role</button><div id="v76StaffStatus" role="status"></div><h3>Current Admin / Teacher Roster</h3><button id="v76RefreshStaff" class="sm-classroom-secondary">Refresh Roster</button><div id="v76StaffRoster">Loading…</div></section><section class="sm-v76-admin-panel"><span class="sm-classroom-kicker">CATALOG &amp; CERTIFICATES</span><h2>Published Batches &amp; Certificate Studio</h2><p>Edit catalog details, schedule, pricing and recipient criteria. Changes sync to the shared Firestore catalog when the API is available.</p><button id="v76AdminAddBatch" class="sm-classroom-primary">＋ Add Batch</button><div id="v76AdminCatalog"></div></section></div><section class="sm-v80-cert-studio"><span class="sm-classroom-kicker">CERTIFICATE DESIGN &amp; REVIEW</span><h2> Certificate Approval Center</h2><p>Upload a shared certificate template, then review verified learners who scored at least 75% within two attempts.</p><label for="smV80CertificateTemplate">Upload certificate template / seal (PNG, JPG, SVG)</label><input id="smV80CertificateTemplate" type="file" accept="image/png,image/jpeg,image/svg+xml"><div id="smV80CertificateTemplatePreview" class="sm-v80-template-preview">Blank certificate template — upload a design to preview it.</div><p id="smV80CertificateTemplateStatus" role="status"></p><div class="sm-v80-approval-placeholder"><h3>Approval Queue</h3><div id="smV81CertificateQueue" aria-live="polite">Loading shared approval requests…</div><ul><li>Eligibility target: at least 75% on the linked final exam.</li><li>Maximum attempts: 2, enforced by the server.</li><li>Certificate issuance: Admin approval required.</li></ul></div></section>');
 const roster=$("v76StaffRoster"),status=$("v76StaffStatus"),catalogBox=$("v76AdminCatalog");
 const renderCatalog=()=>{const items=window.studyMeldBatchCatalog?.list?.()||[];catalogBox.innerHTML=items.length?items.map((b,i)=>'<article class="sm-v76-editor" data-editor="'+esc(b.key)+'"><h3>'+esc(b.batchName||b.title||"Untitled Batch")+'</h3><button type="button" class="sm-classroom-secondary" data-open-editor="'+esc(b.key)+'">Edit / Schedule</button><label>Title</label><input data-field="batchName" value="'+esc(b.batchName||b.title||"")+'"><label>Track</label><input data-field="track" value="'+esc(b.track||"")+'"><label>Board</label><input data-field="board" value="'+esc(b.board||"")+'"><label>Class / Level</label><input data-field="className" value="'+esc(b.className||b.level||"")+'"><label>Subject / Skill</label><input data-field="subject" value="'+esc(b.subject||b.skill||"")+'"><label>Teaching Medium</label><input data-field="medium" value="'+esc(b.medium||b.language||"Hindi")+'"><label>Thumbnail Image URL (optional)</label><input data-field="thumbnailUrl" value="'+esc(b.thumbnail||b.thumbnailUrl||"")+'"><label> Upload Thumbnail from Device</label><input type="file" accept="image/png,image/jpeg,image/webp" data-batch-thumbnail-file><div class="sm-v76-thumb" data-thumb-preview style="background-image:url(&quot;'+esc(getBatchThumbnailUrl(b))+'&quot;)"></div><p class="sm-batch-upload-status" role="status"></p><label>Start Date</label><input type="date" data-field="startDate" value="'+esc(b.startDate||"")+'"><label>Start Date &amp; Time</label><input type="datetime-local" data-field="startAt" value="'+(b.startAt?new Date(b.startAt).toISOString().slice(0,16):"")+'"><label>Description</label><textarea data-field="description">'+esc(b.description||"")+'</textarea><label>Price (₹)</label><input type="number" min="0" data-field="price" value="'+Number(b.price||0)+'"><label>Linked Published Quiz ID</label><input data-field="quizId" value="'+esc(b.quizId||"")+'"><label>Batch Mode</label><select data-field="batchMode"><option value="subject" '+(b.batchMode!=="scheduled-quiz"?"selected":"")+'>Subject Preparation Batch</option><option value="scheduled-quiz" '+(b.batchMode==="scheduled-quiz"?"selected":"")+'>Scheduled Quiz Batch (48-Hour Window)</option></select><label>Scheduled Quiz Start</label><input type="datetime-local" data-field="quizStartAt" value="'+(b.quizStartAt?new Date(b.quizStartAt).toISOString().slice(0,16):"")+'"><label>Quiz Duration (minutes)</label><input type="number" min="1" max="600" data-field="quizDuration" value="'+Number(b.quizDuration||30)+'"><label>Certificate eligibility</label><select data-field="certificateEligible"><option value="true" '+(b.certificateEligible!==false?"selected":"")+'>Eligible</option><option value="false" '+(b.certificateEligible===false?"selected":"")+'>Exam Prep Only</option></select><p><label>Exact recipient criteria</label><textarea data-field="certificateCriteria">'+esc(b.certificateCriteria||"Verified learner; required lessons, practical work and concept viva completed; final assessment passed; admin approval.")+'</textarea><p>Certificate recipient criteria are configurable per batch.</p><div class="sm-certificate-preview"><b>STUDYMELD AI</b><h3>Certificate of Completion</h3><p>'+esc(b.batchName||b.title||"Batch Title")+'</p><strong>Developed by Faij Raja</strong></div><label>Structured Curriculum JSON (batch.syllabus)</label><textarea data-field="syllabusJson" rows="8">'+esc(JSON.stringify(b.syllabus||{modules:[]},null,2))+'</textarea><button type="button" class="sm-classroom-secondary" data-load-syllabus-review="'+esc(b.key)+'">Load Syllabus for Review</button><button type="button" class="sm-classroom-secondary" data-approve-syllabus="'+esc(b.key)+'" disabled>Approve Reviewed Syllabus</button><p class="sm-batch-upload-status" data-syllabus-review-status role="status">Generated syllabuses require admin review before students can see them.</p><button type="button" class="sm-classroom-secondary" data-generate-editor-syllabus="'+esc(b.key)+'">· Generate / Replace Curriculum</button><button class="sm-classroom-primary" data-save-editor="'+esc(b.key)+'">Save Changes</button></article>').join(""):'<p>No batches created yet. Use Add Batch to publish your first Exam Preparation or Skill Course batch.</p>';catalogBox.querySelectorAll("[data-open-editor]").forEach(button=>button.onclick=()=>window.studyMeldOpenBatchEditor?.(button.dataset.openEditor));catalogBox.querySelectorAll("[data-field=thumbnailUrl]").forEach(input=>input.addEventListener("input",()=>{const card=input.closest(".sm-v76-editor"),preview=card?.querySelector("[data-thumb-preview]");if(preview)preview.style.backgroundImage="url("+JSON.stringify(input.value||getBatchThumbnailUrl(items.find(x=>x.key===card?.dataset.editor)||{}))+")";}));
 catalogBox.querySelectorAll("[data-batch-thumbnail-file]").forEach(input=>input.addEventListener("change",async()=>{const card=input.closest(".sm-v76-editor"),url=card?.querySelector('[data-field="thumbnailUrl"]'),preview=card?.querySelector("[data-thumb-preview]"),status=card?.querySelector("[data-syllabus-review-status]")||card?.querySelector(".sm-batch-upload-status");try{if(!input.files?.[0])return;status.textContent="Compressing image…";const data=await window.studyMeldCompressBatchImage(input.files[0]);url.value=data;preview.style.backgroundImage="url("+JSON.stringify(data)+")";status.textContent="Preview ready. Click Save Changes to publish.";}catch(error){status.textContent=error.message;}}));catalogBox.querySelectorAll("[data-field=batchName]").forEach(input=>input.addEventListener("input",()=>{const preview=input.closest(".sm-v76-editor")?.querySelector(".sm-certificate-preview p");if(preview)preview.textContent=input.value;}));catalogBox.querySelectorAll("[data-generate-editor-syllabus]").forEach(button=>button.onclick=async()=>{const card=button.closest("[data-editor]"),item=items.find(x=>x.key===button.dataset.generateEditorSyllabus);if(!item)return;const subject=item.subject||item.skill||item.batchName||item.title||"Course",box=card.querySelector('[data-field="syllabusJson"]'),status=document.createElement("p");button.disabled=true;button.after(status);status.textContent="AI curriculum तैयार कर रहा है…";try{const context={track:item.track,board:item.board,classOrLevel:item.className||item.level,subject,medium:item.medium||item.language||"Hindi"};const r=await call("aiTutorChat",{className:context.classOrLevel,subject,topic:"Structured curriculum",question:"Return JSON {modules:[{title,chapters:[{title,concept,diagramDescription,practiceTask,quiz:[{question,options:[A,B,C,D],answer:0,explanation}]}]}]}. Create ordered modules and 2-4 chapters each; two MCQs per chapter. Context "+JSON.stringify(context)+". Respond in "+context.medium+"."});const raw=String(r.answer||"");let syllabus;try{syllabus=JSON.parse(raw)}catch{const i=raw.indexOf("{"),j=raw.lastIndexOf("}");syllabus=JSON.parse(raw.slice(i,j+1));}if(!Array.isArray(syllabus.modules)||!syllabus.modules.length)throw Error("No modules returned.");box.value=JSON.stringify(syllabus,null,2);status.textContent="Curriculum ready. Click Save Changes to publish it.";}catch(error){status.textContent=error.message;}finally{button.disabled=false;}});catalogBox.querySelectorAll("[data-load-syllabus-review]").forEach(button=>button.onclick=async()=>{
  const card=button.closest("[data-editor]"),box=card?.querySelector('[data-field="syllabusJson"]'),status=card?.querySelector("[data-syllabus-review-status]"),approve=card?.querySelector("[data-approve-syllabus]");
  button.disabled=true;if(status)status.textContent="Loading the server-side syllabus for review…";
  try{const batch=await window.studyMeldBatchApi.getBatch(button.dataset.loadSyllabusReview),syllabus=batch.syllabus;if(!syllabus||!Array.isArray(syllabus.modules)||!syllabus.modules.length)throw Error("This batch has no generated syllabus to review.");box.value=JSON.stringify(syllabus,null,2);box.readOnly=true;card.dataset.syllabusReviewStatus=String(syllabus.contentStatus||"");if(status)status.textContent="Review status: "+(syllabus.contentStatus||"custom syllabus")+". Review the full syllabus above before approving.";if(approve){approve.disabled=syllabus.contentStatus!=="admin-review-required";approve.textContent=syllabus.contentStatus==="admin-review-required"?"Approve Reviewed Syllabus":syllabus.contentStatus==="approved"?"Already Approved":"No Approval Required";}
  }catch(error){if(status)status.textContent="Unable to load syllabus: "+error.message;}finally{button.disabled=false;}
 });
 catalogBox.querySelectorAll("[data-approve-syllabus]").forEach(button=>button.onclick=async()=>{
  const card=button.closest("[data-editor]"),status=card?.querySelector("[data-syllabus-review-status]");
  if(card?.dataset.syllabusReviewStatus!=="admin-review-required"){if(status)status.textContent="Load and review the pending syllabus before approval.";return;}
  if(!confirm("Approve this reviewed syllabus and make it visible to enrolled students?"))return;
  button.disabled=true;if(status)status.textContent="Saving admin approval…";
  try{await window.studyMeldBatchApi.approveSyllabus(button.dataset.approveSyllabus);if(status)status.textContent="Approved. The syllabus is now eligible to appear in the student batch catalog.";await window.studyMeldBatchCatalog.refresh();renderCatalog();}
  catch(error){if(status)status.textContent="Approval failed: "+error.message;button.disabled=false;}
 });
catalogBox.querySelectorAll("[data-save-editor]").forEach(button=>button.onclick=async()=>{const card=button.closest("[data-editor]"),item={...items.find(x=>x.key===button.dataset.saveEditor)},status=card?.querySelector(".sm-batch-upload-status");button.disabled=true;try{card.querySelectorAll("[data-field]").forEach(input=>{item[input.dataset.field]=input.dataset.field==="price"||input.dataset.field==="quizDuration"?Number(input.value):input.dataset.field==="quizStartAt"?(input.value?new Date(input.value).getTime():null):input.dataset.field==="startAt"?(input.value?new Date(input.value).toISOString():null):input.dataset.field==="certificateEligible"?input.value==="true":input.dataset.field==="syllabusJson"?JSON.parse(input.value||'{"modules":[]}'):input.value;});if(item.startAt){const date=new Date(item.startAt);if(!Number.isNaN(date.getTime()))item.startDate=date.toISOString().slice(0,10);}else if(item.startDate){item.startAt=new Date(item.startDate+"T00:00:00").toISOString();}const saved=await window.studyMeldBatchCatalog.save(item);if(status)status.textContent=saved.localOnly?"Saved only in this browser; central API unavailable.":"Batch updated in the shared catalog.";renderCatalog();}catch(error){if(status)status.textContent=error instanceof SyntaxError?"Invalid syllabus JSON. Fix the JSON syntax before saving.":"Save failed: "+error.message;}finally{button.disabled=false;}});};
 const loadRoster=async()=>{roster.textContent="Loading…";try{const r=await call("listAdmins"),teachers=JSON.parse(localStorage.getItem("sm-v76-teacher-roster")||"[]");const rows=[...(r.admins||[]),...teachers.filter(t=>!(r.admins||[]).some(a=>a.email===t.email))];roster.innerHTML=rows.map(x=>'<div class="sm-v76-roster-row"><b>'+esc(x.displayName||x.email||x.uid)+'</b><span>'+esc(x.role||"teacher")+'</span></div>').join("")||"<p>No staff records returned.</p>";}catch(e){roster.textContent=e.message;}};
 $("v76AssignStaff").onclick=async()=>{const email=$("v76StaffEmail").value.trim(),kind=$("v76StaffRole").value;try{if(!email)throw Error("Email is required.");if(kind==="admin")await call("addAdmin",{email});else {const subjects=$("v76StaffSubjects").value.split(",").map(x=>x.trim()).filter(Boolean),classes=$("v76StaffClasses").value.split(",").map(x=>x.trim()).filter(Boolean);await call("assignTeacher",{email,subjects,classes});const teachers=JSON.parse(localStorage.getItem("sm-v76-teacher-roster")||"[]");teachers.push({email,role:"teacher",subjects,classes});localStorage.setItem("sm-v76-teacher-roster",JSON.stringify(teachers));}status.textContent="Role assignment submitted.";loadRoster();}catch(e){status.textContent=e.message;}};
 $("v76RefreshStaff").onclick=loadRoster;$("v76AdminAddBatch").onclick=()=>window.studyMeldOpenAddBatch?.();const templateInput=$("smV80CertificateTemplate"),templatePreview=$("smV80CertificateTemplatePreview"),templateStatus=$("smV80CertificateTemplateStatus"),queue=$("smV81CertificateQueue");
 const renderCertificateQueue=async()=>{if(!queue)return;queue.textContent="Loading shared approval requests…";try{const data=await window.studyMeldBatchApi.certificateRequests(),requests=data.requests||[];if(!requests.length){queue.innerHTML="<p>No eligible certificate requests yet.</p>";return;}queue.innerHTML=requests.map(r=>'<article class="sm-v76-editor"><h4>'+esc(r.studentName||"Student")+'</h4><p>Father: '+esc(r.fatherName||"—")+' · Batch: '+esc(r.batchTitle||r.batchId)+'</p><p>Score: <b>'+Number(r.percentage||0)+'%</b> · Attempt: '+esc(r.attempt||"—")+' · Status: '+esc(r.status||"pending")+'</p>'+(["pending","pending_admin_approval"].includes(r.status)?'<button type="button" data-cert-decision="approved" data-cert-id="'+esc(r.id)+'">Approve &amp; Issue</button> <button type="button" data-cert-decision="declined" data-cert-id="'+esc(r.id)+'">Decline</button>':'<p>Verification ID: '+esc(r.verificationId||"Not issued")+'</p>')+'</article>').join("");queue.querySelectorAll("[data-cert-decision]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{const result=await window.studyMeldBatchApi.decideCertificate(button.dataset.certId,button.dataset.certDecision);templateStatus.textContent=result.verificationId?"Certificate issued: "+result.verificationId:"Request declined.";await renderCertificateQueue();}catch(error){templateStatus.textContent=error.message;button.disabled=false;}});}catch(error){queue.textContent="Approval queue unavailable: "+error.message;}};
 try{const data=await window.studyMeldBatchApi.certificateRequests();if(data.template?.name)templateStatus.textContent="Shared template: "+data.template.name;if(data.template?.imageUrl)templatePreview.innerHTML='<img alt="Shared certificate template" src="'+esc(data.template.imageUrl)+'">';}catch(error){templateStatus.textContent="Shared template metadata unavailable: "+error.message;}
 templateInput.onchange=async()=>{const file=templateInput.files?.[0];if(!file)return;if(file.size>3*1024*1024){templateStatus.textContent="Template must be 3 MB or smaller.";return;}const reader=new FileReader();reader.onload=async()=>{const data=String(reader.result||"");templatePreview.innerHTML='<img alt="Certificate template preview" src="'+data+'">';templateStatus.textContent="Uploading template to shared storage…";try{const uploaded=await uploadContentFile("studymeld-certificate-template",file);await window.studyMeldBatchApi.saveCertificateTemplate({name:file.name,storagePath:uploaded.storagePath});templateStatus.textContent="Certificate template metadata saved centrally. File path: "+uploaded.storagePath;}catch(error){templateStatus.textContent="Template upload failed: "+error.message;}};reader.readAsDataURL(file);};
 await renderCertificateQueue();
}
async function aiQuestionBankPage(){
  if(role!=="admin"&&role!=="superadmin")return;
  panel("AI Question Generator",'<button class="text-button" id="aiBack">← Admin Dashboard</button><div class="dashboard-hero"><span class="eyebrow">StudyMeld AI • GEMINI AI</span><h2>AI से प्रश्न बनाएं</h2><p>AI के बनाए प्रश्न पहले Pending में आएँगे। जाँच और Approve करने के बाद ही वे Question Bank में जुड़ेंगे।</p></div><section class="item"><div class="builder-meta-grid"><div><label>Class</label><input id="aiClass" placeholder="For example, Class 10"></div><div><label>Subject</label><input id="aiSubject" placeholder="For example, Science"></div><div><label>Chapter / Topic</label><input id="aiTopic" placeholder="For example, Light and Reflection"></div><div><label>Question Type</label><select id="aiType"><option value="objective">MCQ</option><option value="subjective">Subjective</option></select></div><div><label>Difficulty</label><select id="aiDifficulty"><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option></select></div><div><label>Number of Questions (10–100)</label><input id="aiCount" type="number" min="10" max="100" step="10" value="10"></div></div><button id="aiGenerate" class="success-action">· Generate Questions</button><span id="aiStatus" class="hint"></span></section><h3>Pending Review</h3><div id="aiPending">Loading pending questions…</div><h3>Approved Question Bank</h3><section class="item"><h4>Publish Selected Questions</h4><p class="hint">Approved प्रश्न चुनें और Quiz की जानकारी व Publish Topic भरें।</p><label>Quiz Title</label><input id="bankPublishTitle" placeholder="Science Practice Test"><label>Class</label><input id="bankPublishClass" placeholder="Class 10 या All"><label>Subject</label><input id="bankPublishSubject" placeholder="Science"><label>Publish Topic / Chapter</label><input id="bankPublishTopic" placeholder="प्रकाश और परावर्तन"><label>Duration (minutes)</label><input id="bankPublishDuration" type="number" min="1" max="600" value="30"><button id="bankPublish" class="success-action">Publish Selected as Quiz</button><span id="bankPublishStatus" class="hint"></span></section><div id="aiApproved">Loading approved questions…</div>');
  $("aiBack").onclick=()=>{tab="admin";render()};
  async function loadLists(){
    const [pendingResult,approvedResult]=await Promise.allSettled([call("listQuestionDrafts"),call("listQuestionBank")]);
    const pending=pendingResult.status==="fulfilled"?pendingResult.value:null;
    const approved=approvedResult.status==="fulfilled"?approvedResult.value:null;
    const pendingHtml=pendingResult.status==="fulfilled"
      ? ((pending.drafts||[]).filter(x=>x.status==="pending").map(q=>{
          const id=esc(q.id),mcq=q.type==="objective";
          return '<article class="item"><div class="question-meta"><span>'+esc(q.className)+'</span><span>'+esc(q.subject)+'</span><span>'+esc(q.difficulty)+'</span></div><p class="hint">'+esc(q.topic)+' • '+(mcq?"MCQ":"Subjective")+'</p><label>Question (review/edit)</label><textarea rows="3" data-ai-text="'+id+'">'+esc(q.text)+'</textarea>'+
            (mcq?'<label>Options (one per line)</label><textarea rows="4" data-ai-options="'+id+'">'+esc((q.options||[]).join("\n"))+'</textarea><label>Correct Option</label><select data-ai-answer="'+id+'">'+(q.options||[]).map((v,k)=>'<option value="'+k+'" '+(Number(q.answer)===k?"selected":"")+'>'+String.fromCharCode(65+k)+' — '+esc(v)+'</option>').join("")+'</select>':'<label>Model Answer (review/edit)</label><textarea rows="3" data-ai-model="'+id+'">'+esc(q.modelAnswer||"")+'</textarea>')+
            '<label>Explanation (optional)</label><textarea rows="2" data-ai-explanation="'+id+'">'+esc(q.explanation||"")+'</textarea><div class="overview-actions"><button data-ai-approve="'+id+'">Approve to Question Bank</button><button class="secondary" data-ai-reject="'+id+'">Reject</button></div></article>';
        }).join("")||'<div class="empty-state">अभी कोई Pending AI प्रश्न नहीं है।</div>')
      : '<div class="error">Pending Draft लोड नहीं हुए: '+esc(pendingResult.reason?.message||"अज्ञात Error")+'</div>';
    const approvedHtml=approvedResult.status==="fulfilled"
      ? ((approved.questions||[]).map(q=>'<article class="item ai-approved-card" data-bank-card="'+esc(q.id)+'"><label class="question-meta"><input type="checkbox" data-bank-select="'+esc(q.id)+'"> चुनें • '+esc(q.className)+' • '+esc(q.subject)+' • '+esc(q.difficulty)+'</label><label>Topic</label><input data-bank-topic value="'+esc(q.topic||"")+'"><label>Question (Edit)</label><textarea rows="3" data-bank-text>'+esc(q.text)+'</textarea>'+(q.type==="objective"?'<label>Options (one per line)</label><textarea rows="4" data-bank-options>'+esc((q.options||[]).join("\n"))+'</textarea><label>Correct Option</label><select data-bank-answer>'+(q.options||[]).map((v,k)=>'<option value="'+k+'" '+(Number(q.answer)===k?"selected":"")+'>'+String.fromCharCode(65+k)+' — '+esc(v)+'</option>').join("")+'</select>':'<label>Model Answer</label><textarea rows="3" data-bank-model>'+esc(q.modelAnswer||"")+'</textarea>')+'<label>Explanation</label><textarea rows="2" data-bank-explanation>'+esc(q.explanation||"")+'</textarea><div class="overview-actions"><button data-bank-save="'+esc(q.id)+'">Save Edit</button></div></article>').join("")||'<div class="empty-state">अभी Question Bank में कोई approved प्रश्न नहीं है।</div>')
      : '<div class="error">Question Bank लोड नहीं हुआ: '+esc(approvedResult.reason?.message||"अज्ञात Error")+'</div>';
    $("aiPending").innerHTML=pendingHtml;
    $("aiApproved").innerHTML=approvedHtml;
    $("aiApproved").querySelectorAll("[data-bank-save]").forEach(b=>b.onclick=async()=>{
      const card=b.closest("[data-bank-card]");
      try{const of=card.querySelector("[data-bank-options]"),question={text:card.querySelector("[data-bank-text]").value,topic:card.querySelector("[data-bank-topic]").value,explanation:card.querySelector("[data-bank-explanation]").value};
        if(of){question.options=of.value.split("\\n").map(x=>x.trim()).filter(Boolean);question.answer=Number(card.querySelector("[data-bank-answer]").value)}else question.modelAnswer=card.querySelector("[data-bank-model]").value;
        b.disabled=true;await call("updateQuestionBankQuestion",{id:b.dataset.bankSave,question});alertMsg("Approved प्रश्न अपडेट हो गया।");await loadLists();
      }catch(e){b.disabled=false;alertMsg(e.message)}
    });
    $("bankPublish").onclick=async()=>{
      const selected=[...$("aiApproved").querySelectorAll("[data-bank-select]:checked")],status=$("bankPublishStatus"),button=$("bankPublish");
      if(!selected.length){alertMsg("पहले प्रश्न चुनें।");return}
      const title=$("bankPublishTitle").value.trim(),className=$("bankPublishClass").value.trim(),subject=$("bankPublishSubject").value.trim(),topic=$("bankPublishTopic").value.trim(),duration=Number($("bankPublishDuration").value);
      if(!title||!className||!subject||!topic){alertMsg("Quiz Title, Class, Subject और Topic भरें।");return}
      if(!Number.isInteger(duration)||duration<1||duration>600){alertMsg("Duration 1 से 600 मिनट रखें।");return}
      const questions=selected.map(box=>{const card=box.closest("[data-bank-card]"),of=card.querySelector("[data-bank-options]");
        return {text:card.querySelector("[data-bank-text]").value.trim(),type:of?"objective":"subjective",options:of?of.value.split("\\n").map(x=>x.trim()).filter(Boolean):[],answer:of?Number(card.querySelector("[data-bank-answer]").value):null,modelAnswer:card.querySelector("[data-bank-model]")?.value||"",explanation:card.querySelector("[data-bank-explanation]").value,topic,marks:1};});
      button.disabled=true;status.textContent="Publishing quiz…";
      try{const r=await call("saveQuiz",{title,className,subject,topic,duration,questions,quizType:questions.every(q=>q.type==="objective")?"objective":questions.every(q=>q.type==="subjective")?"subjective":"mixed",publish:true});status.textContent="Quiz published • "+r.questionCount+" प्रश्न";alertMsg("Quiz विद्यार्थियों के लिए publish हो गया।")}
      catch(e){status.textContent=e.message;alertMsg(e.message)}finally{button.disabled=false}
    };
    $("view").querySelectorAll("[data-ai-approve]").forEach(b=>b.onclick=async()=>{
      const id=b.dataset.aiApprove;
      try{
        const question={text:$("view").querySelector('[data-ai-text="'+id+'"]').value,explanation:$("view").querySelector('[data-ai-explanation="'+id+'"]').value};
        const card=b.closest(".item");
        const optionsField=card.querySelector("[data-ai-options]");
        if(optionsField){question.options=optionsField.value.split("\n").map(x=>x.trim()).filter(Boolean);question.answer=Number(card.querySelector("[data-ai-answer]").value)}
        else question.modelAnswer=card.querySelector("[data-ai-model]").value;
        b.disabled=true;
        await call("reviewQuestionDraft",{id,decision:"approve",question});
        alertMsg("Question reviewed and added to the Question Bank.");
        await loadLists();
      }catch(e){b.disabled=false;alertMsg(e.message)}
    });
    $("view").querySelectorAll("[data-ai-reject]").forEach(b=>b.onclick=async()=>{
      if(!window.confirm("Reject this AI-generated question?"))return;
      try{await call("reviewQuestionDraft",{id:b.dataset.aiReject,decision:"reject"});await loadLists()}catch(e){alertMsg(e.message)}
    });
  }
  $("aiGenerate").onclick=async()=>{
    const button=$("aiGenerate"),status=$("aiStatus");
    const count=Number($("aiCount").value);
    if(!Number.isInteger(count)||count<10||count>100){alertMsg("Choose between 10 and 100 questions.");return}
    button.disabled=true;
    const startedAt=Date.now();
    status.textContent="Gemini AI is preparing questions… 0 seconds";
    const progressTimer=setInterval(()=>{
      status.textContent="Gemini AI प्रश्न तैयार कर रहा है… "+Math.floor((Date.now()-startedAt)/1000)+" सेकंड";
    },1000);
    try{
      const result=await call("generateQuestionDraft",{className:$("aiClass").value.trim(),subject:$("aiSubject").value.trim(),topic:$("aiTopic").value.trim(),type:$("aiType").value,difficulty:$("aiDifficulty").value,count});
      status.textContent=(result.drafts?.length||0)+" Questions have been added to Pending Review.";
      await loadLists();
    }catch(e){status.textContent=e.message||"Could not generate questions. Please try again."}
    finally{clearInterval(progressTimer);button.disabled=false}
  };
  await loadLists()
}
async function createQuizPage(){
  if(role!=="admin"&&role!=="superadmin")return;
  let step=1,quizType="",questions=[];
  const meta={className:"",subject:"",topic:"",duration:30};
  const blank=()=>({text:"",type:"",options:["","","",""],answer:null,marks:1,modelAnswer:"",difficulty:"medium",explanation:""});
  const shell=(content)=>panel("Create Quiz",'<div class="quiz-wizard"><div class="wizard-progress"><span class="'+(step>=1?"done":"")+'">1. विषय</span><i></i><span class="'+(step>=2?"done":"")+'">2. प्रकार</span><i></i><span class="'+(step>=3?"done":"")+'">3. प्रश्न</span></div>'+content+'</div>');
  function draw(){
    if(step===1){
      shell('<div class="wizard-heading"><span class="eyebrow">STEP 1 OF 3</span><h2>Enter Quiz Details</h2><p>Select a class, subject, and chapter.</p></div><section class="item wizard-form"><label>कक्षा</label><input id="quizClass" value="'+esc(meta.className)+'" placeholder="For example, Class 10"><label>विषय</label><input id="quizSubject" value="'+esc(meta.subject)+'" placeholder="For example, Science"><label>Topic / Chapter</label><input id="quizTopic" value="'+esc(meta.topic)+'" placeholder="For example, Light and Reflection"><label>समय सीमा (मिनट)</label><input id="quizDuration" type="number" min="1" max="600" value="'+Number(meta.duration)+'"><button id="quizStep1Next" class="success-action">Continue →</button></section>');
      $("quizStep1Next").onclick=()=>{
        meta.className=$("quizClass").value.trim();meta.subject=$("quizSubject").value.trim();meta.topic=$("quizTopic").value.trim();meta.duration=Number($("quizDuration").value);
        if(!meta.className||!meta.subject||!meta.topic) return alertMsg("Class, subject, and topic are required.");
        if(!Number.isInteger(meta.duration)||meta.duration<1||meta.duration>600)return alertMsg("Set the duration between 1 and 600 minutes.");
        step=2;draw();
      };
    }else if(step===2){
      shell('<div class="wizard-heading"><span class="eyebrow">STEP 2 OF 3</span><h2>प्रश्नों का प्रकार चुनें</h2><p>इस Quiz में किस प्रकार के प्रश्न होंगे?</p></div><div class="quiz-choice-grid"><button class="quiz-choice-card objective-choice" data-kind="objective"><span class="choice-icon">✓</span><b>Objective</b><small>चार विकल्प और सही उत्तर चुनें</small><span class="choice-link">Objective चुनें</span></button><button class="quiz-choice-card subjective-choice" data-kind="subjective"><span class="choice-icon"></span><b>Subjective</b><small>लिखित उत्तर और Teacher checking</small><span class="choice-link">Subjective चुनें</span></button></div><div class="wizard-actions"><button id="quizStep2Back" class="secondary">← पीछे</button><span class="hint">'+esc(meta.className)+' • '+esc(meta.subject)+' • '+esc(meta.topic)+'</span></div>');
      $("quizStep2Back").onclick=()=>{step=1;draw()};
      $("view").querySelectorAll("[data-kind]").forEach(b=>b.onclick=()=>{quizType=b.dataset.kind;questions=[blank()];step=3;draw()});
    }else{
      const objective=quizType==="objective";
      const questionCards=questions.map((q,i)=>{
        const answerFields=objective?'<div class="mcq-option-grid">'+q.options.map((v,j)=>'<label class="mcq-option"><span class="option-letter">'+String.fromCharCode(65+j)+'</span><input data-option="'+i+'" data-option-index="'+j+'" value="'+esc(v)+'" placeholder="विकल्प '+String.fromCharCode(65+j)+'"><input class="correct-radio" type="radio" name="correct-'+i+'" data-answer="'+i+'" value="'+j+'" '+(q.answer===j?"checked":"")+' aria-label="सही उत्तर चुनें"></label>').join("")+'</div><p class="hint">सही Select the circle next to the correct option.</p>':'<label>Model Answer (Optional)</label><textarea rows="3" data-model="'+i+'" placeholder="Teacher के लिए reference answer">'+esc(q.modelAnswer)+'</textarea>';
        return '<article class="question builder-question"><div class="question-head"><h3>प्रश्न '+(i+1)+'</h3>'+(questions.length>1?'<button type="button" class="danger" data-remove="'+i+'">Remove</button>':'')+'</div><label>Enter Question</label><textarea rows="3" data-question="'+i+'" placeholder="Enter the complete question here">'+esc(q.text)+'</textarea>'+answerFields+'<div class="builder-marks"><label>Marks</label><input type="number" min="1" max="100" data-marks="'+i+'" value="'+Number(q.marks||1)+'"></div></article>';
      }).join("");
      shell('<div class="wizard-heading"><span class="eyebrow">STEP 3 OF 3</span><h2>'+ (objective?"Objective":"Subjective") +' Add Question</h2><p>'+esc(meta.className)+' • '+esc(meta.subject)+' • '+esc(meta.topic)+' • '+Number(meta.duration)+' मिनट</p></div><div class="question-stack">'+questionCards+'</div><div class="question-add-area"><button id="addQuestion" class="secondary">＋ Add Question</button><p class="hint">हर प्रश्न भरने के बाद नीचे Add Question दबाएँ। All प्रश्न जुड़ने के बाद Publish करें।</p></div><div class="wizard-actions"><button id="quizStep3Back" class="secondary">← पीछे</button><button id="publishQuiz" class="success-action">Publish Quiz</button></div><p class="hint" id="publishStatus" role="status"></p>');
      $("quizStep3Back").onclick=()=>{step=2;draw()};
      $("view").querySelectorAll("[data-question]").forEach(x=>x.oninput=()=>questions[Number(x.dataset.question)].text=x.value);
      $("view").querySelectorAll("[data-option]").forEach(x=>x.oninput=()=>questions[Number(x.dataset.option)].options[Number(x.dataset.optionIndex)]=x.value);
      $("view").querySelectorAll("[data-answer]").forEach(x=>x.onchange=()=>questions[Number(x.dataset.answer)].answer=Number(x.value));
      $("view").querySelectorAll("[data-model]").forEach(x=>x.oninput=()=>questions[Number(x.dataset.model)].modelAnswer=x.value);
      $("view").querySelectorAll("[data-marks]").forEach(x=>x.onchange=()=>questions[Number(x.dataset.marks)].marks=Number(x.value));
      $("view").querySelectorAll("[data-remove]").forEach(x=>x.onclick=()=>{questions.splice(Number(x.dataset.remove),1);if(!questions.length)questions=[blank()];draw()});
      $("addQuestion").onclick=()=>{if(questions.length>=2000)return alertMsg("एक Quiz में अधिकतम 2000 प्रश्न जोड़ सकते हैं।");questions.push(blank());draw();$("view").querySelector(".question-stack .builder-question:last-child")?.scrollIntoView({behavior:"smooth",block:"start"})};
      $("publishQuiz").onclick=async()=>{
        const button=$("publishQuiz"),status=$("publishStatus");
        try{
          const cleaned=questions.map((q,i)=>{
            if(!q.text.trim())throw new Error("प्रश्न "+(i+1)+" खाली है।");
            if(!Number.isInteger(Number(q.marks))||Number(q.marks)<1||Number(q.marks)>100)throw new Error("प्रश्न "+(i+1)+" के Marks Check।");
            if(objective&&(q.options.length!==4||q.options.some(v=>!String(v).trim())))throw new Error("प्रश्न "+(i+1)+" के चारों विकल्प भरें।");
            if(objective&&(!Number.isInteger(q.answer)||q.answer<0||q.answer>3))throw new Error("प्रश्न "+(i+1)+" का सही उत्तर चुनें।");
            return {...q,type:quizType,options:objective?q.options:[],answer:objective?q.answer:null,marks:Number(q.marks)};
          });
          if(!cleaned.length)throw new Error("कम-से-कम एक Add Question।");
          if(!window.confirm("Are you sure you want to publish "+cleaned.length+" प्रश्नों वाला यह Quiz Publish करना चाहते हैं?"))return;
          if(!window.confirm("अंतिम पुष्टि: Publish होने के बाद विद्यार्थी इसे देख और निर्धारित समय में Attempt कर सकेंगे। Are you sure you want to publish निश्चित हैं?"))return;
          button.disabled=true;status.textContent="Quiz सुरक्षित रूप से publish हो रहा है…";
          const result=await call("saveQuiz",{title:meta.topic+" - "+(objective?"Objective":"Subjective")+" Quiz",className:meta.className,subject:meta.subject,topic:meta.topic,duration:meta.duration,questions:cleaned,quizType,publish:true});
          alertMsg("Quiz Publish हो गया। "+result.questionCount+" प्रश्न • कुल "+result.totalMarks+" Marks");
          tab="admin";render();
        }catch(e){status.textContent=e.message;button.disabled=false}
      };
    }
  }
  draw();
}
async function quizBuilderPage(mode){
  if(role!=="admin"&&role!=="superadmin")return;
  const isObjective=mode==="objective",kind=isObjective?"Objective":"Subjective";
  panel(kind+" Quiz Builder",'<button class="text-button" id="backQuizChoice">← Quiz Type चुनें</button><div class="builder-heading"><span class="eyebrow">StudyMeld AI • '+kind.toUpperCase()+' BUILDER</span><h2>'+kind+' Quiz बनाएं</h2><p>Subject, Topic और Timer भरें। प्रश्न नीचे जोड़ें या CSV से import करें।</p></div><div class="builder-meta-grid"><div><label for="builderSubject">Subject</label><input id="builderSubject" placeholder="जैसे: Science"></div><div><label for="builderTopic">Topic / Chapter</label><input id="builderTopic" placeholder="जैसे: प्रकाश और परावर्तन"></div><div><label for="builderDuration">Time Limit (minutes)</label><input id="builderDuration" type="number" min="1" max="600" value="30"></div></div><details class="bulk-import-box"><summary><b>वैकल्पिक: CSV से Bulk Import</b></summary><p class="hint">यह advanced विकल्प है। CSV को Excel या Google Sheets में तैयार करके यहाँ import करें। Objective columns: question, optionA, optionB, optionC, optionD, answer, marks.</p><input id="builderCsvFile" type="file" accept=".csv,text/csv"><textarea id="builderCsvText" rows="3" placeholder="या CSV content यहाँ paste करें…"></textarea><button id="builderImport" class="secondary">Import CSV</button> <span id="builderImportStatus" class="hint"></span></details><div class="question-toolbar"><div><b>Questions</b><span id="questionCount" class="question-count"></span></div><button id="builderAddQuestion">＋ Add Question</button></div><div id="builderQuestions"></div><div class="question-pagination"><button id="questionPrev" class="secondary">← Previous</button><span id="questionPageLabel">Page 1</span><button id="questionNext" class="secondary">Next →</button></div><div class="publish-row"><button id="publishQuiz" class="success-action">Publish '+kind+' Quiz</button></div>');
  $("backQuizChoice").onclick=()=>{tab="createquiz";render()};
  let questions=[blank()],page=0;const perPage=10;
  function blank(){return {text:"",type:mode,options:["","","",""],answer:null,marks:1,modelAnswer:"",topic:"",difficulty:"medium",explanation:""}}
  function draw(){
    const pages=Math.max(1,Math.ceil(questions.length/perPage));page=Math.min(page,pages-1);
    const start=page*perPage,items=questions.slice(start,start+perPage);
    $("questionCount").textContent=questions.length+" total";$("questionPageLabel").textContent="Page "+(page+1)+" of "+pages;
    $("questionPrev").disabled=page===0;$("questionNext").disabled=page>=pages-1;
    $("builderQuestions").innerHTML=items.map((q,k)=>{
      const i=start+k;
      const fields=isObjective?'<div class="mcq-option-grid">'+q.options.map((v,j)=>'<label class="mcq-option"><span class="option-letter">'+String.fromCharCode(65+j)+'</span><input data-opt="'+i+'" data-option="'+j+'" value="'+esc(v)+'" placeholder="Option '+String.fromCharCode(65+j)+'"><input class="correct-radio" type="radio" name="correct-'+i+'" data-correct="'+i+'" value="'+j+'" '+(q.answer===j?"checked":"")+' aria-label="Option '+String.fromCharCode(65+j)+' सही उत्तर चुनें"></label>').join("")+'</div><p class="hint">सही उत्तर के लिए दाईं ओर वाला गोल Select an option.</p>':'<label>Model Answer (Teacher reference, वैकल्पिक)</label><textarea data-model="'+i+'" rows="3" placeholder="Expected answer">'+esc(q.modelAnswer||"")+'</textarea>';
      return '<article class="question builder-question"><div class="question-head"><h3>Question '+(i+1)+'</h3><button type="button" class="danger" data-remove="'+i+'">Remove</button></div><label>Question</label><textarea data-qtext="'+i+'" rows="3" placeholder="Enter the complete question here">'+esc(q.text)+'</textarea>'+fields+'<div class="builder-marks"><label>Marks</label><input data-marks="'+i+'" type="number" min="1" max="100" value="'+Number(q.marks||1)+'"></div></article>';
    }).join("");
    $("builderQuestions").querySelectorAll("[data-qtext]").forEach(x=>x.oninput=()=>questions[Number(x.dataset.qtext)].text=x.value);
    $("builderQuestions").querySelectorAll("[data-opt]").forEach(x=>x.oninput=()=>questions[Number(x.dataset.opt)].options[Number(x.dataset.option)]=x.value);
    $("builderQuestions").querySelectorAll("[data-correct]").forEach(x=>x.onchange=()=>questions[Number(x.dataset.correct)].answer=Number(x.value));
    $("builderQuestions").querySelectorAll("[data-model]").forEach(x=>x.oninput=()=>questions[Number(x.dataset.model)].modelAnswer=x.value);
    $("builderQuestions").querySelectorAll("[data-marks]").forEach(x=>x.onchange=()=>questions[Number(x.dataset.marks)].marks=Number(x.value));
    $("builderQuestions").querySelectorAll("[data-remove]").forEach(x=>x.onclick=()=>{questions.splice(Number(x.dataset.remove),1);if(!questions.length)questions=[blank()];draw()});
  }
  $("builderAddQuestion").onclick=()=>{if(questions.length>=2000){alertMsg("एक Quiz में अधिकतम 2000 प्रश्न जोड़ सकते हैं।");return}questions.push(blank());page=Math.floor((questions.length-1)/perPage);draw()};
  $("questionPrev").onclick=()=>{page=Math.max(0,page-1);draw()};$("questionNext").onclick=()=>{page=Math.min(Math.ceil(questions.length/perPage)-1,page+1);draw()};
  function parseCsv(input){
    const rows=[];let row=[],field="",quoted=false;
    for(let i=0;i<input.length;i++){const c=input[i];if(c==='"'&&quoted&&input[i+1]==='"'){field+='"';i++}else if(c==='"')quoted=!quoted;else if(c===","&&!quoted){row.push(field);field=""}else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&input[i+1]==="\n")i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field=""}else field+=c}
    row.push(field);if(row.some(v=>v.trim()))rows.push(row);if(rows.length<2)throw Error("CSV में header और कम-से-कम एक प्रश्न होना चाहिए।");
    const headers=rows.shift().map(v=>v.trim().toLowerCase());
    return rows.map(cols=>{const o={};headers.forEach((h,i)=>o[h]=(cols[i]||"").trim());const a=(o.answer||"").trim().toUpperCase();const answerIndex=/^[1-4]$/.test(a)?Number(a)-1:/^[A-D]$/.test(a)?"ABCD".indexOf(a):null;return {text:o.question||o.text||"",type:mode,options:isObjective?[o.optiona||"",o.optionb||"",o.optionc||"",o.optiond||""]:[],answer:isObjective?answerIndex:null,marks:Number(o.marks||1),modelAnswer:o.modelanswer||"",topic:o.topic||"",difficulty:o.difficulty||"medium",explanation:o.explanation||""}});
  }
  $("builderCsvFile").onchange=async ev=>{const file=ev.target.files[0];if(file)$("builderCsvText").value=await file.text()};
  $("builderImport").onclick=()=>{try{const imported=parseCsv($("builderCsvText").value);if(!imported.length||imported.length>2000||questions.length+imported.length>2000)throw Error("कुल प्रश्नों की सीमा 2000 है।");questions=questions.length===1&&!questions[0].text?imported:questions.concat(imported);page=Math.floor((questions.length-1)/perPage);draw();$("builderImportStatus").textContent=imported.length+" प्रश्न import हुए।"}catch(err){alertMsg(err.message)}};
  $("publishQuiz").onclick=async()=>{
    const button=$("publishQuiz");button.disabled=true;
    try{
      const subject=$("builderSubject").value.trim(),topic=$("builderTopic").value.trim(),duration=Number($("builderDuration").value);
      if(!subject)throw Error("Subject लिखना जरूरी है।");if(!topic)throw Error("Topic लिखना जरूरी है।");if(!Number.isInteger(duration)||duration<1||duration>600)throw Error("Timer 1 से 600 मिनट के बीच रखें।");
      if(!questions.length||questions.length>2000)throw Error("1 से 2000 प्रश्न रखें।");
      const cleaned=questions.map((q,i)=>{
        if(!q.text.trim())throw Error("Question "+(i+1)+" का प्रश्न खाली है।");
        if(!Number.isFinite(Number(q.marks))||Number(q.marks)<1||Number(q.marks)>100)throw Error("Question "+(i+1)+" के marks Check।");
        if(isObjective&&(q.options.length!==4||q.options.some(v=>!String(v).trim())))throw Error("Question "+(i+1)+" के चारों options भरें।");
        if(isObjective&&(!Number.isInteger(q.answer)||q.answer<0||q.answer>3))throw Error("Question "+(i+1)+" का सही उत्तर चुनें।");
        return {...q,type:mode,options:isObjective?q.options:[],answer:isObjective?q.answer:null,marks:Number(q.marks)};
      });
      const r=await call("saveQuiz",{title:topic+" - "+kind+" Quiz",subject,topic,duration,questions:cleaned,quizType:mode,publish:true});
      alertMsg(kind+" Quiz published। "+r.questionCount+" प्रश्न • कुल "+r.totalMarks+" Marks");tab="admin";render();
    }catch(err){alertMsg(err.message)}finally{button.disabled=false}
  };
  draw();
}

async function importantNoticesPage(){
  const canPost=["teacher","admin","superadmin"].includes(role);
  panel("Important Notice",'<div class="builder-heading"><span class="eyebrow">StudyMeld AI • SCHOOL UPDATES</span><h2>Important Notice</h2><p>परीक्षा, Admit Card और जरूरी निर्देश। पुराने Notice 30 दिन बाद सूची से छिप जाते हैं। Delete करने पर Storage media भी हटेगा।</p></div>'+
    (canPost?'<section class="item"><h3>नया Notice बनाएँ</h3><label>शीर्षक (वैकल्पिक)</label><input id="noticeTitle" maxlength="140" placeholder="जैसे: वार्षिक परीक्षा सूचना"><label>जानकारी / निर्देश</label><textarea id="noticeBody" rows="4" maxlength="5000" placeholder="Notice की जानकारी लिखें…"></textarea><label>Photo (अधिकतम 20 MB)</label><input id="noticeMedia" type="file" accept="image/jpeg,image/png,image/webp,image/gif"><p class="hint">मोबाइल पर Gallery या उपलब्ध media picker खुलेगा। Text, photo, video या combination भेजें।</p><button id="publishNotice" class="success-action">Publish Notice</button><span id="noticeStatus" class="hint"></span></section>':'')+'<div id="noticeList">Notices लोड हो रहे हैं…</div>');
  async function refresh(){
    const out=$("noticeList");
    try{
      const items=(await call("listNotices")).notices||[];
      out.innerHTML=items.length?items.map(n=>'<article class="item notice-card"><div class="question-meta"><span>IMPORTANT NOTICE</span><span>'+dateText(n.createdAt)+'</span></div>'+(n.title?'<h3>'+esc(n.title)+'</h3>':'')+(n.body?'<p style="white-space:pre-wrap">'+esc(n.body)+'</p>':'')+(n.mediaUrl?(n.mediaType==="video"?'<video controls playsinline preload="metadata" style="max-width:100%;border-radius:12px"><source src="'+esc(n.mediaUrl)+'"></video>':'<img loading="lazy" src="'+esc(n.mediaUrl)+'" alt="Notice photo" style="max-width:100%;height:auto;border-radius:12px">'):'')+(n.canDelete?'<button class="danger" data-delete-notice="'+esc(n.id)+'">Delete Notice</button>':'')+'</article>').join(""):'<div class="empty-state"><b>अभी कोई Important Notice नहीं है।</b></div>';
      out.querySelectorAll("[data-delete-notice]").forEach(b=>b.onclick=async()=>{if(!confirm("क्या Notice और उसकी photo स्थायी रूप से हटानी है?"))return;try{b.disabled=true;await call("deleteNotice",{id:b.dataset.deleteNotice});await refresh()}catch(e){b.disabled=false;alertMsg(e.message)}});
    }catch(e){out.textContent=e.message}
  }
  if(canPost)$("publishNotice").onclick=async()=>{
    const b=$("publishNotice"),file=$("noticeMedia").files[0],id=doc(collection(db,"notices")).id;b.disabled=true;$("noticeStatus").textContent="Publish हो रहा है…";
    try{
      const title=$("noticeTitle").value.trim(),body=$("noticeBody").value.trim();
      if(!title&&!body&&!file)throw Error("Text या photo जोड़ें।");
      if(file&&file.size>50*1024*1024)throw Error("Media 50 MB से छोटी होनी चाहिए।");
      let mediaPath="",mediaType="";
      if(file){const up=await uploadNoticeFile(id,file);mediaPath=up.storagePath;mediaType=up.mediaType}
      await call("createNotice",{id,title,body,mediaPath,mediaType});
      $("noticeTitle").value="";$("noticeBody").value="";$("noticeMedia").value="";$("noticeStatus").textContent="Notice publish हो गया।";await refresh();
    }catch(e){$("noticeStatus").textContent=e.message;alertMsg(e.message)}finally{b.disabled=false}
  };
  await refresh();
}


async function pyqDiscoveryAdminPage(){
 if(!["admin","superadmin"].includes(role))return;
 panel("AI PYQ Finder",'<div class="ef-library-intro"><h2>Discover Previous Year Papers</h2><p>Find real previous-year papers by topic, board and exam year. Every result stays private until an Admin or Super Admin reviews and publishes it.</p></div><section class="item"><div class="grid"><div><label>Topic</label><input id="discoverTopic" placeholder="e.g. Light Reflection and Refraction" required></div><div><label>Board (optional)</label><input id="discoverBoard" placeholder="e.g. BSEB, CBSE, ICSE"></div><div><label>Class (optional)</label><select id="discoverClass"><option value="">All classes</option>'+Array.from({length:12},(_,i)=>'<option value="Class '+(i+1)+'">Class '+(i+1)+'</option>').join("")+'</select></div><div><label>Subject (optional)</label><input id="discoverSubject" placeholder="e.g. Science"></div><div><label>Exam Year</label><input id="discoverYear" type="number" min="2000" max="2100" placeholder="e.g. 2025" required></div></div><button id="runPyqDiscovery" class="success-action">Search the Web with AI</button><p id="discoverStatus" class="hint">Enter a topic and exam year. Add a board to narrow the search.</p></section><section class="item"><div class="ef-preview-publish"><h3>Pending Review</h3><button id="refreshPyqDiscovery" class="secondary">Refresh</button></div><div id="pyqDiscoveryResults">Loading…</div></section>');
 const status=$("discoverStatus"),results=$("pyqDiscoveryResults");
 async function refresh(){
  results.textContent="Loading pending papers…";
  try{
   const data=await call("listPyqDiscovery"),rows=data.results||[];
   results.innerHTML=rows.length?rows.map(x=>'<article class="ef-library-card"><div class="question-meta"><span>'+esc(x.board||"Board")+'</span><span>'+esc(x.className||"")+' • '+esc(x.year||"")+'</span></div><h3>'+esc(x.title||"Question Paper")+'</h3><p><b>Topic:</b> '+esc(x.topic||"")+' • '+esc(x.subject||"")+'</p><p>'+esc(x.description||"")+'</p><p><a href="'+esc(x.sourceUrl||"#")+'" target="_blank" rel="noopener noreferrer">Review Source Website </a></p><div class="overview-actions"><button data-approve-pyq="'+esc(x.id)+'">Approve & Publish</button><button class="danger" data-reject-pyq="'+esc(x.id)+'">Reject</button></div></article>').join(""):'<div class="empty-state">No papers are waiting for review.</div>';
   results.querySelectorAll("[data-approve-pyq]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{await call("reviewPyqDiscovery",{id:b.dataset.approvePyq,decision:"approve"});await refresh()}catch(e){alertMsg(e.message);b.disabled=false}});
   results.querySelectorAll("[data-reject-pyq]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{await call("reviewPyqDiscovery",{id:b.dataset.rejectPyq,decision:"reject"});await refresh()}catch(e){alertMsg(e.message);b.disabled=false}});
  }catch(e){results.textContent=e.message}
 }
 $("refreshPyqDiscovery").onclick=refresh;
 $("runPyqDiscovery").onclick=async()=>{
  const b=$("runPyqDiscovery"),topic=$("discoverTopic").value.trim(),board=$("discoverBoard").value.trim(),className=$("discoverClass").value,subject=$("discoverSubject").value.trim(),year=String($("discoverYear").value||"").trim();
  if(!topic){status.textContent="Enter a topic to search for.";return}
  if(!/^20\d{2}$/.test(year)||Number(year)>2100){status.textContent="Enter a valid four-digit exam year.";return}
  b.disabled=true;status.textContent="Searching Google for real papers matching the topic, board and year…";
  try{
   const data=await call("discoverPyqPapers",{topic,board,className,subject,year}),count=(data.results||[]).length;
   status.textContent=count?count+" result(s) added to Pending Review. Checked "+Number(data.checkedSources||0)+" web sources.":"No matching paper was verified. Checked "+Number(data.checkedSources||0)+" web sources. Try a broader topic or another year.";
   await refresh();
   if((data.searchQueries||[]).length){const details=document.createElement("details"),summary=document.createElement("summary"),list=document.createElement("ul");summary.textContent="Google Search queries used";data.searchQueries.forEach(q=>{const li=document.createElement("li");li.textContent=q;list.append(li)});details.append(summary,list);status.append(details)}
  }catch(e){status.textContent=e.message}
  finally{b.disabled=false}
 };
 await refresh();
}

async function contentUploadPage(kind){
  if(role!=="admin"&&role!=="superadmin")return;
  const isPyq=kind==="pyq",prefix=isPyq?"pyq":"note",title=isPyq?"PYQ":"Notes";
  panel("Upload "+title,'<button class="text-button" id="backContent">← Admin Dashboard</button><div class="builder-heading"><span class="eyebrow">StudyMeld AI • CONTENT LIBRARY</span><h2>'+title+' Upload</h2><p>एक बार में कई PDF / documents चुनें। हर फ़ाइल अलग item बनेगी।</p></div><label>'+title+' Title (एकाधिक फ़ाइलों के लिए आधार नाम)</label><input id="'+prefix+'Title" placeholder="'+title+' title"><label>Subject</label><input id="'+prefix+'Subject" placeholder="For example, Science">'+(isPyq?'<label>Board</label><input id="pyqBoard" maxlength="100" placeholder="e.g. CBSE, Bihar Board, CISCE"><label>Class</label><input id="pyqClass" maxlength="30" placeholder="e.g. Class 10"><label>Year</label><input id="pyqYear" type="number" min="2000" max="2100" placeholder="e.g. 2025">':'<label>Class (optional — leave blank for all classes)</label><input id="noteClass" maxlength="30" placeholder="e.g. Class 9, Class 10, Class 11, Class 12">')+'<label>Description</label><textarea id="'+prefix+'Description" rows="3"></textarea><label>एक या अधिक PDF / DOC / PPT / Image (प्रति फ़ाइल अधिकतम 30 MB)</label><input id="'+prefix+'File" type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"><label>या एक Hosted File URL</label><input id="'+prefix+'Url" type="url" placeholder="https://..."><p id="'+prefix+'Status" class="hint">एकाधिक फ़ाइलें चुन सकते हैं।</p><button id="'+prefix+'Save" class="success-action">Upload '+title+'</button><section class="item"><h3>Manage '+title+'</h3><div id="'+prefix+'List">Loading…</div></section>');
  $("backContent").onclick=()=>{tab="admin";render()};
  async function refresh(){
    try{
      const snap=await getDocs(collection(db,"content")),items=snap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.type===kind);
      $(prefix+"List").innerHTML=items.length?items.map(x=>'<div class="admin-row"><span>'+esc(x.title)+' • '+(x.published?"Published":"Hidden")+'</span><div><button data-toggle-content="'+esc(x.id)+'" data-next="'+(!x.published)+'">'+(x.published?"Hide":"Publish")+'</button> <button class="danger" data-delete-content="'+esc(x.id)+'">Delete</button></div></div>').join(""):'<p>अभी कोई '+title+' नहीं है।</p>';
      $(prefix+"List").querySelectorAll("[data-toggle-content]").forEach(b=>b.onclick=async()=>{try{await call("setContentPublished",{id:b.dataset.toggleContent,published:b.dataset.next==="true"});await refresh()}catch(e){alertMsg(e.message)}});
      $(prefix+"List").querySelectorAll("[data-delete-content]").forEach(b=>b.onclick=async()=>{if(!confirm("यह सामग्री और Supabase Storage की असली फ़ाइल स्थायी रूप से हटेगी। जारी रखें?"))return;try{b.disabled=true;await call("deleteContent",{id:b.dataset.deleteContent});await refresh()}catch(e){b.disabled=false;alertMsg(e.message)}});
    }catch(e){$(prefix+"List").textContent=e.message}
  }
  $(prefix+"Save").onclick=async()=>{
    const b=$(prefix+"Save"),files=Array.from($(prefix+"File").files||[]),url=$(prefix+"Url").value.trim();b.disabled=true;
    try{
      const base=$(prefix+"Title").value.trim(),subject=$(prefix+"Subject").value.trim();
      const className=isPyq?$("pyqClass").value.trim():$("noteClass").value.trim(),year=isPyq?String($("pyqYear").value).trim():"",board=isPyq?$("pyqBoard").value.trim():"";
      if(!base||!subject)throw Error("Title और Subject भरना जरूरी है।");
      if(isPyq&&(!board||!className||!/^20\d{2}$/.test(year)||Number(year)>2100))throw Error("Enter Board, Class and a valid Year.");
      if(files.length&&url)throw Error("एक साथ files और Hosted URL न दें।");
      if(!files.length&&!url)throw Error("कम-से-कम एक फ़ाइल या Hosted URL चुनें।");
      if(files.length>20)throw Error("एक बार में अधिकतम 20 फ़ाइलें upload करें।");
      const allowed=/\.(pdf|doc|docx|ppt|pptx|png|jpe?g|webp)$/i;
      for(const f of files){if(f.size>30*1024*1024)throw Error(f.name+" 30 MB से बड़ी है।");if(!allowed.test(f.name))throw Error(f.name+" का file type supported नहीं है।")}
      if(!files.length){const id=doc(collection(db,"content")).id;await call("addContent",{id,title:base,subject,type:kind,className,year,board,description:$(prefix+"Description").value,url,published:true})}
      else{
        for(let i=0;i<files.length;i++){
          const file=files[i],id=doc(collection(db,"content")).id;
          $(prefix+"Status").textContent="Upload "+(i+1)+"/"+files.length+": "+file.name;
          const uploaded=await uploadContentFile(id,file),fileTitle=files.length===1?base:base+" - "+file.name.replace(/\.[^.]+$/,"");
          await call("addContent",{id,storagePath:uploaded.storagePath,title:fileTitle,subject,type:kind,className,year,board,description:$(prefix+"Description").value,url:"",published:true});
        }
      }
      alertMsg(files.length?files.length+" "+title+" files upload हो गईं।":title+" link publish हो गया।");
      $(prefix+"Title").value="";$(prefix+"Subject").value="";if(isPyq){$("pyqBoard").value="";$("pyqClass").value="";$("pyqYear").value=""}else if($("noteClass"))$("noteClass").value="";$(prefix+"Description").value="";$(prefix+"Url").value="";$(prefix+"File").value="";$(prefix+"Status").textContent="Upload पूरा हुआ।";await refresh();
    }catch(e){$(prefix+"Status").textContent=e.message;alertMsg(e.message)}finally{b.disabled=false}
  };
  refresh();
}
async function superPage(){
  if(!["admin","superadmin","headteacher"].includes(String(role||"").toLowerCase()))return;
  panel("Faculty & Admin Access",'<section class="sm-v102-faculty"><span class="sm-classroom-kicker">PEOPLE &amp; PERMISSIONS</span><h2>Faculty &amp; Admin Access</h2><p>Assign existing registered accounts to a controlled staff role.</p><div class="sm-v102-faculty-form"><label for="smFacultyEmail">Registered account email</label><input id="smFacultyEmail" type="email" placeholder="name@example.com"><label for="smFacultyRole">Role</label><select id="smFacultyRole"><option value="teacher">Teacher</option><option value="admin">Admin</option></select><div id="smFacultyTeacherFields"><label for="smFacultySubjects">Subjects (comma-separated)</label><input id="smFacultySubjects" placeholder="Mathematics, Science"><label for="smFacultyClasses">Classes (comma-separated)</label><input id="smFacultyClasses" placeholder="Class 9, Class 10"></div><button id="smFacultyAssign" class="sm-classroom-primary">Assign Staff Role</button><button id="smFacultyRefresh" class="sm-classroom-secondary">Refresh Staff Roster</button><p id="smFacultyStatus" role="status"></p></div><h3>Current Admin &amp; Teacher Roster</h3><div id="smFacultyRoster" aria-live="polite">Loading roster…</div></section>');
  const roleSelect=$("smFacultyRole"),teacherFields=$("smFacultyTeacherFields"),status=$("smFacultyStatus"),roster=$("smFacultyRoster");
  roleSelect.onchange=()=>{teacherFields.hidden=roleSelect.value!=="teacher";};
  const load=async()=>{roster.textContent="Loading roster…";try{const settled=await Promise.allSettled([call("listAdmins"),call("listTeachers")]);const admins=settled[0].status==="fulfilled"?settled[0].value:{};const teachers=settled[1].status==="fulfilled"?settled[1].value:{};const adminRows=(admins.admins||[]).map(x=>({...x,staffType:"Admin"})),teacherRows=(teachers.teachers||[]).map(x=>({...x,role:"teacher",staffType:"Teacher"}));const rows=[...adminRows,...teacherRows];if(settled[0].status==="rejected"&&settled[1].status==="rejected")throw new Error("Unable to load staff roster.");roster.innerHTML=rows.length?rows.map(x=>'<article class="sm-v102-faculty-row"><div><b>'+esc(x.displayName||x.email||x.uid)+'</b><small>'+esc(x.email||"")+' · '+esc(x.staffType)+'</small>'+(x.staffType==="Teacher"?'<small>Subjects: '+esc((x.subjects||[]).join(", "))+' · Classes: '+esc((x.classes||[]).join(", "))+'</small>':'')+'</div><span>'+esc(x.role||x.staffType)+'</span>'+(x.staffType==="Admin"&&x.role==="admin"?'<button type="button" data-remove-staff="admin" data-uid="'+esc(x.uid)+'">Remove Admin</button>':x.staffType==="Teacher"?'<button type="button" data-remove-staff="teacher" data-uid="'+esc(x.uid)+'">Remove Teacher</button>':'')+'</article>').join(""):'<p>No faculty records returned.</p>';roster.querySelectorAll("[data-remove-staff]").forEach(button=>button.onclick=async()=>{if(!confirm("Remove this staff role?"))return;button.disabled=true;try{if(button.dataset.removeStaff==="admin")await call("removeAdmin",{uid:button.dataset.uid});else await call("removeTeacher",{uid:button.dataset.uid});await load();}catch(error){button.disabled=false;status.textContent=error.message;}});}catch(error){roster.textContent="Roster unavailable: "+error.message;}};
  $("smFacultyAssign").onclick=async()=>{const email=$("smFacultyEmail").value.trim(),kind=roleSelect.value;try{if(!email)throw Error("Registered email is required.");if(kind==="admin")await call("addAdmin",{email});else{const subjects=$("smFacultySubjects").value.split(",").map(x=>x.trim()).filter(Boolean),classes=$("smFacultyClasses").value.split(",").map(x=>x.trim()).filter(Boolean);if(!subjects.length||!classes.length)throw Error("Add at least one subject and one class for a Teacher.");await call("assignTeacher",{email,subjects,classes});}status.textContent="Staff role assigned successfully.";await load();}catch(error){status.textContent=error.message;}};
  $("smFacultyRefresh").onclick=load;await load();
}