import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, signOut, updateProfile, setPersistence, browserLocalPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, getDocs, query, where, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, API_BASE } from "./firebase-config.js";

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
if ("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
const $ = id => document.getElementById(id);
const call = async (name, data = {}) => {
  const current = auth.currentUser;
  if (!current) throw new Error("Please sign in first.");
  const token = await current.getIdToken();
  const response = await fetch(API_BASE.replace(/\/+$/, "") + "/api/" + encodeURIComponent(name), {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({ data })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "Unable to connect to the server.");
  return result.data;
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
try{await setPersistence(auth,browserLocalPersistence)}catch(e){console.warn("StudyMeld: browser persistence unavailable; continuing with default Firebase Auth persistence.",e)}
let user=null, role="student", tab="home", activeQuiz=null, answers={}, timer=null, activeQrStop=null, studentProfile={}, authStateVersion=0;

function friendlyAuthError(error){
  const code=String(error?.code||"");
  const messages={
    "auth/invalid-credential":"Email या password सही नहीं है। दोनों जाँचकर फिर कोशिश करें।",
    "auth/user-not-found":"इस email से account नहीं मिला। पहले account बनाएँ।",
    "auth/wrong-password":"Password सही नहीं है। Forgot Password से नया password बना सकते हैं।",
    "auth/invalid-email":"Email address का format सही नहीं है।",
    "auth/user-disabled":"यह account अभी disabled है। सहायता के लिए StudyMeld support से संपर्क करें।",
    "auth/too-many-requests":"बहुत बार कोशिश हुई है। थोड़ी देर बाद फिर कोशिश करें।",
    "auth/network-request-failed":"Internet connection नहीं मिल रहा। Connection जाँचकर फिर कोशिश करें।",
    "auth/operation-not-allowed":"Email/Password sign-in Firebase project में enabled नहीं है।",
    "auth/email-already-in-use":"इस email से account पहले से बना है। Sign In करें।",
    "auth/weak-password":"Password कम से कम 6 characters का रखें।",
    "auth/popup-blocked":"Google sign-in popup browser ने block किया। Popup allow करके फिर कोशिश करें।",
    "auth/popup-closed-by-user":"Google sign-in बंद हो गया। फिर कोशिश कर सकते हैं।"
  };
  return messages[code]||String(error?.message||"Sign-in में समस्या आई। कृपया फिर कोशिश करें।").replace(/^Firebase: /,"").replace(/ \(auth\/[^)]+\)\.?$/,"");
}
function msg(t,ok=false){const node=$("authMessage");if(!node)return;node.textContent=t;node.className=ok?"success":"error";node.setAttribute("aria-live","polite")}
function alertMsg(t){window.alert(t)}
function panel(title,body){
  const warning=window.__efApiWarning?'<p class="ef-api-status" role="status"><span aria-hidden="true">●</span> आपका account सुरक्षित रूप से sign in है। कुछ online सुविधाएँ server connection बहाल होने पर फिर उपलब्ध होंगी।</p>':"";
  const back=tab!=="home"?'<button id="workspaceBack" class="sm-workspace-back" type="button">← Back</button>':"";
  const heading=tab==="home"?"":'<header class="ef-page-heading"><span class="eyebrow">STUDYMELD • LEARNING WORKSPACE</span><h2>'+esc(title)+'</h2></header>';
  $("view").innerHTML=back+'<section class="panel ef-page-panel '+(tab==="home"?"dashboard-panel":"")+'">'+heading+'<div class="ef-page-body">'+warning+body+'</div></section>';
  const backButton=$("workspaceBack");if(backButton)backButton.onclick=()=>{if(Number(history.state?.smIndex)>0)history.back();else{tab="home";render();}};
}
function dateText(v){if(!v)return "—";const d=new Date(v);return Number.isNaN(d.getTime())?"—":d.toLocaleString("hi-IN")}
function openApp(){ $("publicHome").hidden=true;$("auth").hidden=true;$("app").hidden=false }
function openPublicHome(){ $("publicHome").hidden=false;$("auth").hidden=true;$("app").hidden=true }
function openLogin(){
  const currentPath=location.pathname.replace(/\/+$/,"")||"/";
  if(currentPath!=="/login"&&currentPath!=="/signup")history.pushState({smAuth:true},"","/login");
  $("publicHome").hidden=true;$("auth").hidden=false;$("app").hidden=true;
  const signupRoute=(location.pathname.replace(/\/+$/,"")||"/")==="/signup";
  $("login").hidden=signupRoute;
  $("name").required=signupRoute;
  $("signup").textContent=signupRoute?"Create Account":"Create Student Account";
  $("reset").hidden=signupRoute;
  if(signupRoute)setTimeout(()=>$("name").focus(),0);
}

["landingLogin","landingLoginBottom","landingLoginPlan"].forEach(id=>{const el=$(id);if(el)el.addEventListener("click",openLogin)});
$("loginBack").addEventListener("click",()=>{history.pushState({},"","/");openPublicHome()});
async function startGuest(target){
 const status=$("guestStatus");if(status)status.textContent="Opening guest learning…";
 try{sessionStorage.setItem("ef_guest_target",target);sessionStorage.setItem("ef_guest_class",sessionStorage.getItem("ef_selected_class")||$("guestClass")?.value||"Class 10");sessionStorage.setItem("ef_guest_board",$("guestBoard")?.value||"Other State Board");sessionStorage.setItem("ef_guest_medium",$("guestMedium")?.value||"Hindi");if(auth.currentUser?.isAnonymous){tab=target;render();openApp();return;}await signInAnonymously(auth);}
 catch(e){sessionStorage.removeItem("ef_guest_target");if(status)status.textContent="Guest access is not enabled yet. Sign In, or enable Anonymous sign-in in Firebase Authentication.";}
}
$("landingGuestAI").onclick=()=>startGuest("aichat");
$("landingGuestLab").onclick=()=>startGuest("learning");
$("landingPractice").onclick=()=>startGuest("aichat");
document.querySelectorAll("[data-guest-target]").forEach(b=>b.onclick=()=>startGuest(b.dataset.guestTarget));
$("signup").onclick=async()=>{
  const button=$("signup"),name=$("name").value.trim(),email=$("email").value.trim(),password=$("password").value;
  if(!name||!email||password.length<6){msg("अपना नाम, सही email और कम से कम 6 characters का password भरें।");return}
  button.disabled=true;button.dataset.oldText=button.textContent;button.textContent="Account बना रहे हैं…";msg("");
  try{const c=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(c.user,{displayName:name})}
  catch(e){msg(friendlyAuthError(e))}
  finally{button.disabled=false;button.textContent=button.dataset.oldText||"Create Student Account"}
};
$("login").onclick=async()=>{
  const button=$("login"),email=$("email").value.trim(),password=$("password").value;
  if(!email||!password){msg("अपना email और password दोनों भरें।");(!email?$("email"):$("password")).focus();return}
  button.disabled=true;button.dataset.oldText=button.textContent;button.textContent="Signing in…";msg("");
  try{await signInWithEmailAndPassword(auth,email,password)}
  catch(e){msg(friendlyAuthError(e))}
  finally{button.disabled=false;button.textContent=button.dataset.oldText||"Sign In"}
};
["email","password"].forEach(id=>$(id).addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();$("login").click()}}));
$("togglePassword").onclick=()=>{const field=$("password"),show=field.type==="password";field.type=show?"text":"password";$("togglePassword").textContent=show?"Hide":"Show";$("togglePassword").setAttribute("aria-label",show?"Hide password":"Show password");$("togglePassword").setAttribute("aria-pressed",String(show))};
$("google").onclick=async()=>{const button=$("google");button.disabled=true;button.dataset.oldText=button.textContent;button.textContent="Google sign-in खुल रहा है…";msg("");try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){msg(friendlyAuthError(e))}finally{button.disabled=false;button.textContent=button.dataset.oldText||"Continue with Google"}};
$("reset").onclick=async()=>{try{const email=$("email").value.trim();if(!email)throw Error("Enter your email first.");await sendPasswordResetEmail(auth,email);msg("Password reset link ईमेल पर भेज दिया गया है।",true)}catch(e){msg(e.message)}};
$("profileToggle").onclick=()=>{const menu=$("profileMenu"),open=menu.hidden;menu.hidden=!open;$("profileToggle").setAttribute("aria-expanded",String(open))};
document.addEventListener("click",e=>{if(!e.target.closest(".profile-wrap, [data-bottom=\"profile\"]")){$("profileMenu").hidden=true;$("profileToggle").setAttribute("aria-expanded","false")}});
$("askTutorQuick").onclick=()=>{tab="aichat";render();};
$("menuToggle").onclick=()=>{
  const mobile=window.matchMedia("(max-width: 1023px)").matches;
  if(mobile){const open=!$("app").classList.contains("menu-open");$("app").classList.toggle("menu-open",open);$("menuToggle").setAttribute("aria-expanded",String(open))}
  else $("app").classList.toggle("sidebar-collapsed");
};
$("sidebarOverlay").onclick=closeWorkspaceMenu;
document.addEventListener("keydown",event=>{
  if(event.key!=="Escape")return;
  if($("app").classList.contains("menu-open")){closeWorkspaceMenu();$("menuToggle").focus();return;}
  if(!$("profileMenu").hidden){$("profileMenu").hidden=true;$("profileToggle").setAttribute("aria-expanded","false");$("profileToggle").focus();}
});
window.matchMedia("(max-width: 1023px)").addEventListener("change",event=>{if(!event.matches)closeWorkspaceMenu();});
$("logout").onclick=()=>{if(window.confirm("क्या आप StudyMeld से logout करना चाहते हैं?"))signOut(auth).catch(error=>alertMsg(friendlyAuthError(error)));};

onAuthStateChanged(auth,async u=>{
  const stateVersion=++authStateVersion;
  user=u;if(!u){
    const path=location.pathname.replace(/\/+$/,"")||"/";
    if(path==="/class"||path.startsWith("/class/")){
      const grade=path.split("/")[2]||"10";
      location.replace("./classes.html?class="+encodeURIComponent(grade));return;
    }
    if(path==="/lab"){startGuest("learning");return;}
    if(path==="/login"||path==="/signup"||path==="/dashboard"||path.startsWith("/dashboard/")||new URLSearchParams(location.search).get("signIn")==="course")openLogin();
    else openPublicHome();
    return;
  }
  try{
    let backendReady=true,roleInfo={role:"student"};
    try{roleInfo=await call("ensureStudentRole")}catch(backendError){backendReady=false;window.__efApiWarning=true;console.warn("StudyMeld API unavailable after Firebase sign-in:",backendError)}
    role=roleInfo?.role||"student";
    // Bootstrap promotion is attempted only when the API is reachable.
    if(backendReady&&role==="student"&&!u.isAnonymous){
      try{const promoted=await call("bootstrapFirstAdmin");role=promoted?.role||"superadmin"}catch{}
    }
    // Refresh the authoritative role once after bootstrap; never infer access from the visible label.
    const roleSnap=await getDoc(doc(db,"roles",u.uid));
    if(roleSnap.exists()&&["student","teacher","admin","superadmin"].includes(roleSnap.data().role))role=roleSnap.data().role;
    if(!["student","teacher","admin","superadmin"].includes(role))role="student";
    let profileSnap=await getDoc(doc(db,"roles",u.uid));
    let profile=profileSnap.exists()?profileSnap.data():{};
    studentProfile=profile;
    if(u.isAnonymous&&!profile.className){
      const guestProfile={displayName:"Guest Learner",className:sessionStorage.getItem("ef_guest_class")||"Class 10",board:sessionStorage.getItem("ef_guest_board")||"Other State Board",medium:sessionStorage.getItem("ef_guest_medium")||"Hindi",learningPaths:["school"],batchInterest:false};
      if(backendReady){try{await call("saveStudentProfile",guestProfile);profileSnap=await getDoc(doc(db,"roles",u.uid));profile=profileSnap.exists()?profileSnap.data():guestProfile}catch(guestError){window.__efApiWarning=true;profile=guestProfile;console.warn("Guest profile sync unavailable:",guestError)}}else profile=guestProfile;
      studentProfile=profile;
    }
    if(stateVersion!==authStateVersion)return;
    const displayName=profile.displayName||u.displayName||u.email||"Guest Learner";
    $("identity").textContent=displayName;
    $("avatarInitial").textContent=(displayName.trim().charAt(0)||"U").toLocaleUpperCase("hi-IN");
    $("profileName").textContent=displayName;
    $("profileEmail").textContent=u.email||"";
    if($("profileClass"))$("profileClass").textContent=[profile.className,profile.board,profile.medium].filter(Boolean).join(" • ");
    const goalPill=$("activeGoalPill");if(goalPill)goalPill.textContent=profile.learningPaths?.some(path=>path!=="school")&&!profile.className?"Skills Track":[profile.className,profile.board].filter(Boolean).join(" • ")||"Choose a learning goal";
    $("profileRole").textContent=role==="superadmin"?"Super Admin":role==="admin"?"Admin":role==="teacher"?"Teacher":"Student";
    $("roleBadge").textContent="✓ "+$("profileRole").textContent.toUpperCase();
    $("askTutorQuick").hidden=role!=="student";
    $("profileMenu").hidden=true;
    openApp();
    const currentPath=location.pathname.replace(/\/+$/,"")||"/";
    tab=(currentPath==="/login"||currentPath==="/signup")?"home":tabFromCurrentRoute();
    if(currentPath==="/class"||currentPath.startsWith("/class/")){
      const grade=currentPath.split("/")[2]||"10";
      location.replace("./classes.html?class="+encodeURIComponent(grade));return;
    }
    // Sign-in opens the protected dashboard; class, board and batch choices remain in the learning catalogue.
    if(!u.isAnonymous&&continuePendingCourseEnrollment())return;
    if(u.isAnonymous){const target=sessionStorage.getItem("ef_guest_target");sessionStorage.removeItem("ef_guest_target");sessionStorage.removeItem("ef_guest_class");sessionStorage.removeItem("ef_guest_board");sessionStorage.removeItem("ef_guest_medium");if(["aichat","jack","learning","textbook","notes","pyq","cards"].includes(target))tab=target;}
    render();
  }catch(e){
    if(stateVersion!==authStateVersion)return;
    console.error("StudyMeld workspace setup failed after sign-in:",e);
    window.__efApiWarning=true;role="student";openApp();
    panel("You are signed in",'<p>Your Firebase sign-in session is active, but the workspace could not finish loading because a data service did not respond. Your account has not been signed out.</p><button id="retryRoleVerification" class="primary" type="button">Try again ↗</button>');
    $("retryRoleVerification").onclick=()=>window.location.reload();
  }
});

function continuePendingCourseEnrollment(){
  const courseId=sessionStorage.getItem("sm_pending_course_id");
  if(!courseId)return false;
  sessionStorage.removeItem("sm_pending_course_id");
  location.replace("./courses.html?enrol="+encodeURIComponent(courseId));
  return true;
}
async function showStudentProfileSetup(current,profile={}){
  const tracks=[
    ["school","School Classes (6–12)","Class-wise learning, board and subject support"],
    ["spoken-english","Spoken English","A1 foundations, conversation and speaking practice"],
    ["prompt-engineering","Prompt Engineering","Write, test and improve reliable AI prompts"],
    ["ai-workflow-automation","AI Workflow Automation","Design safe, useful no-code and code workflows"],
    ["ai-content-media","AI Content & Media","Create and evaluate text, image and media workflows"],
    ["ai-agents-chatbots","AI Agents & Chatbots","Build assistants with tools and clear safeguards"],
    ["rag","Retrieval-Augmented Generation (RAG)","Connect language models to trusted information"],
    ["python-ai-data","Python for AI & Data","Programming, data handling and practical projects"],
    ["fine-tuning","Fine-Tuning & Model Customization","Understand datasets, adaptation and evaluation"],
    ["machine-learning","Machine Learning","Learn data, features, training and evaluation"],
    ["deep-learning","Deep Learning","Explore neural networks and model training"],
    ["natural-language-processing","Natural Language Processing","Work with text, language and evaluation"],
    ["computer-vision","Computer Vision","Understand image data and visual models"],
    ["data-science-analytics","Data Science & Analytics","Explore data cleaning, analysis and communication"],
    ["ai-ethics-safety","AI Ethics & Safety","Privacy, fairness, security and human oversight"],
    ["voice-audio-ai","Voice & Audio AI","Speech, audio processing and responsible use"],
    ["vector-databases","Vector Databases","Embeddings, similarity search and data design"],
    ["mlops","MLOps","Model testing, deployment and monitoring"],
    ["web-development","Web Development","Build accessible websites with HTML, CSS and JavaScript"]
  ];
  const legacyMap={"artificial-intelligence":"prompt-engineering","python-programming":"python-ai-data","html-css":"web-development","javascript":"web-development","law-awareness":"ai-ethics-safety","digital-literacy":"ai-ethics-safety","computer-basics":"python-ai-data","communication-skills":"spoken-english"};
  const existing=Array.isArray(profile.learningPaths)&&profile.learningPaths.length?profile.learningPaths.map(x=>legacyMap[x]||x):(profile.className?["school"]:[]);
  const selected=new Set(existing);
  const options=tracks.map(([id,label,description])=>'<label class="profile-track-option"><input type="checkbox" name="learningPath" value="'+id+'" '+(selected.has(id)?"checked":"")+'><span><b>'+esc(label)+'</b><small>'+esc(description)+'</small></span></label>').join("");
  panel("Choose Your Learning Path",'<div class="profile-setup-card"><span class="eyebrow">STUDYMELD • PERSONAL LEARNING SETUP</span><h2>What would you like to learn?</h2><p>Select one or more learning paths, then use the Save &amp; Continue button at the bottom to finish this one-time setup and open your dashboard.</p><label for="studentFullName">Full Name</label><input id="studentFullName" maxlength="80" value="'+esc(profile.displayName||current.displayName||"")+'" placeholder="Your full name"><fieldset class="profile-track-fieldset"><legend>Choose your interests</legend><div class="profile-track-grid">'+options+'</div></fieldset><section id="schoolDetails" class="profile-school-details"><h3>School details</h3><p>These are needed only if you select School Classes.</p><label for="studentClassName">Class</label><select id="studentClassName">'+[6,7,8,9,10,11,12].map(n=>'<option value="Class '+n+'" '+(String(profile.className||"Class 10").toLowerCase().includes(String(n))?"selected":"") +'>Class '+n+'</option>').join("")+'</select><label for="studentBoard">Board</label><select id="studentBoard">'+["CBSE","Bihar Board","UP Board","Jharkhand Board","ICSE","Maharashtra Board","Other State Board"].map(x=>'<option '+((profile.board||"Bihar Board")===x?"selected":"")+'>'+x+'</option>').join("")+'</select><label for="studentMedium">Learning Medium</label><select id="studentMedium">'+["Hindi","English","Hinglish"].map(x=>'<option '+((profile.medium||"Hindi")===x?"selected":"")+'>'+x+'</option>').join("")+'</select></section><section class="profile-batch-details"><label class="profile-batch-choice"><input type="checkbox" id="batchInterest" '+(profile.batchInterest===true?"checked":"")+'> I am interested in joining a guided batch when one is available</label><div id="batchDetails" '+(profile.batchInterest===true?"":"hidden")+'><label for="batchCategory">Which batch interests you?</label><select id="batchCategory"><option value="spoken-english" '+(profile.batchCategory==="spoken-english"?"selected":"")+'>Spoken English</option><option value="programming" '+(profile.batchCategory==="programming"?"selected":"")+'>Programming</option><option value="school" '+(profile.batchCategory==="school"?"selected":"")+'>School support</option><option value="other" '+(profile.batchCategory==="other"?"selected":"")+'>Other</option></select><p class="hint">This saves your interest only. It does not book a batch; available schedules will be shown after they are published.</p></div></section><label for="spokenEnglishLevel">Spoken English level (if selected)</label><select id="spokenEnglishLevel"><option value="beginner" '+(profile.spokenEnglishLevel==="beginner"?"selected":"")+'>Beginner</option><option value="intermediate" '+(profile.spokenEnglishLevel==="intermediate"?"selected":"")+'>Intermediate</option><option value="advanced" '+(profile.spokenEnglishLevel==="advanced"?"selected":"")+'>Advanced</option></select><button id="saveStudentProfile" class="success-action" style="position:sticky;bottom:12px;z-index:5;width:100%;box-shadow:0 8px 24px rgba(10,55,105,.22)">Save &amp; Continue to Dashboard</button><p id="profileSetupStatus" class="hint" role="status"></p></div>');
  const schoolSelected=()=>Array.from(document.querySelectorAll('input[name="learningPath"]:checked')).some(x=>x.value==="school");
  const syncFields=()=>{$("schoolDetails").hidden=!schoolSelected();$("batchDetails").hidden=!$("batchInterest").checked;};
  document.querySelectorAll('input[name="learningPath"]').forEach(x=>x.addEventListener("change",syncFields));
  $("batchInterest").addEventListener("change",syncFields);
  syncFields();
  $("saveStudentProfile").onclick=async()=>{
    const button=$("saveStudentProfile"),displayName=$("studentFullName").value.trim();
    const learningPaths=Array.from(document.querySelectorAll('input[name="learningPath"]:checked')).map(x=>x.value);
    const isSchool=learningPaths.includes("school");
    const className=isSchool?$("studentClassName").value.trim():"";
    const board=isSchool?$("studentBoard").value:"";
    const medium=isSchool?$("studentMedium").value:"";
    const batchInterest=$("batchInterest").checked;
    const batchCategory=batchInterest?$("batchCategory").value:"";
    const spokenEnglishLevel=$("spokenEnglishLevel").value;
    if(displayName.length<2){$("profileSetupStatus").textContent="Please enter your full name.";return;}
    if(!learningPaths.length){$("profileSetupStatus").textContent="Select at least one learning path.";return;}
    if(isSchool&&!className){$("profileSetupStatus").textContent="Choose your school class.";return;}
    button.disabled=true;button.textContent="Saving your setup…";$("profileSetupStatus").textContent="Saving your learning setup…";
    try{
      const saved=await call("saveStudentProfile",{displayName,className,board,medium,learningPaths,batchInterest,batchCategory,spokenEnglishLevel});
      studentProfile=saved;
      await updateProfile(current,{displayName:saved.displayName});
      $("identity").textContent=saved.displayName;$("avatarInitial").textContent=saved.displayName.charAt(0).toLocaleUpperCase("hi-IN");$("profileName").textContent=saved.displayName;
      if($("profileClass"))$("profileClass").textContent=[saved.className,saved.board,saved.medium].filter(Boolean).join(" • ");
      if(continuePendingCourseEnrollment())return;
      render();
    }catch(e){$("profileSetupStatus").textContent=e.message;button.disabled=false;button.textContent="Save & Continue to Dashboard";}
  };
}
const studentTabs=[["home","Dashboard"],["courses","My Courses / Batches"],["certificates","My Certificates"],["progress","My Progress"],["aichat","Chat"],["jack","Spoken English (Jack)"],["adaptive","Adaptive Tutor"],["notesmaker","AI Notes & PDF"],["studyvault","Study Vault"],["learning","Interactive Lab"],["textbook","Textbook QR Scanner"],["studyplan","Study Plan & Goals"],["notices","Notices"],["quiz","Online Tests"],["notes","Notes & PYQs"],["pyq","Previous Year Papers"],["leaderboard","Leaderboard"],["results","My Results"],["doubts","Ask a Question"],["tasks","Daily Goals"],["planner","Study Planner"],["cards","Flashcards & Revision"]];
function closeWorkspaceMenu(){
  $("app").classList.remove("menu-open");
  $("menuToggle").setAttribute("aria-expanded","false");
}
function routeUrlForTab(nextTab){
  if(nextTab==="learning")return "/lab";
  if(nextTab==="home")return "/dashboard";
  return "/dashboard?tab="+encodeURIComponent(nextTab);
}
function tabFromCurrentRoute(){
  const path=location.pathname.replace(/\/+$/,"")||"/";
  if(path==="/lab")return "learning";
  if(path==="/dashboard"){
    const requested=new URLSearchParams(location.search).get("tab")||"home";
    return /^[a-z][a-z0-9_-]{0,40}$/i.test(requested)?requested:"home";
  }
  return "home";
}
function render(){
  const targetUrl=routeUrlForTab(tab);
  const currentUrl=location.pathname+location.search;
  if(!window.__smHandlingPop&&currentUrl!==targetUrl){
    const oldIndex=Number(history.state?.smIndex);
    history.pushState({smTab:tab,smIndex:Number.isFinite(oldIndex)?oldIndex+1:0},"",targetUrl);
  }
  window.__smHandlingPop=false;
  if(tab!=="textbook"&&activeQrStop){activeQrStop();activeQrStop=null;}
  let tabs=studentTabs;

  if(role==="teacher")tabs=[["home","Dashboard"],["notices","Notices"],["teacher","Teacher Workspace"],["analytics","Performance Reports"]];
  if(role==="admin")tabs=[["home","Dashboard"],["notices","Notices"],["teacher","Teacher Workspace"],["analytics","Performance Reports"],["pyqdiscover","Content Discovery"],["admin","Course & Content Management"],["activity","Activity Log"]];
  if(role==="superadmin")tabs=[["home","Dashboard"],["overview","Institution Report"],["notices","Notices"],["teacher","Teacher Workspace"],["analytics","Performance Reports"],["pyqdiscover","Content Discovery"],["admin","Course & Content Management"],["activity","Activity Log"],["super","System Control"]];
  const pages={overview:superOverviewPage,certificates:courseCertificatesPage,progress:studentProgressPage,analytics:teacherAnalyticsPage,activity:adminActivityPage,pyqdiscover:pyqDiscoveryAdminPage,home:role==="superadmin"?superHomePage:role==="admin"?adminHomePage:homePage,courses:()=>{window.location.href="./courses.html";return Promise.resolve();},aichat:()=>window.aiChatPage(),jack:()=>window.jackSpokenPage(),adaptive:()=>window.adaptiveTutorPage(),notesmaker:()=>window.studentNotesGeneratorPage(),studyvault:()=>window.studyVaultPage(),learning:()=>window.learningLabPage(),textbook:textbookQrPage,studyplan:()=>window.studyPlanPage(),ainotes:()=>window.aiNotesPage(),notices:importantNoticesPage,quiz:quizPage,notes:notesPage,pyq:pyqPage,leaderboard:leaderboardPage,results:resultsPage,doubts:doubtsPage,teacher:teacherPage,tasks:tasksPage,planner:plannerPage,cards:cardsPage,admin:adminPage,aiquestions:aiQuestionBankPage,createquiz:createQuizPage,objectivebuilder:()=>quizBuilderPage("objective"),subjectivebuilder:()=>quizBuilderPage("subjective"),notesupload:()=>contentUploadPage("note"),pyqupload:()=>contentUploadPage("pyq"),super:superPage};
  // Enforce role boundaries for sidebar and internal routes alike; hiding a tab alone is not authorization.
  const studentPageIds=new Set(studentTabs.map(x=>x[0]));
  const teacherPageIds=new Set(["home","notices","teacher","analytics"]);
  const adminPageIds=new Set(["home","notices","teacher","analytics","pyqdiscover","admin","activity","createquiz","aiquestions","objectivebuilder","subjectivebuilder","notesupload","pyqupload"]);
  const superPageIds=new Set([...adminPageIds,"overview","super"]);
  const allowedPageIds=role==="student"?studentPageIds:role==="teacher"?teacherPageIds:role==="admin"?adminPageIds:superPageIds;
  if(!allowedPageIds.has(tab))tab="home";
  const navGroups = role==="student" ? [
    {title:"OVERVIEW", ids:["home"]},
    {title:"LEARN & PRACTICE", ids:["courses","aichat","jack","learning","notes","cards","textbook"]},
    {title:"PROGRESS", ids:["studyplan"]}
  ] : [
    {title:"OVERVIEW", ids:["home","overview"]},
    {title:"LEARN", ids:["courses","aichat","jack","adaptive","notesmaker","studyvault","learning","textbook","studyplan","ainotes","notes","pyq","notices"]},
    {title:"PRACTICE", ids:["quiz","createquiz","aiquestions","objectivebuilder","subjectivebuilder","results","certificates","progress","leaderboard","doubts","tasks","planner","cards"]},
    {title:"MANAGE", ids:["teacher","analytics","pyqdiscover","admin","activity","super"]}
  ];
  const navIcon={overview:"◈",home:"⌂",courses:"▣",aichat:"✦",jack:"J",adaptive:"◎",notesmaker:"▤",studyvault:"▣",learning:"⚗",textbook:"⌕",studyplan:"▤",ainotes:"▤",notices:"◉",quiz:"▣",notes:"▧",pyq:"▤",leaderboard:"♛",results:"◷",certificates:"▤",doubts:"?",tasks:"✓",planner:"▦",cards:"▣",teacher:"▤",admin:"⚙",super:"♜",progress:"↗",analytics:"▥",activity:"◷",pyqdiscover:"⌕"};
  $("nav").innerHTML=navGroups.map(group=>{
    const items=tabs.filter(x=>group.ids.includes(x[0]));
    return items.length?'<div class="nav-group"><div class="nav-section-label">'+group.title+'</div>'+items.map(x=>'<button data-tab="'+x[0]+'" class="nav-link '+(tab===x[0]?"active":"")+'"><span class="nav-icon">'+(navIcon[x[0]]||"•")+'</span><span>'+x[1]+'</span></button>').join("")+'</div>':"";
  }).join("")+(role==="student"?'<div class="nav-group"><div class="nav-section-label">EXPLORE</div><a class="nav-link" href="./batches.html"><span class="nav-icon">◈</span><span>Batches & Goals</span></a></div>':"");
  const bottomItems=role==="student"?[["home","Home","⌂"],["courses","Courses","▣"],["aichat","Chat","✦"],["jack","Jack","J"],["profile","Profile","●"]]:[["home","Home","⌂"],["teacher","Workspace","▤"],["admin","Manage","⚙"],["profile","Profile","●"]];
  const bottom=$("mobileBottomNav");
  if(bottom){
    bottom.hidden = ["quiz"].includes(tab);
    bottom.innerHTML=bottomItems.map(x=>'<button type="button" data-bottom="'+x[0]+'" class="'+((x[0]===tab)?"active":"")+'"><span>'+x[2]+'</span><small>'+x[1]+'</small></button>').join("");
    bottom.querySelectorAll("[data-bottom]").forEach(b=>b.onclick=()=>{const target=b.dataset.bottom;if(target==="profile"){const menu=$("profileMenu");menu.hidden=!menu.hidden;$("profileToggle").setAttribute("aria-expanded",String(!menu.hidden));return}tab=target;render();});
  }
  $("nav").querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();closeWorkspaceMenu()});
  (pages[tab]||homePage)().catch(e=>panel("Error",'<p class="error">'+esc(e.message)+"</p>"));
}
window.addEventListener("popstate",event=>{if(!$("app")||$("app").hidden)return;tab=event.state?.smTab?String(event.state.smTab):tabFromCurrentRoute();window.__smHandlingPop=true;render();});
async function superOverviewPage(){
  const [quizSnap,admins,students]=await Promise.all([
    getDocs(collection(db,"quizzes")),
    call("listAdmins").catch(()=>({admins:[]})),
    call("listStudents").catch(()=>({students:[]}))
  ]);
  const publishedQuizzes = quizSnap.docs.filter(d => d.data().status === "published").length;
  panel("Super Admin Overview",'<div class="admin-welcome"><span class="eyebrow">STUDYMELD • SYSTEM CONTROL</span><h2>Your Institution, One Control Center</h2><p>Users, teachers, quizzes और learning operations पर नज़र रखें।</p><div class="overview-actions"><button data-super-admin>Admin Management</button><button data-super-tools>Open Admin Dashboard</button></div></div><div class="grid"><div class="stat"><strong>'+Number(students.students?.length||0)+'</strong><span>Registered Students</span></div><div class="stat"><strong>'+Number(admins.admins?.length||0)+'</strong><span>Admins & Super Admins</span></div><div class="stat"><strong>'+publishedQuizzes+'</strong><span>Published Quizzes</span></div></div><div class="super-welcome-note"><b>Super Admin Access</b><p>यह workspace केवल संस्थान के मुख्य नियंत्रण के लिए है। Student dashboard अलग account role में ही उपलब्ध होगा।</p></div>');
  $("view").querySelector("[data-super-admin]").onclick=()=>{tab="super";render()};
  $("view").querySelector("[data-super-tools]").onclick=()=>{tab="admin";render()};
}
async function superHomePage(){
  const [quizSnap,studentData,adminData,gradeData]=await Promise.all([getDocs(query(collection(db,"quizzes"),where("status","==","published"))),call("listStudents").catch(()=>({students:[]})),call("listAdmins").catch(()=>({admins:[]})),call("listSubjectiveSubmissions").catch(()=>({submissions:[]}))]);
  const published=quizSnap.docs.filter(d=>d.data().status==="published").length;
  panel("Dashboard",'<div class="admin-welcome"><span class="eyebrow">STUDYMELD • मुख्य व्यवस्थापक</span><h2>आपका संस्थान Dashboard</h2><p>Manage tests, students, teachers, and learning resources in one place.</p><div class="overview-actions"><button data-super-create>＋ Create New Test</button><button data-super-teacher>Teacher Workspace</button><button data-super-manage>Admin Settings</button></div></div><div class="grid"><div class="stat"><strong>'+studentData.students.length+'</strong><span>Total Students</span></div><div class="stat"><strong>'+adminData.admins.length+'</strong><span>Teachers / Administrators</span></div><div class="stat"><strong>'+quizSnap.size+'</strong><span>Total Tests</span></div><div class="stat"><strong>'+published+'</strong><span>Published Tests</span></div><div class="stat"><strong>'+gradeData.submissions.reduce((n,x)=>n+x.questions.length,0)+'</strong><span>Answers to Review</span></div></div><div class="dashboard-shortcuts"><button data-super-notes>Add Notes</button><button data-super-pyq>Add Previous Year Papers</button><button data-super-results>View Test Results</button></div>');
  const go=(selector,target)=>$("view").querySelector(selector).onclick=()=>{tab=target;render()};
  go("[data-super-create]","createquiz");go("[data-super-teacher]","teacher");go("[data-super-manage]","super");go("[data-super-notes]","notesupload");go("[data-super-pyq]","pyqupload");go("[data-super-results]","admin");
}

async function studentProgressPage(){
  const [stats,results]=await Promise.all([call("getStudentProgress"),call("getMyResults")]);
  const weak=stats.weakTopics||[];
  const topics=weak.map(x=>{
    const accuracy=Math.min(100,Math.max(0,Number(x.accuracy)||0));
    const status=accuracy>=85?"Mastered":accuracy>=65?"Building confidence":"Needs review";
    return '<article class="ef-mastery-row"><div class="ef-mastery-head"><b>'+esc(x.topic)+'</b><span>'+accuracy+'% • '+status+'</span></div><div class="ef-mastery-track"><span style="width:'+accuracy+'%"></span></div><small>'+esc(x.correct)+' correct of '+esc(x.total)+' attempts</small></article>';
  }).join("");
  const recent=(results.results||[]).slice(0,12).map(x=>'<article class="item"><b>'+esc(x.title||"Quiz")+'</b><p>'+(x.released?esc(x.score)+' / '+esc(x.total)+' Marks':"Result अभी जारी नहीं हुआ")+'</p></article>').join("");
  const recommended=weak.length?'<section class="ef-focus-recommendation"><span class="eyebrow">YOUR NEXT FOCUS</span><h3>'+esc(weak[0].topic)+'</h3><p>इस topic के notes दोबारा पढ़ें, फिर 5–10 practice questions हल करें। इसके बाद Progress फिर देखें।</p></section>':'<section class="ef-focus-recommendation"><span class="eyebrow">YOUR NEXT FOCUS</span><h3>Keep building your mastery</h3><p>एक chapter चुनें, थोड़ा अभ्यास करें और अपनी समझ को नियमित रूप से जाँचें।</p></section>';
  panel("मेरी पढ़ाई की Progress",'<div class="grid"><div class="stat"><strong>'+stats.attempts+'</strong><span>Quiz शुरू किए</span></div><div class="stat"><strong>'+stats.completed+'</strong><span>Quiz पूरे किए</span></div><div class="stat"><strong>'+stats.score+'/'+stats.total+'</strong><span>कुल Marks</span></div><div class="stat"><strong>'+stats.accuracy+'%</strong><span>सही उत्तर</span></div></div>'+recommended+'<section class="item"><h3>Topic Mastery</h3><p class="hint">प्रदर्शन के आधार पर topics की स्थिति। यह अभ्यास के परिणामों पर आधारित है, कोई परीक्षा-गारंटी नहीं।</p>'+(topics||'<p>अभी पर्याप्त विषय-आधारित परिणाम उपलब्ध नहीं हैं। Quiz पूरा करने के बाद यहाँ mastery दिखाई देगी।</p>')+'</section><section class="item"><h3>हाल के Quiz</h3>'+(recent||'<p>अभी कोई Quiz Attempt नहीं किया।</p>')+'</section>');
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
async function courseCertificatesPage(){
  let data;
  try{data=await call("getMyCourseCertificates")}catch(error){
    panel("My Certificates",'<div class="empty-state">Certificates could not be loaded right now. Please try again.</div>');
    return;
  }
  const certificates=Array.isArray(data.certificates)?data.certificates:[];
  const courseNames={
    "artificial-intelligence":"Artificial Intelligence Foundations",
    "python-programming":"Python Programming",
    "html-css":"HTML & CSS Web Design",
    "javascript":"JavaScript Essentials",
    "law-awareness":"Law & Citizens’ Rights Awareness",
    "spoken-english":"Spoken English",
    "digital-literacy":"Digital Literacy",
    "computer-basics":"Computer Fundamentals",
    "communication-skills":"Communication & Interview Skills"
  };
  Object.assign(courseNames,{"prompt-engineering":"Prompt Engineering","ai-workflow-automation":"AI Workflow Automation","ai-content-media":"AI Content & Media Generation","api-integration-agents":"API Integration: AI Agents & Chatbots","rag-systems":"RAG (Retrieval-Augmented Generation)","python-ai-data":"Python for AI & Data Handling","fine-tuning-models":"Fine-Tuning Models","machine-learning":"Machine Learning","deep-learning":"Deep Learning","natural-language-processing":"Natural Language Processing (NLP)","computer-vision":"Computer Vision","data-science-analytics":"Data Science & Analytics","ai-ethics-safety":"AI Ethics & Safety","voice-audio-ai":"Voice & Audio AI","vector-databases":"Vector Databases","mlops-deployment":"MLOps","class-6":"Class 6 Learning Batch","class-7":"Class 7 Learning Batch","class-8":"Class 8 Learning Batch","class-9":"Class 9 Learning Batch","class-10":"Class 10 Learning Batch","class-11":"Class 11 Learning Batch","class-12":"Class 12 Learning Batch"});
  const rows=certificates.map((c,index)=>c.status==="pending_review"?'<article class="item certificate-history-card"><div class="question-head"><div><span class="eyebrow">CERTIFICATE APPLICATION</span><h3>'+esc(courseNames[c.courseId]||c.courseId)+'</h3></div><span class="pill">Pending Admin approval</span></div><p><b>Final score:</b> '+esc(c.score)+'%</p><p>Your passing result has been submitted. Your certificate will appear here after an Admin approves it.</p><small>Submitted: '+(c.submittedAt?dateText(c.submittedAt):"—")+'</small></article>':'<article class="item certificate-history-card"><div class="question-head"><div><span class="eyebrow">STUDYMELD CERTIFICATE</span><h3>'+esc(courseNames[c.courseId]||c.courseId)+'</h3></div><span class="pill">'+esc(c.status||"issued")+'</span></div><p><b>Certificate ID:</b> '+esc(c.certificateId)+'</p><p><b>Final score:</b> '+esc(c.score)+'%</p><p><b>Issued:</b> '+(c.issuedAt?dateText(c.issuedAt):"—")+'</p><div class="overview-actions"><button data-print-certificate="'+index+'">Print / Save PDF</button><a class="text-button" target="_blank" rel="noopener" href="./verify-certificate.html?id='+encodeURIComponent(c.certificateId)+'">Verify certificate ↗</a></div></article>').join("");
  panel("My Certificates",'<div class="dashboard-hero"><span class="eyebrow">YOUR ACHIEVEMENTS</span><h2>Certificates you have earned</h2><p>A score of at least 75% sends your result for Admin approval. Once approved, use Print / Save PDF to keep your certificate.</p></div><div class="grid"><div class="stat"><strong>'+certificates.filter(c=>c.status==="valid").length+'</strong><span>Certificates issued</span></div><div class="stat"><strong>'+certificates.filter(c=>c.status==="pending_review").length+'</strong><span>Pending Admin approval</span></div><div class="stat"><strong>75%</strong><span>Minimum passing score</span></div></div>'+ (rows||'<div class="empty-state"><h3>No certificates yet</h3><p>Complete a 50-question course final assessment with 75% or more. Your passing result will appear here for Admin review.</p><a class="text-button" href="./courses.html">Explore courses →</a></div>'));
  $("view").querySelectorAll("[data-print-certificate]").forEach(button=>button.addEventListener("click",()=>{
    const c=certificates[Number(button.dataset.printCertificate)];
    if(!c)return;
    const safe=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const popup=window.open("","_blank","width=1000,height=760");
    if(!popup){alert("Please allow pop-ups to print your certificate.");return;}
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>StudyMeld Certificate</title><style>*{box-sizing:border-box}body{margin:0;padding:30px;background:#f5f7fb;font-family:Georgia,serif;color:#17304e}.certificate{max-width:900px;min-height:590px;margin:0 auto;padding:54px 48px;text-align:center;background:#fffdf5;border:12px double #b49a59;outline:1px solid #173b67;outline-offset:-22px}.brand{font:800 25px Arial;color:#087fae;letter-spacing:.04em}.eyebrow{font:700 12px Arial;letter-spacing:.2em;color:#6b7890;margin-top:34px}.certificate h1{font-size:36px;color:#a68d4c;margin:20px 0}.name{font-size:38px;font-style:italic;color:#173b67;border-bottom:1px solid #b49a59;display:inline-block;padding:8px 35px}.course{font:bold 23px Arial;margin:25px 0}.meta{font:13px Arial;color:#586a7c;line-height:1.9}@media print{body{padding:0;background:white}.certificate{min-height:96vh;max-width:none;break-inside:avoid}}</style></head><body><main class="certificate"><div class="brand">StudyMeld</div><div class="eyebrow">CERTIFICATE OF COMPLETION</div><h1>This is proudly presented to</h1><div class="name">'+safe(c.studentName)+'</div><p>for successfully completing</p><div class="course">'+safe(courseNames[c.courseId]||c.courseId)+'</div><p>with a final assessment score of <b>'+safe(c.score)+'%</b>.</p><div class="meta">Certificate ID: '+safe(c.certificateId)+'<br>Issued: '+safe(c.issuedAt?dateText(c.issuedAt):"—")+'<br>Digitally issued by StudyMeld Certification Office</div></main><script>window.onload=()=>window.print()<\/script></body></html>');
    popup.document.close();
  }));
}
async function adminHomePage(){
  const [studentsData,adminsData,noticesData,catalogueData]=await Promise.all([
    call("listStudents").catch(()=>({students:[]})),
    call("listAdmins").catch(()=>({admins:[]})),
    call("listNotices").catch(()=>({notices:[]})),
    fetch(API_BASE.replace(/\/+$/,"")+"/api/public/course-catalog").then(response=>response.ok?response.json():({courses:[]})).catch(()=>({courses:[]}))
  ]);
  const studentCount=Array.isArray(studentsData.students)?studentsData.students.length:0;
  const adminCount=Array.isArray(adminsData.admins)?adminsData.admins.length:0;
  const courseCount=Array.isArray(catalogueData.courses)?catalogueData.courses.length:0;
  const noticeCount=Array.isArray(noticesData.notices)?noticesData.notices.length:0;
  panel("Admin Dashboard",'<div class="admin-welcome"><span class="eyebrow">STUDYMELD • ADMINISTRATION</span><h2>Manage learning, not student enrolment</h2><p>Publish and maintain courses, lessons, batches, assessments, certificates and learner communications from one workspace.</p><div class="overview-actions"><button type="button" data-admin-open="admin">Open Course & Content Management</button><button type="button" data-admin-open="teacher">Open Teacher Workspace</button></div></div><div class="grid"><div class="stat"><strong>'+studentCount+'</strong><span>Registered Students</span></div><div class="stat"><strong>'+adminCount+'</strong><span>Administrators</span></div><div class="stat"><strong>'+courseCount+'</strong><span>Available Programmes</span></div><div class="stat"><strong>'+noticeCount+'</strong><span>Notices</span></div></div><section class="sm-dashboard-section"><div class="sm-dashboard-section-head"><div><span class="eyebrow">ADMIN OPERATIONS</span><h3>Management shortcuts</h3><p>Use the appropriate workspace for each task.</p></div></div><div class="sm-dashboard-tool-grid"><button type="button" data-admin-open="admin"><span>▣</span><b>Courses & Content</b><small>Manage course catalogue, lessons and learning resources</small></button><button type="button" data-admin-open="teacher"><span>▤</span><b>Teacher Workspace</b><small>Review student doubts and submitted work</small></button><button type="button" data-admin-open="analytics"><span>▥</span><b>Performance Reports</b><small>Review learning and assessment performance</small></button><button type="button" data-admin-open="activity"><span>◷</span><b>Activity Log</b><small>Review recent administrative activity</small></button></div></section>');
  $("view").querySelectorAll("[data-admin-open]").forEach(button=>button.addEventListener("click",()=>{tab=button.dataset.adminOpen;render()}));
}
async function homePage(){
  if(role==="student"){
    const [enrollmentData,catalogueData,progressData,resultData]=await Promise.all([
      call("getMyCourseEnrollments").catch(()=>({enrollments:[]})),
      fetch(API_BASE.replace(/\/+$/,"")+"/api/public/course-catalog").then(response=>response.ok?response.json():({courses:[]})).catch(()=>({courses:[]})),
      call("getStudentProgress").catch(()=>null),
      call("getMyResults").catch(()=>({results:[]}))
    ]);
    const catalogue=new Map((catalogueData.courses||[]).map(course=>[course.id,course]));
    const enrolledRows=Array.isArray(enrollmentData.enrollments)?enrollmentData.enrollments:[];
    const enrolledCards=enrolledRows.map(enrollment=>{
      const course=catalogue.get(enrollment.courseId)||{title:enrollment.courseId,duration:"Self-paced"};
      const total=Math.max(0,Number(enrollment.lessonCount)||0),done=Math.max(0,Number(enrollment.completedLessons)||0);
      const percent=total?Math.round(done/total*100):0;
      return '<article class="sm-enrolled-card"><div class="sm-enrolled-card-top"><span class="sm-enrolled-type">'+esc(course.category||"ENROLLED BATCH")+'</span><span class="sm-enrolled-status">'+(enrollment.passed?"Completed":"Enrolled")+'</span></div><h4>'+esc(course.title||enrollment.courseId)+'</h4><p>'+esc(course.duration||"Self-paced")+' · '+(total?done+" / "+total+" lessons completed":"Lessons are being prepared")+'</p><div class="sm-enrolled-progress"><span style="width:'+percent+'%"></span></div><a href="./courses.html?enrol='+encodeURIComponent(enrollment.courseId)+'">Continue this batch ↗</a></article>';
    }).join("");
    const labels={"school":"School Classes","spoken-english":"Spoken English","artificial-intelligence":"AI Academy","python-programming":"Python Programming","html-css":"HTML & CSS","javascript":"JavaScript","law-awareness":"Law Awareness","digital-literacy":"Digital Literacy","computer-basics":"Computer Basics","communication-skills":"Communication Skills"};
    const chosen=Array.isArray(studentProfile.learningPaths)?studentProfile.learningPaths:[];
    const skillCards=chosen.filter(id=>id!=="school").map(id=>'<a class="sm-dashboard-track" href="./batches.html"><span class="sm-track-mark">'+esc((labels[id]||id).slice(0,2).toUpperCase())+'</span><span><b>'+esc(labels[id]||id)+'</b><small>Open available batches and enrol</small></span><span aria-hidden="true">↗</span></a>').join("");
    const classNumber=String(studentProfile.className||"").match(/\d+/)?.[0]||"";
    const released=(resultData.results||[]).filter(item=>item.released);
    const marks=released.reduce((sum,item)=>sum+Number(item.score||0),0);
    const totalMarks=released.reduce((sum,item)=>sum+Number(item.total||0),0);
    const accuracy=totalMarks?Math.round(marks/totalMarks*100):null;
    const weeklyGoal=Math.max(1,Number(studentProfile.weeklyGoal)||6);
    const weeklySessions=progressData?.weeklySessions!=null&&Number.isFinite(Number(progressData.weeklySessions))?Number(progressData.weeklySessions):null;
    const doubtsSolved=progressData?.doubtsSolved!=null&&Number.isFinite(Number(progressData.doubtsSolved))?Number(progressData.doubtsSolved):(progressData?.aiDoubtsSolved!=null&&Number.isFinite(Number(progressData.aiDoubtsSolved))?Number(progressData.aiDoubtsSolved):null);
    const streak=progressData?.streak!=null&&Number.isFinite(Number(progressData.streak))?Number(progressData.streak):(studentProfile.streak!=null&&Number.isFinite(Number(studentProfile.streak))?Number(studentProfile.streak):null);
    const statCard=(icon,title,value,detail,kind="",extra="")=>'<article class="sm-dashboard-stat '+kind+'"><span class="sm-stat-icon" aria-hidden="true">'+icon+'</span><div class="sm-stat-copy"><span>'+title+'</span><strong>'+value+'</strong><small>'+detail+'</small>'+extra+'</div></article>';
    const weeklyValue=weeklySessions===null?"Start":Math.min(weeklySessions,weeklyGoal)+"/"+weeklyGoal;
    const weeklyDetail=weeklySessions===null?"Start a study session":Math.min(100,Math.round(weeklySessions/weeklyGoal*100))+"% of weekly goal";
    const weeklyPercent=weeklySessions===null?0:Math.min(100,Math.max(0,Math.round(weeklySessions/weeklyGoal*100)));
    const weeklyBar=weeklySessions===null?"":'<span class="sm-stat-progress" role="progressbar" aria-label="Weekly study goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+weeklyPercent+'"><i style="width:'+weeklyPercent+'%"></i></span>';
    const stats='<section class="sm-dashboard-stats" aria-label="Your learning statistics">'+
      statCard("◷","Weekly Study Goal",weeklyValue,weeklyDetail,"stat-sky",weeklyBar)+
      statCard("✦","Doubts Solved",doubtsSolved===null?"Ask AI":String(doubtsSolved),doubtsSolved===null?"Ask a question in Chat":"Chat questions answered","stat-violet")+
      statCard("◎","Practice Accuracy",accuracy===null?"No quiz yet":accuracy+"%",accuracy===null?"Take a practice quiz":"Based on released quiz results","stat-green")+
      statCard("↗","Study Streak",streak===null?"Begin now":String(streak)+" days",streak===null?"Build your study streak":"Consecutive active days","stat-amber")+
      '</section>';
    const enrolledSection='<section class="sm-dashboard-section sm-enrolled-batches"><div class="sm-dashboard-section-head"><div><span class="eyebrow">YOUR LEARNING</span><h3>Your Enrolled Batches & Recent Lessons</h3><p>Your lessons, practice and progress stay together.</p></div><a href="./batches.html">Browse all batches ↗</a></div>'+
      (enrolledRows.length?'<div class="sm-enrolled-grid">'+enrolledCards+'</div>':'<div class="sm-dashboard-empty"><div class="sm-empty-art" aria-hidden="true">✦</div><div><h4>No batches enrolled yet</h4><p>Choose a school class or skill programme to begin your learning journey.</p><a class="sm-dashboard-primary" href="./classes.html">Browse Class 6–12 Batches <span aria-hidden="true">→</span></a></div></div>')+
      '</section>';
    const school='<section class="sm-dashboard-section"><div class="sm-dashboard-section-head"><div><span class="eyebrow">SCHOOL CLASSES</span><h3>'+(classNumber?'Your class: '+esc(classNumber):'Explore Classes 6–12')+'</h3><p>Choose your board, medium and subjects before enrolment.</p></div><a href="./classes.html'+(classNumber?'?class='+encodeURIComponent(classNumber):'')+'">View classes ↗</a></div><div class="sm-class-shortcuts">'+Array.from({length:7},(_,i)=>{const n=i+6;return '<a class="'+(String(n)===classNumber?'active':'')+'" href="./classes.html?class='+n+'">Class '+n+'</a>'}).join("")+'</div></section>';
    const skillSection=skillCards?'<section class="sm-dashboard-section"><div class="sm-dashboard-section-head"><div><span class="eyebrow">YOUR SKILL PATHS</span><h3>Continue your skills</h3><p>Explore programmes selected in your learning preferences.</p></div><a href="./batches.html">Explore all ↗</a></div><div class="sm-dashboard-tracks">'+skillCards+'</div></section>':'';
    const quickLaunch='<section class="sm-dashboard-section sm-dashboard-quick"><div class="sm-dashboard-section-head"><div><span class="eyebrow">QUICK LAUNCH</span><h3>Start learning in one click</h3></div></div><div class="sm-dashboard-tool-grid sm-dashboard-launch-grid">'+
      '<button type="button" data-goai><span class="launch-icon launch-violet">✦</span><b>Chat</b><small>Ask a question</small><span class="launch-arrow">↗</span></button>'+
      '<button type="button" data-golab><span class="launch-icon launch-green">⚗</span><b>Interactive Lab</b><small>Explore concepts</small><span class="launch-arrow">↗</span></button>'+
      '<button type="button" data-gonotes><span class="launch-icon launch-amber">▤</span><b>Notes & PYQs</b><small>Read and revise</small><span class="launch-arrow">↗</span></button>'+
      '<button type="button" data-gojack><span class="launch-icon launch-sky">J</span><b>Spoken English</b><small>Practise speaking</small><span class="launch-arrow">↗</span></button>'+
      '</div></section>';
    const learningShortcuts='<section class="sm-dashboard-section sm-learning-shortcuts"><div class="sm-dashboard-section-head"><div><span class="eyebrow">LEARNING WORKSPACE</span><h3>Your next steps</h3></div></div><div class="sm-dashboard-tool-grid">'+
      '<button type="button" data-resume-learning><b>Continue Learning</b><small>Resume an enrolled batch</small></button>'+
      '<button type="button" data-upcoming-tests><b>Upcoming Tests</b><small>Open available online tests</small></button>'+
      '<button type="button" data-saved-items><b>Saved Notes &amp; Bookmarks</b><small>Open saved chat answers</small></button>'+
      '<button type="button" data-cert-status><b>Certificate Status</b><small>View issued and pending certificates</small></button></div></section>';
    panel("Dashboard",'<div class="sm-dashboard-welcome"><div class="sm-welcome-copy"><span class="eyebrow">STUDYMELD • LEARN, BUILD, GROW</span><h2>Welcome back, '+esc(user.displayName||"Learner")+'</h2><p>Class '+esc(classNumber||"6–12")+' · '+esc(studentProfile.board||"Board Prep")+' · '+esc(studentProfile.medium||"Hindi & English")+'</p><div class="sm-dashboard-cta-row"><a class="sm-dashboard-primary" href="./classes.html">＋ Explore Class 6–12 Batches</a><a class="sm-dashboard-secondary" href="./batches.html">🏆 Skill Certificate Tracks</a></div></div><div class="sm-dashboard-orbit" aria-hidden="true"><span>SM</span></div></div>'+stats+learningShortcuts+quickLaunch+enrolledSection+school+skillSection);
    const root=$("view");
    root.querySelector("[data-resume-learning]")?.addEventListener("click",()=>{if(enrolledRows.length){root.querySelector(".sm-enrolled-batches")?.scrollIntoView({behavior:"smooth"});}else{location.href="./batches.html";}});
    root.querySelector("[data-upcoming-tests]")?.addEventListener("click",()=>{tab="quiz";render();});
    root.querySelector("[data-saved-items]")?.addEventListener("click",()=>{sessionStorage.setItem("sm-open-saved-chat","1");tab="aichat";render();});
    root.querySelector("[data-cert-status]")?.addEventListener("click",()=>{tab="certificates";render();});
    root.querySelector("[data-goai]")?.addEventListener("click",()=>{tab="aichat";render()});
    root.querySelector("[data-goquiz]")?.addEventListener("click",()=>{tab="quiz";render()});
    root.querySelector("[data-gonotes]")?.addEventListener("click",()=>{tab="notes";render()});
    root.querySelector("[data-golab]")?.addEventListener("click",()=>{tab="learning";render()});
    root.querySelector("[data-gojack]")?.addEventListener("click",()=>{tab="jack";render()});
    root.querySelector("[data-edit-learning]")?.addEventListener("click",()=>showStudentProfileSetup(user,studentProfile));
    return;
  }
  const [quizSnap,resultData]=await Promise.all([getDocs(query(collection(db,"quizzes"),where("status","==","published"))),call("getMyResults").catch(()=>({results:[]}))]);
  const myResults=resultData.results||[];
  const released=myResults.filter(x=>x.released).sort((a,b)=>new Date(b.releaseAt||0)-new Date(a.releaseAt||0)),tests=myResults.length;
  const marks=released.reduce((n,x)=>n+Number(x.score||0),0),total=released.reduce((n,x)=>n+Number(x.total||0),0);
  const accuracy=total?Math.round(marks/total*100):0;
  const noticePreview=await call("listNotices").catch(()=>({notices:[]}));
  const noticeHtml=noticePreview.notices?.length?'<section class="item"><div class="question-head"><h3>Important Notice</h3><button data-open-notices>View All</button></div>'+noticePreview.notices.slice(0,2).map(n=>'<article><b>'+esc(n.title||"School Notice")+'</b><p>'+esc(n.body||"")+'</p><small>'+dateText(n.createdAt)+'</small></article>').join("")+'</section>':'';
  panel("Welcome, "+(user.displayName||"StudyMeld User"),'<div class="item"><h3>Teacher workspace</h3><p>Review your assigned classes, learning materials and student progress.</p><a href="./classes.html">Open classes ↗</a></div><div class="grid"><div class="stat"><strong>'+quizSnap.size+'</strong><span>Available quizzes</span></div><div class="stat"><strong>'+tests+'</strong><span>Tests attempted</span></div><div class="stat"><strong>'+marks+'/'+total+'</strong><span>Marks earned</span></div><div class="stat"><strong>'+accuracy+'%</strong><span>Accuracy</span></div></div>');
  if(noticeHtml)$("view").insertAdjacentHTML("beforeend",noticeHtml);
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
    const closeMs=q.closesAt?.toMillis?.() || (q.publishedAt?.toMillis?.()||0)+48*60*60*1000;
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
  panel("Available Quizzes",'<div class="quiz-window-banner"><span class="eyebrow">STUDYMELD • LIMITED ATTEMPT WINDOW</span><h2>हर प्रश्नपत्र के लिए 48 घंटे</h2><p>पहले 48 घंटे में attempt करें। Result और All की Rank प्रश्नपत्र upload होने के 72 घंटे बाद खुलेंगे।</p></div>'+(cards.length?cards.join(""):"<p>No quizzes are currently available. Quizzes past the 72-hour window have been archived. Previous results are saved in My Results.</p>"));
  const tick=()=>{$("view").querySelectorAll("[data-countdown]").forEach(el=>{const ms=Number(el.dataset.countdown)-Date.now();if(ms<=0){el.textContent="अब उपलब्ध है — पेज refresh करें";return}const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),sec=Math.floor(ms%60000/1000);el.textContent=h+"घं "+m+"मि "+sec+"से"});};
  tick();clearInterval(window.quizCountdownTimer);window.quizCountdownTimer=setInterval(tick,1000);
  $("view").querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>startQuiz(b.dataset.start));
}
async function startQuiz(id){
  if(user?.isAnonymous){openLogin();msg("Sign in or create an account to take an official Quiz and receive a ranking.");return;}
  try{
    const d=await call("startQuiz",{id});
    activeQuiz={id:id,...d};answers={};
    const deadline=new Date(d.expiresAt).getTime();
    let currentQuestion=0;
    const questions=activeQuiz.questions||[];
    const bookmarkKey="edufuture-quiz-bookmarks-"+user.uid+"-"+id;
    const reviewKey="edufuture-quiz-review-"+user.uid+"-"+id;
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
      $("view").innerHTML='<section class="panel quiz-attempt-panel ef-exam-shell"><header class="ef-exam-header"><div class="ef-exam-title"><span class="eyebrow">STUDYMELD • ONLINE EXAM</span><h2>'+esc(activeQuiz.title)+'</h2><p>'+esc(activeQuiz.subject||"Practice Test")+' · '+questions.length+' Questions</p></div><div class="ef-exam-controls"><div class="timer" id="quizClock" role="timer" aria-live="off">'+Math.floor(left/60)+':'+String(left%60).padStart(2,"0")+'</div><button id="submitQuizTop" class="success-action" type="button">Submit Quiz</button></div></header><nav class="ef-question-strip" aria-label="Question navigator">'+questions.map((item,i)=>'<button type="button" data-question-index="'+i+'" class="'+(i===currentQuestion?"active ":"")+(Object.prototype.hasOwnProperty.call(answers,item.id)&&answers[item.id]!==""?"answered ":"")+(bookmarks.has(item.id)?"bookmarked ":"")+(reviewFlags.has(item.id)?"review-flag":"")+'" aria-label="Question '+(i+1)+(Object.prototype.hasOwnProperty.call(answers,item.id)?" answered":" unanswered")+'">'+(i+1)+(Object.prototype.hasOwnProperty.call(answers,item.id)&&answers[item.id]!==""?'<i>✓</i>':"")+'</button>').join("")+'<span class="ef-strip-hint">☷ All questions</span></nav><div class="ef-exam-progress"><div class="quiz-progress-meta"><b>Question '+(currentQuestion+1)+' of '+questions.length+'</b><span>'+progress+'% completed</span></div><div class="quiz-progress-track"><i style="width:'+progress+'%"></i></div></div><article class="question quiz-single-question ef-question-card"><div class="ef-question-toolbar"><div class="question-meta"><span class="ef-difficulty '+(difficulty==="easy"?"easy":difficulty==="hard"?"hard":"medium")+'">'+esc(difficulty.toUpperCase())+'</span><span>'+(q.type==="subjective"?"SUBJECTIVE":"OBJECTIVE")+'</span><span>'+Number(q.marks||1)+' Marks</span></div><div class="ef-question-tools"><button type="button" id="bookmarkQuestion" class="ef-icon-action '+(bookmarks.has(q.id)?"is-on":"")+'" aria-pressed="'+String(bookmarks.has(q.id))+'" title="Bookmark question">☆ <span>'+(bookmarks.has(q.id)?"Saved":"Bookmark")+'</span></button><button type="button" id="flagQuestion" class="ef-icon-action '+(reviewFlags.has(q.id)?"is-on":"")+'" aria-pressed="'+String(reviewFlags.has(q.id))+'" title="Mark for review">⚑ <span>'+(reviewFlags.has(q.id)?"Review marked":"Mark for review")+'</span></button><button type="button" id="reportQuestion" class="ef-icon-action" title="Report question">⚠ <span>Report</span></button></div></div><h3>'+esc(q.text)+'</h3>'+questionBody+'</article><div class="ef-answer-legend"><span><i class="legend-answered"></i> Answered</span><span><i class="legend-current"></i> Current</span><span><i class="legend-bookmark"></i> Bookmarked</span><span><i class="legend-review"></i> Review</span></div><div class="quiz-step-actions ef-exam-actions"><button id="previousQuestion" class="secondary" '+(currentQuestion===0?"disabled":"")+'>← Previous</button><span class="ef-save-state">'+(answered?"Answer saved":"Not answered yet")+'</span>'+(currentQuestion<questions.length-1?'<button id="nextQuestion" class="primary">Next Question →</button>':'<button id="submitQuiz" class="success-action">Submit Quiz</button>')+'</div><details class="quiz-question-jump ef-all-questions"><summary>View all questions</summary><div>'+questions.map((item,i)=>'<button type="button" data-question-index="'+i+'" class="'+(i===currentQuestion?"active ":"")+(Object.prototype.hasOwnProperty.call(answers,item.id)&&answers[item.id]!==""?"answered ":"")+(bookmarks.has(item.id)?"bookmarked ":"")+(reviewFlags.has(item.id)?"review-flag":"")+'">'+(i+1)+'</button>').join("")+'</div></details></section>';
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
    const r=await call("submitQuiz",{id:q.id,attemptId:q.attemptId,answers:answers});
    activeQuiz=null;
    panel("Quiz Submitted",'<div class="success-box"><h3>Your attempt has been saved.</h3><p>Result और Rank प्रश्नपत्र upload होने के 72 घंटे बाद खुलेंगे।</p><p>खुलने का समय: <b>'+dateText(r.releaseAt)+'</b></p></div>');
  }catch(e){q.submitting=false;alertMsg(e.message)}
}
async function leaderboardPage(){
  const s=await getDocs(query(collection(db,"quizzes"),where("status","==","published")));
  panel("Objective & Subjective Rankings",'<div class="leaderboard-banner"><span class="eyebrow">STUDYMELD • HALL OF FAME</span><h2>आपकी मेहनत, आपकी पहचान</h2><p>हर Quiz में अपनी रैंक और कुल प्रतिभागियों की संख्या देखें।</p></div>'+(s.empty?"<p>अभी कोई quiz नहीं है।</p>":s.docs.map(d=>'<article class="leaderboard-quiz"><div><h3>'+esc(d.data().title)+'</h3><p class="hint">'+(d.data().quizType==="subjective"?"Subjective Written Test":d.data().quizType==="objective"?"Objective MCQ Test":"Objective + Subjective Test")+'</p></div><div class="rank-actions"><button data-rank="'+d.id+'" data-rank-type="objective">Objective Rank</button><button class="secondary" data-rank="'+d.id+'" data-rank-type="subjective">Subjective Rank</button></div><div class="leaderboard-output" id="rank-'+d.id+'-objective"></div><div class="leaderboard-output" id="rank-'+d.id+'-subjective"></div></article>').join("")));
  $("view").querySelectorAll("[data-rank]").forEach(b=>b.onclick=async()=>{
    const id=b.dataset.rank,type=b.dataset.rankType,out=$("rank-"+id+"-"+type);
    $("view").querySelectorAll("#rank-"+id+"-objective,#rank-"+id+"-subjective").forEach(x=>{if(x!==out)x.innerHTML=""});
    out.innerHTML='<p class="hint">'+(type==="objective"?"Objective":"Subjective")+' Rank लोड हो रही है…</p>';
    try{
      const r=await call("getLeaderboard",{id,rankingType:type});
      if(!r.released){out.innerHTML='<div class="locked-note">🔒 '+(type==="subjective"?"Teacher अभी written answers जाँच रहे हैं। All जाँच पूरी होने और result खुलने के बाद Subjective Rank दिखाई देगी।":"Objective Rank निर्धारित समय पर खुलेगी।")+' '+(r.releaseAt?'समय: '+dateText(r.releaseAt):"")+'</div>';return}
      if(!r.rows.length){out.innerHTML='<p>No results are available yet.</p>';return}
      const medals=["🥇","🥈","🥉"];
      const mine=r.rows.find(x=>x.uid===user.uid);
      const rankSummary='<div class="rank-summary"><b>कुल प्रतिभागी: '+r.rows.length+'</b>'+(mine?'<span>आपकी रैंक: #'+mine.rank+' / '+r.rows.length+'</span>':'<span>आपने अभी यह Quiz Attempt नहीं किया है।</span>')+'</div>';
      out.innerHTML=rankSummary+'<h4>'+(type==="objective"?"Objective Ranking":"Subjective Ranking")+'</h4><div class="podium">'+r.rows.slice(0,3).map((x,i)=>'<div class="podium-card podium-'+(i+1)+'"><span class="medal">'+medals[i]+'</span><strong>#'+x.rank+'</strong><b>'+esc(x.name)+'</b><small>'+x.score+'/'+x.total+' Marks</small></div>').join("")+'</div><div class="rank-table">'+r.rows.map(x=>'<div class="rank-row '+(x.uid===user.uid?'my-rank':'')+'"><b class="rank-number">#'+x.rank+'</b><span class="rank-name">'+esc(x.name)+(x.uid===user.uid?' <em>YOU</em>':'')+'</span><strong>'+x.score+'/'+x.total+'</strong><span class="rank-percent">'+Math.round(x.total?x.score/x.total*100:0)+'%</span></div>').join("")+'</div>';
    }catch(e){out.textContent=e.message}
  });
}
async function resultsPage(){
  const r=await call("getMyResults");
  panel("My Results",r.results.length?r.results.map(x=>{
    if(!x.released)return '<article class="item"><h3>'+esc(x.title)+'</h3><p class="locked-note">🔒 Result और Rank 72 घंटे बाद खुलेंगे — '+dateText(x.releaseAt)+'</p></article>';
    const correct=x.review.filter(q=>q.type!=="subjective"&&q.isCorrect).length, wrong=x.review.filter(q=>q.type!=="subjective"&&q.selectedAnswer!==null&&!q.isCorrect).length, skipped=x.review.filter(q=>q.selectedAnswer===null||q.selectedAnswer==="").length, pending=x.review.filter(q=>q.type==="subjective"&&q.awardedMarks===null).length;
    const topicMap={};x.review.forEach(q=>{const t=q.topic||"General";if(!topicMap[t])topicMap[t]={total:0,correct:0};topicMap[t].total++;if(q.isCorrect)topicMap[t].correct++});
    const topicHtml=Object.entries(topicMap).map(([t,v])=>'<div class="topic-progress"><span>'+esc(t)+'</span><b>'+v.correct+'/'+v.total+'</b><div><i style="width:'+Math.round(v.correct/v.total*100)+'%"></i></div></div>').join("");
    return '<article class="result-card"><div class="result-head"><div><span class="eyebrow">STUDYMELD PERFORMANCE REPORT</span><h3>'+esc(x.title)+'</h3></div><div class="score-ring"><strong>'+x.score+'/'+x.total+'</strong><small>Score</small></div></div><div class="result-stats"><div><b>'+correct+'</b><span>सही</span></div><div><b>'+wrong+'</b><span>गलत</span></div><div><b>'+skipped+'</b><span>छूटे</span></div><div><b>'+pending+'</b><span>जाँच बाकी</span></div><div><b>'+Math.round(x.total?correct/x.total*100:0)+'%</b><span>Objective Accuracy</span></div></div><div class="topic-analysis"><h4>Topic-wise Performance</h4>'+topicHtml+'</div><details class="review-details"><summary>हर प्रश्न का Answer Analysis देखें</summary>'+x.review.map((q,i)=>{const subjective=q.type==="subjective";const selected=subjective?(q.selectedAnswer||"उत्तर नहीं दिया"):(q.selectedAnswer===null?"उत्तर नहीं दिया":(q.options[q.selectedAnswer]??"Invalid option"));const status=subjective?(q.awardedMarks===null?"Teacher review pending":"जाँचा गया: "+q.awardedMarks+"/"+q.marks):(q.isCorrect?"सही ✓":q.selectedAnswer===null?"छूटा":"गलत ✕");return '<section class="review-question '+(q.isCorrect?'review-correct':q.selectedAnswer===null?'review-skipped':'review-wrong')+'"><h4>Q'+(i+1)+'. '+esc(q.question)+'</h4><p class="hint">Topic: '+esc(q.topic)+' • Difficulty: '+esc(q.difficulty)+' • '+esc(q.type||"objective")+'</p><p><b>आपका उत्तर:</b> '+esc(selected)+'</p>'+(subjective?'<p><b>Model Answer:</b> '+esc(q.modelAnswer||"Teacher review")+'</p>':'<p><b>सही उत्तर:</b> '+(q.correctAnswer===null?'—':esc(q.options[q.correctAnswer]??"—"))+'</p>')+'<p><b>Status:</b> '+esc(status)+'</p>'+(q.explanation?'<p><b>समझें:</b> '+esc(q.explanation)+'</p>':'')+'</section>'}).join("")+'</details></article>';
  }).join(""):"<p>No quiz attempts yet.</p>");
}
function formatAiNotesContent(source){
  return String(source||"").split(/\r?\n/).map(line=>{
    const safe=esc(line).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>");
    if(/^###\s/.test(line))return "<h3>"+safe.replace(/^###\s/,"")+"</h3>";
    if(/^##\s/.test(line))return "<h2>"+safe.replace(/^##\s/,"")+"</h2>";
    if(/^#\s/.test(line))return "<h1>"+safe.replace(/^#\s/,"")+"</h1>";
    if(/^\s*[-*]\s/.test(line))return "<p class=\"pdf-bullet\">• "+safe.replace(/^\s*[-*]\s/,"")+"</p>";
    if(/^\d+[.)]\s/.test(line))return "<p class=\"pdf-bullet\">"+safe+"</p>";
    return line.trim()?"<p>"+safe+"</p>":"<div class=\"pdf-gap\"></div>";
  }).join("");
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
  if(kind==="note"){try{const r=await call("listPublishedAiNotes"),profileSnap=await getDoc(doc(db,"roles",user.uid)),profile=profileSnap.exists()?profileSnap.data():{},className=String(profile.className||"").trim(),norm=v=>String(v||"").toLowerCase().replace(/^(class|कक्षा)\s*/i,"").replace(/[^\p{L}\p{N}]/gu,"");aiNotes=(r.notes||[]).filter(n=>!className||!n.className||norm(n.className)===norm(className));}catch(e){console.warn("AI published notes:",e.message)}}
  const uploaded=docs.map(d=>{const x=d.data();return '<article class="ef-library-card"><div class="question-meta"><span>'+esc(x.subject||"General")+'</span><span>STUDY NOTES</span></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p>'+(x.storagePath?'<button class="secondary" data-secure-download="'+esc(d.id)+'">Open / Download</button>':'<a href="'+esc(x.url||"")+'" target="_blank" rel="noopener">Open / Download</a>')+'</article>'}).join("");
  const generated=aiNotes.map(n=>'<article class="ef-library-card ef-ai-published-card"><div class="question-meta"><span>'+esc(n.className)+'</span><span>AI STUDY NOTES</span></div><h3>'+esc(n.topic)+'</h3><p>'+esc(n.subject)+' • StudyMeld AI</p><button class="secondary" data-ai-open="'+esc(n.id)+'">Read Notes</button></article>').join("");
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
  panel(role==="superadmin"?"Teacher Workspace":"Teacher Dashboard",'<div class="dashboard-hero"><span class="eyebrow">STUDYMELD • TEACHER WORKSPACE</span><h2>Student Doubt & Answer Desk</h2><p>Subject के अनुसार लिखित उत्तर Check। पहले जाँचे गए उत्तरों के marks और feedback भी अपडेट कर सकते हैं।</p></div><div class="grid"><div class="stat"><strong>'+uniqueDoubts.length+'</strong><span>Student Doubts</span></div><div class="stat"><strong>'+uniqueDoubts.filter(x=>x.status==="open").length+'</strong><span>Pending Replies</span></div><div class="stat"><strong>'+graded.submissions.reduce((n,x)=>n+x.questions.length,0)+'</strong><span>Answers on This Page</span></div></div><h3>Student Roster</h3><div class="student-roster">'+(uniqueStudents.length?uniqueStudents.map(x=>'<div class="admin-row"><span>'+esc(x.displayName||"Student")+' <b>'+esc(x.className||"Class not provided")+'</b></span><small>'+esc(x.email)+'</small></div>').join(""):'<p>No students yet.</p>')+'</div><h3>Student Doubts — यहाँ जवाब दें</h3>'+doubtHtml+'<h3>Subjective Answer Review</h3>'+gradeHtml+(graded.hasMoreQuizzes&&graded.quizCursor?'<button id="nextTeacherQuizPage" class="secondary">View Next Quizzes →</button>':"")+(quizId&&graded.hasMoreAttempts&&graded.attemptCursor?'<button id="nextTeacherAttemptPage" class="secondary">View Next Student Attempts →</button>':""));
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
 panel("Textbook QR Scanner",'<div class="ef-library-intro"><h3>Scan a textbook QR code</h3><p>Read the QR code printed in your textbook and inspect its linked resource. Camera access is used only while scanning.</p></div><section class="item ef-qr-card"><div class="ef-qr-video-wrap"><video id="qrCameraVideo" playsinline muted hidden></video><div id="qrCameraPlaceholder" class="ef-qr-placeholder"><span>⌕</span><b>Textbook QR Reader</b><small>Start camera or paste the QR value manually.</small></div></div><div class="ef-qr-actions"><button id="startQrCamera" class="primary" type="button">Start Camera</button><button id="stopQrCamera" class="secondary" type="button" disabled>Stop Camera</button></div><label for="qrManualValue">QR code value or resource URL</label><input id="qrManualValue" maxlength="2000" placeholder="Paste QR code text or link"><button id="decodeQrManual" class="secondary" type="button">Read QR Value</button><div id="qrReaderStatus" class="hint" role="status"></div><section id="qrDecodedPanel" class="ef-qr-result" hidden><b>QR code detected</b><p id="qrDecodedText"></p><div class="ef-qr-actions"><button id="copyQrValue" class="secondary" type="button">Copy QR value</button><button id="openQrResource" class="primary" type="button" hidden>Open HTTPS link</button></div></section></section>');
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

async function adminPage(){
  if(role!=="admin"&&role!=="superadmin")return;
  panel("Admin Dashboard",'<div class="admin-welcome"><span class="eyebrow">STUDYMELD • CONTROL CENTER</span><h2>Learning Management</h2><p>Quiz बनाएं, Notes और PYQ अलग-अलग upload करें और learning activities manage करें।</p></div><div class="admin-action-grid"><button class="admin-action-card" data-admin-go="createquiz"><span>＋</span><b>Create Quiz</b><small>Objective या Subjective चुनें</small></button><button class="admin-action-card" data-admin-go="notesupload"><span>▤</span><b>Upload Notes</b><small>Notes अलग से publish करें</small></button><button class="admin-action-card" data-admin-go="pyqupload"><span>▧</span><b>Upload PYQ</b><small>Previous year papers अलग रखें</small></button><button class="admin-action-card" data-admin-go="teacher"><span>♙</span><b>Teacher Workspace</b><small>Written answers और doubts Check</small></button><button class="admin-action-card" data-admin-go="aiquestions"><span>✦</span><b>AI Question Generator</b><small>Gemini से प्रश्न बनाएं और approve करें</small></button></div><section class="item"><h3>Teacher Assignment</h3><label>Registered Teacher Email</label><input id="teacherEmail" type="email" placeholder="teacher@example.com"><label>Assigned Subjects (comma separated)</label><input id="teacherSubjects" placeholder="Maths, Science"><label>Assigned Classes (comma separated)</label><input id="teacherClasses" placeholder="Class 9, Class 10"><button id="assignTeacher">Assign Teacher</button></section><section class="item"><h3>Student Management</h3><button id="loadStudents" class="secondary">View Students</button><div id="studentList"></div></section><section class="item ef-report-section"><div class="question-head"><div><h3>Question Reports</h3><p>Students द्वारा report किए गए सवालों की जाँच करें।</p></div><button id="loadQuestionReports" class="secondary">Refresh Reports</button></div><div id="questionReports">Loading reports…</div></section><section class="item"><h3>Quiz Results</h3><div id="adminResults">Loading quizzes…</div></section>');
  $("view").querySelectorAll("[data-admin-go]").forEach(b=>b.onclick=()=>{tab=b.dataset.adminGo;render()});
  $("assignTeacher").onclick=async()=>{try{const subjects=$("teacherSubjects").value.split(",").map(x=>x.trim()).filter(Boolean),classes=$("teacherClasses").value.split(",").map(x=>x.trim()).filter(Boolean);await call("assignTeacher",{email:$("teacherEmail").value.trim(),subjects,classes});alertMsg("The selected subjects and classes have been assigned to the teacher.");$("teacherEmail").value="";$("teacherSubjects").value="";$("teacherClasses").value=""}catch(e){alertMsg(e.message)}};
  $("loadStudents").onclick=async()=>{try{const r=await call("listStudents");$("studentList").innerHTML=r.students.length?r.students.map(x=>"<p>"+esc(x.displayName||x.email||x.uid)+" • "+esc(x.className||"Class not provided")+"</p>").join(""):"<p>कोई student record नहीं मिला।</p>"}catch(e){$("studentList").textContent=e.message}};
  $("loadStudents").click();
  $("loadQuestionReports").onclick=loadQuestionReports;
  async function loadQuestionReports(){
    const box=$("questionReports"); if(!box)return;
    box.innerHTML="<p>Loading reports…</p>";
    try{
      const r=await call("getQuizQuestionReports");
      const items=r.reports||[];
      if(!items.length){box.innerHTML='<div class="empty-state">No question reports yet.</div>';return;}
      box.innerHTML=items.map(x=>'<article class="item ef-report-card"><div class="question-head"><b>'+esc(x.quizTitle||"Quiz")+'</b><span class="status-pill">'+esc(x.status||"open")+'</span></div><p><b>Question:</b> '+esc(x.questionText||"Question text unavailable")+'</p><p><b>Reason:</b> '+esc(x.reason||"No reason provided")+'</p><small>Reported: '+dateText(x.createdAt)+' • Student: '+esc(x.reportedBy||"")+'</small><div class="ef-report-actions"><button class="secondary" data-report-status="reviewed" data-report-id="'+esc(x.id)+'">Mark Reviewed</button><button data-report-status="resolved" data-report-id="'+esc(x.id)+'">Resolve</button></div></article>').join("");
      box.querySelectorAll("[data-report-status]").forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{await call("updateQuizQuestionReportStatus",{reportId:btn.dataset.reportId,status:btn.dataset.reportStatus});await loadQuestionReports();alertMsg("Report status updated.");}catch(e){btn.disabled=false;alertMsg(e.message);}});
    }catch(e){box.innerHTML='<p class="error">'+esc(e.message)+'</p>';}
  }
  loadQuestionReports();

  const snap=await getDocs(collection(db,"quizzes"));
  $("adminResults").innerHTML=snap.empty?"<p>No quizzes yet.</p>":snap.docs.map(d=>'<div class="admin-row"><span>'+esc(d.data().title)+'</span><button data-admin-result="'+d.id+'">View Results</button></div><div id="admin-result-'+d.id+'"></div>').join("");
  $("adminResults").querySelectorAll("[data-admin-result]").forEach(b=>b.onclick=async()=>{const out=$("admin-result-"+b.dataset.adminResult);out.textContent="Loading…";try{const r=await call("getLeaderboard",{id:b.dataset.adminResult});out.innerHTML=r.rows.length?"<ol>"+r.rows.map(x=>"<li>"+esc(x.name)+" — "+x.score+"/"+x.total+(x.pendingReview?" • Subjective pending":"")+"</li>").join("")+"</ol>":"<p>No submitted results yet.</p>"}catch(e){out.textContent=e.message}});
}

async function aiQuestionBankPage(){
  if(role!=="admin"&&role!=="superadmin")return;
  panel("AI Question Generator",'<button class="text-button" id="aiBack">← Admin Dashboard</button><div class="dashboard-hero"><span class="eyebrow">STUDYMELD • GEMINI AI</span><h2>AI से प्रश्न बनाएं</h2><p>AI के बनाए प्रश्न पहले Pending में आएँगे। जाँच और Approve करने के बाद ही वे Question Bank में जुड़ेंगे।</p></div><section class="item"><div class="builder-meta-grid"><div><label>Class</label><input id="aiClass" placeholder="For example, Class 10"></div><div><label>Subject</label><input id="aiSubject" placeholder="For example, Science"></div><div><label>Chapter / Topic</label><input id="aiTopic" placeholder="For example, Light and Reflection"></div><div><label>Question Type</label><select id="aiType"><option value="objective">MCQ</option><option value="subjective">Subjective</option></select></div><div><label>Difficulty</label><select id="aiDifficulty"><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option></select></div><div><label>Number of Questions (10–100)</label><input id="aiCount" type="number" min="10" max="100" step="10" value="10"></div></div><button id="aiGenerate" class="success-action">✦ Generate Questions</button><span id="aiStatus" class="hint"></span></section><h3>Pending Review</h3><div id="aiPending">Loading pending questions…</div><h3>Approved Question Bank</h3><section class="item"><h4>Publish Selected Questions</h4><p class="hint">Approved प्रश्न चुनें और Quiz की जानकारी व Publish Topic भरें।</p><label>Quiz Title</label><input id="bankPublishTitle" placeholder="Science Practice Test"><label>Class</label><input id="bankPublishClass" placeholder="Class 10 या All"><label>Subject</label><input id="bankPublishSubject" placeholder="Science"><label>Publish Topic / Chapter</label><input id="bankPublishTopic" placeholder="प्रकाश और परावर्तन"><label>Duration (minutes)</label><input id="bankPublishDuration" type="number" min="1" max="600" value="30"><button id="bankPublish" class="success-action">Publish Selected as Quiz</button><span id="bankPublishStatus" class="hint"></span></section><div id="aiApproved">Loading approved questions…</div>');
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
      shell('<div class="wizard-heading"><span class="eyebrow">STEP 2 OF 3</span><h2>प्रश्नों का प्रकार चुनें</h2><p>इस Quiz में किस प्रकार के प्रश्न होंगे?</p></div><div class="quiz-choice-grid"><button class="quiz-choice-card objective-choice" data-kind="objective"><span class="choice-icon">✓</span><b>Objective</b><small>चार विकल्प और सही उत्तर चुनें</small><span class="choice-link">Objective चुनें</span></button><button class="quiz-choice-card subjective-choice" data-kind="subjective"><span class="choice-icon">✎</span><b>Subjective</b><small>लिखित उत्तर और Teacher checking</small><span class="choice-link">Subjective चुनें</span></button></div><div class="wizard-actions"><button id="quizStep2Back" class="secondary">← पीछे</button><span class="hint">'+esc(meta.className)+' • '+esc(meta.subject)+' • '+esc(meta.topic)+'</span></div>');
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
  panel(kind+" Quiz Builder",'<button class="text-button" id="backQuizChoice">← Quiz Type चुनें</button><div class="builder-heading"><span class="eyebrow">STUDYMELD • '+kind.toUpperCase()+' BUILDER</span><h2>'+kind+' Quiz बनाएं</h2><p>Subject, Topic और Timer भरें। प्रश्न नीचे जोड़ें या CSV से import करें।</p></div><div class="builder-meta-grid"><div><label for="builderSubject">Subject</label><input id="builderSubject" placeholder="जैसे: Science"></div><div><label for="builderTopic">Topic / Chapter</label><input id="builderTopic" placeholder="जैसे: प्रकाश और परावर्तन"></div><div><label for="builderDuration">Time Limit (minutes)</label><input id="builderDuration" type="number" min="1" max="600" value="30"></div></div><details class="bulk-import-box"><summary><b>वैकल्पिक: CSV से Bulk Import</b></summary><p class="hint">यह advanced विकल्प है। CSV को Excel या Google Sheets में तैयार करके यहाँ import करें। Objective columns: question, optionA, optionB, optionC, optionD, answer, marks.</p><input id="builderCsvFile" type="file" accept=".csv,text/csv"><textarea id="builderCsvText" rows="3" placeholder="या CSV content यहाँ paste करें…"></textarea><button id="builderImport" class="secondary">Import CSV</button> <span id="builderImportStatus" class="hint"></span></details><div class="question-toolbar"><div><b>Questions</b><span id="questionCount" class="question-count"></span></div><button id="builderAddQuestion">＋ Add Question</button></div><div id="builderQuestions"></div><div class="question-pagination"><button id="questionPrev" class="secondary">← Previous</button><span id="questionPageLabel">Page 1</span><button id="questionNext" class="secondary">Next →</button></div><div class="publish-row"><button id="publishQuiz" class="success-action">Publish '+kind+' Quiz</button></div>');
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
  panel("Important Notice",'<div class="builder-heading"><span class="eyebrow">STUDYMELD • SCHOOL UPDATES</span><h2>Important Notice</h2><p>परीक्षा, Admit Card और जरूरी निर्देश। पुराने Notice 30 दिन बाद सूची से छिप जाते हैं। Delete करने पर Storage media भी हटेगा।</p></div>'+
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
   results.innerHTML=rows.length?rows.map(x=>'<article class="ef-library-card"><div class="question-meta"><span>'+esc(x.board||"Board")+'</span><span>'+esc(x.className||"")+' • '+esc(x.year||"")+'</span></div><h3>'+esc(x.title||"Question Paper")+'</h3><p><b>Topic:</b> '+esc(x.topic||"")+' • '+esc(x.subject||"")+'</p><p>'+esc(x.description||"")+'</p><p><a href="'+esc(x.sourceUrl||"#")+'" target="_blank" rel="noopener noreferrer">Review Source Website ↗</a></p><div class="overview-actions"><button data-approve-pyq="'+esc(x.id)+'">Approve & Publish</button><button class="danger" data-reject-pyq="'+esc(x.id)+'">Reject</button></div></article>').join(""):'<div class="empty-state">No papers are waiting for review.</div>';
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
  panel("Upload "+title,'<button class="text-button" id="backContent">← Admin Dashboard</button><div class="builder-heading"><span class="eyebrow">STUDYMELD • CONTENT LIBRARY</span><h2>'+title+' Upload</h2><p>एक बार में कई PDF / documents चुनें। हर फ़ाइल अलग item बनेगी।</p></div><label>'+title+' Title (एकाधिक फ़ाइलों के लिए आधार नाम)</label><input id="'+prefix+'Title" placeholder="'+title+' title"><label>Subject</label><input id="'+prefix+'Subject" placeholder="For example, Science">'+(isPyq?'<label>Board</label><input id="pyqBoard" maxlength="100" placeholder="e.g. CBSE, Bihar Board, CISCE"><label>Class</label><input id="pyqClass" maxlength="30" placeholder="e.g. Class 10"><label>Year</label><input id="pyqYear" type="number" min="2000" max="2100" placeholder="e.g. 2025">':'<label>Class (optional — leave blank for all classes)</label><input id="noteClass" maxlength="30" placeholder="e.g. Class 9, Class 10, Class 11, Class 12">')+'<label>Description</label><textarea id="'+prefix+'Description" rows="3"></textarea><label>एक या अधिक PDF / DOC / PPT / Image (प्रति फ़ाइल अधिकतम 30 MB)</label><input id="'+prefix+'File" type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"><label>या एक Hosted File URL</label><input id="'+prefix+'Url" type="url" placeholder="https://..."><p id="'+prefix+'Status" class="hint">एकाधिक फ़ाइलें चुन सकते हैं।</p><button id="'+prefix+'Save" class="success-action">Upload '+title+'</button><section class="item"><h3>Manage '+title+'</h3><div id="'+prefix+'List">Loading…</div></section>');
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
  if(role!=="superadmin")return;
  panel("Super Admin Controls",'<div class="item"><h3>Create Admin</h3><p class="hint">Admin का account पहले से बना होना चाहिए।</p><input id="adminEmail" type="email" placeholder="Registered admin email"><button id="createAdmin">Create Admin</button></div><div class="item"><h3>Manage All Admins</h3><button id="refreshAdmins">Refresh List</button><div id="adminList"></div></div>');
  async function load(){try{const r=await call("listAdmins");$("adminList").innerHTML=r.admins.map(a=>'<div class="admin-row"><span>'+esc(a.displayName||a.email||a.uid)+' — '+esc(a.role)+'</span>'+(a.role==="admin"?'<button class="danger" data-remove="'+a.uid+'">Remove Admin</button>':"")+"</div>").join("")||"<p>कोई Admin नहीं है।</p>";$("adminList").querySelectorAll("[data-remove]").forEach(b=>b.onclick=async()=>{if(!confirm("क्या इस Admin की भूमिका Student करनी है?"))return;try{await call("removeAdmin",{uid:b.dataset.remove});alertMsg("Admin role हटा दी गई।");load()}catch(e){alertMsg(e.message)}})}catch(e){$("adminList").textContent=e.message}}
  $("createAdmin").onclick=async()=>{try{await call("addAdmin",{email:$("adminEmail").value.trim()});alertMsg("Admin बना दिया गया।");$("adminEmail").value="";load()}catch(e){alertMsg(e.message)}};
  $("refreshAdmins").onclick=load;load();
}
