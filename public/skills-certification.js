// Starter curriculum outlines. These are drafts, not published courses.
// Dynamic courses must be supplied by the application's course data source.
const outlines = [
  [
    "prompt-engineering",
    "Prompt Engineering",
    "Prompt structure",
    "Write a prompt with context and a clear output format.",
    "How does context change an answer?"
  ],
  [
    "ai-workflow-automation",
    "AI Workflow Automation",
    "Workflow design",
    "Map a task into trigger, steps and output.",
    "When should a workflow require human review?"
  ],
  [
    "ai-content-media",
    "AI Content and Media",
    "Media planning",
    "Create a storyboard for an educational explainer.",
    "How do you check media accuracy?"
  ],
  [
    "api-integration-agents",
    "AI Agents and Chatbots",
    "Conversation design",
    "Design a support chatbot conversation.",
    "How is an agent different from a scripted bot?"
  ],
  [
    "rag-systems",
    "Retrieval-Augmented Generation (RAG)",
    "Retrieval basics",
    "Sketch a document question-answering pipeline.",
    "Why retrieve sources before answering?"
  ],
  [
    "python-ai-data",
    "Python for AI and Data",
    "Python data types",
    "Summarize a small CSV using Python.",
    "How do lists and dictionaries differ?"
  ],
  [
    "fine-tuning-models",
    "AI Fine-Tuning",
    "Training examples",
    "Prepare a small labeled example dataset.",
    "When is fine-tuning useful?"
  ],
  [
    "machine-learning",
    "Machine Learning",
    "Supervised learning",
    "Plan a train and test split for a classifier.",
    "What is overfitting?"
  ],
  [
    "deep-learning",
    "Deep Learning",
    "Neural networks",
    "Draw a network for a simple classification task.",
    "What does a hidden layer do?"
  ],
  [
    "natural-language-processing",
    "Natural Language Processing (NLP)",
    "Text processing",
    "Design a text classification exercise.",
    "What is tokenization?"
  ],
  [
    "computer-vision",
    "Computer Vision",
    "Image classification",
    "Plan an image classification dataset.",
    "How can lighting affect a model?"
  ],
  [
    "data-science-analytics",
    "Data Analytics",
    "Data cleaning",
    "Clean a sample table and summarize its columns.",
    "How do missing values affect analysis?"
  ],
  [
    "ai-ethics-safety",
    "AI Ethics and Safety",
    "Fairness and privacy",
    "Review a hypothetical AI system for bias.",
    "What is a fairness trade-off?"
  ],
  [
    "voice-audio-ai",
    "Voice, TTS and STT",
    "Speech fundamentals",
    "Design a speech-to-text evaluation exercise.",
    "How do TTS and STT differ?"
  ],
  [
    "vector-databases",
    "Vector Databases (Pinecone & ChromaDB)",
    "Embeddings",
    "Plan a semantic search collection.",
    "What does vector similarity measure?"
  ],
  [
    "mlops-deployment",
    "MLOps",
    "Model lifecycle",
    "Sketch a model monitoring plan.",
    "Why monitor a deployed model?"
  ],
  [
    "spoken-english",
    "Spoken English",
    "Everyday introductions",
    "Write and practice a short self-introduction.",
    "How do you ask a polite follow-up question?"
  ]
];

export const skillsCatalogue = outlines.map(([id,title,topic,practical,viva]) => ({
  id, title, track: "skills", status: "draft",
  modules: [
    {title: "Foundations", lessons: [{title: topic, status: "draft"}]},
    {title: "Practice and review", lessons: [{title: "Apply " + topic, status: "draft"}],
      practical, viva: [viva]}
  ]
}));

export function mergeSkillsCatalogue(adminCourses = []) {
  const courses = new Map(skillsCatalogue.map(course => [course.id, course]));
  for (const course of adminCourses) {
    if (!course || typeof course.id !== "string" || course.track !== "skills") continue;
    courses.set(course.id, course);
  }
  return [...courses.values()];
}

export function catalogueStatus(course) {
  return course.status === "published" ? "Published" : "In Review";
}


// Presentation helpers. The caller must supply records from the existing
// certificate service; these helpers do not issue or approve certificates.
export function renderApprovedCertificate(container, record) {
  container.replaceChildren();
  if (!record || record.status !== "approved" || record.track !== "skills" ||
      !record.certificateId) {
    container.textContent = "Certificate is not available.";
    return false;
  }
  const sheet = document.createElement("section");
  sheet.className = "studymeld-certificate-sheet";
  sheet.style.cssText = "background:#fff;color:#142c51;border:6px double #3375b8;padding:32px;text-align:center;font-family:Georgia,serif;";
  const add = (tag, text, css = "") => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.style.cssText = css;
    sheet.append(el);
  };
  add("p", "StudyMeld", "font:700 22px system-ui;color:#2672b5;");
  add("h1", "Certificate of Completion");
  add("p", "This certifies that");
  add("h2", record.studentName || "");
  add("p", "has completed the skills course");
  add("h3", record.courseTitle || "");
  add("p", "Certificate ID: " + record.certificateId);
  if (record.approvedAt) add("p", "Approved: " + String(record.approvedAt));
  container.append(sheet);
  return true;
}

// Print only the rendered certificate in a separate document. The browser's
// print dialog also offers Save as PDF where supported.
export function printCertificate(sheet) {
  if (!sheet || !sheet.classList.contains("studymeld-certificate-sheet")) return;
  const frame = document.createElement("iframe");
  frame.title = "Print certificate";
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;";
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.title = "StudyMeld Certificate";
  doc.body.append(doc.importNode(sheet, true));
  frame.contentWindow.addEventListener("afterprint", () => frame.remove(), {once:true});
  frame.contentWindow.focus();
  frame.contentWindow.print();
}

// Public lookup UI. Supply the existing verification service as lookup(id).
// It should return a public certificate record or null, not a student profile.
export function mountCertificateLookup(container, lookup) {
  container.replaceChildren();
  const form = document.createElement("form");
  const label = document.createElement("label");
  label.textContent = "Certificate ID ";
  const input = document.createElement("input");
  input.required = true;
  input.placeholder = "Enter certificate ID";
  label.append(input);
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Verify certificate";
  const result = document.createElement("div");
  result.setAttribute("aria-live", "polite");
  form.append(label, submit);
  container.append(form, result);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const id = input.value.trim();
    if (!id) return;
    submit.disabled = true;
    result.textContent = "Checking…";
    try {
      const record = await lookup(id);
      if (!record || record.status !== "approved" || record.track !== "skills") {
        result.textContent = "No approved certificate found.";
      } else {
        renderApprovedCertificate(result, record);
      }
    } catch {
      result.textContent = "Unable to verify right now. Please try again.";
    } finally {
      submit.disabled = false;
    }
  });
}


// Workspace UI data adapter. Offline writes remain local; they are not synced
// or treated as official approvals. Firestore errors are surfaced to the UI.
import {getApps} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,collection,getDoc,getDocs,setDoc} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const el = (tag, text, parent) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (parent) parent.append(node);
  return node;
};
export const action = (parent, label, fn) => {
  const b = el("button", label, parent); b.type = "button";
  b.onclick = async () => {
    b.disabled = true;
    try { await fn(); } catch (e) { alert(e.message || "Unable to complete."); }
    finally { b.disabled = false; }
  }; return b;
};
export const uid = () => getAuth(getApps()[0]).currentUser?.uid || "";
const db = () => getFirestore(getApps()[0]);
export async function readRows(name) {
  const snapshot = await getDocs(collection(db(),name));
  return snapshot.docs.map(d=>({...d.data(),id:d.id}));
}
export async function writeRow(name,id,data) {
  await setDoc(doc(db(),name,id),data,{merge:true});
}
export async function lookupCertificate(id) {
  const key = id.trim().toUpperCase();
  if (!/^SM-[A-Z0-9-]+$/.test(key)) return null;
  try {
    const s = await getDoc(doc(db(),"certificates",key));
    if (s.exists()) return {...s.data(),certificateId:s.id};
    return null;
  } catch (e) {
    if (navigator.onLine) throw e;
    const cached = JSON.parse(localStorage.getItem("sm:certificates") || "[]");
    return cached.find(c=>c.certificateId===key) || null;
  }
}
export function shuffled(items) {
  const a = [...items];
  for (let i=a.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
  } return a;
}
export function examEligible(course, progress) {
  return course.track==="skills" && course.status==="published" &&
    progress.lessonProgress===100 && progress.practicalStatus==="approved" &&
    progress.vivaStatus==="approved";
}
export function mountExam(container, course, progress, onSubmit) {
  container.replaceChildren();
  if (!examEligible(course,progress)) {
    el("p","Complete all lessons and obtain practical and viva approval first.",container); return;
  }
  const user=uid();
  if (!user) { el("p","Sign in to take the exam.",container); return; }
  const key="sm:exam:"+user+":"+course.id;
  const max=2+Number(progress.extraAttempts || (progress.extraAttemptGranted===true?1:0));
  let state=JSON.parse(localStorage.getItem(key)||"null");
  const bank=(course.questions||[]).filter(q=>Array.isArray(q.options)&&q.options.length>=2&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length);
  const status=el("p","",container);
  if (!state || state.finished) {
    const attempts=state?.attempts||0;
    status.textContent="Attempts used: "+attempts+" / "+max;
    if (attempts>=max) return;
    if (bank.length<50) { el("p","This course needs at least 50 valid MCQs before the exam can start.",container); return; }
    action(container,"Start 60-minute exam",()=>{
      const questions=shuffled(bank).slice(0,50).map(q=>{
        const options=shuffled(q.options.map((text,i)=>({text,correct:i===q.answer})));
        return {text:q.text,options:options.map(o=>o.text),answer:options.findIndex(o=>o.correct)};
      });
      state={attempts:attempts+1,ends:Date.now()+3600000,questions,answers:{},finished:false};
      localStorage.setItem(key,JSON.stringify(state)); mountExam(container,course,progress,onSubmit);
    }); return;
  }
  const clock=el("p","",container), form=el("form",null,container);
  state.questions.forEach((q,i)=>{
    const field=el("fieldset",null,form); el("legend",(i+1)+". "+q.text,field);
    q.options.forEach((option,j)=>{
      const label=el("label",null,field), input=el("input",null,label);
      input.type="radio"; input.name="q"+i; input.checked=state.answers[i]===j;
      label.append(document.createTextNode(" "+option));
      input.onchange=()=>{state.answers[i]=j;localStorage.setItem(key,JSON.stringify(state));};
    });
  });
  let done=false, interval;
  const finish=async()=>{
    if(done)return; done=true; clearInterval(interval);
    const score=state.questions.reduce((n,q,i)=>n+Number(state.answers[i]===q.answer),0);
    const passed=score>=38;
    state.finished=true; state.score=score;
    localStorage.setItem(key,JSON.stringify(state));
    container.replaceChildren();
    el("p","Score: "+score+"/50 — "+(passed?"Passed":"Not passed"),container);
    if(passed) {
      try {await onSubmit({courseId:course.id,studentId:user,track:"skills",score,status:"pending_admin_approval"});el("p","Submitted for admin approval.",container);}
      catch {el("p","Request could not be submitted.",container);action(container,"Retry request",()=>onSubmit({courseId:course.id,studentId:user,track:"skills",score,status:"pending_admin_approval"}));}
    }
  };
  const tick=()=>{
    if(!container.isConnected){clearInterval(interval);return;}
    const seconds=Math.max(0,Math.ceil((state.ends-Date.now())/1000));
    clock.textContent="Time left: "+Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
    if(!seconds) finish();
  };
  action(form,"Submit exam",finish);
  form.onsubmit=e=>{e.preventDefault();finish();};
  interval=setInterval(tick,1000);tick();
}

export function mountSkillsWorkspace(container) {
  container.replaceChildren();
  const heading=el("h2","Skills Learning & Certificates",container);
  const message=el("p","",container), list=el("div",null,container);
  message.setAttribute("aria-live","polite");
  const verify=el("details",null,container);el("summary","Verify a certificate",verify);
  const lookup=el("div",null,verify);mountCertificateLookup(lookup,lookupCertificate);
  if(location.hash==="#verify")verify.open=true;
  const load=async()=>{
    list.replaceChildren();
    let courses, enrollments;
    try {
      courses=await readRows("courses");
      enrollments=uid() ? (await readRows("enrollments")).filter(e=>e.studentId===uid()) : [];
    } catch(e) {message.textContent="Could not load courses: "+e.message;return;}
    message.textContent="";
    const published=courses.filter(c=>c.status==="published");
    const catalogue=mergeSkillsCatalogue(published);
    if(!catalogue.some(c=>c.id==="digital-literacy")) catalogue.push({
      id:"digital-literacy",title:"Digital Literacy",track:"skills",status:"draft",modules:[]
    });
    for(const course of catalogue) {
      const card=el("details",null,list);
      el("summary",course.title+" • "+catalogueStatus(course),card);
      const progress=enrollments.find(e=>e.courseId===course.id)||{};
      el("p","Lesson progress: "+Number(progress.lessonProgress||0)+"%",card);
      for(const module of course.modules||[]){
        el("h4",module.title,card);
        for(const lesson of module.lessons||[]) el("p",lesson.title,card);
      }
      el("p","Practical: "+(progress.practicalStatus||"Not submitted")+" • Viva: "+(progress.vivaStatus||"Pending"),card);
      if(course.status!=="published"||!progress.id)continue;
      const form=el("form",null,card), field=el("textarea",null,form);
      field.required=true;field.placeholder="Practical submission / work link";
      const submit=el("button","Submit practical",form);submit.type="submit";
      form.onsubmit=async e=>{
        e.preventDefault();
        try {
          await writeRow("practicalSubmissions",progress.id,{studentId:uid(),courseId:course.id,work:field.value,status:"pending"});
          await writeRow("enrollments",progress.id,{practicalStatus:"pending"});
          message.textContent="Practical submitted.";await load();
        }catch(err){message.textContent=err.message;}
      };
      const exam=el("div",null,card);
      action(card,"Open final exam",()=>mountExam(exam,course,progress,async request=>{
        const key=uid()+"_"+course.id;
        await writeRow("certificates",key,request);
      }));
    }
    for(const c of published.filter(c=>c.track!=="skills")){
      const card=el("p",c.title+" — Board Prep: certificates are not issued.",list);
    }
    if(uid()){
      const records=await readRows("certificates");
      const mine=records.filter(c=>c.studentId===uid());
      localStorage.setItem("sm:certificates",JSON.stringify(mine.filter(c=>c.status==="approved")));
      for(const c of mine){
        el("p","Certificate: "+c.status,container);
        if(c.status==="approved"){
          const sheet=el("div",null,container);renderApprovedCertificate(sheet,c);
          action(container,"Print / Save PDF",()=>printCertificate(sheet.firstElementChild));
        }
      }
    }
  };
  action(container,"Refresh courses",load);
  load().catch(e=>{message.textContent=e.message;});
}
