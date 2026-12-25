// Structured StudyMeld Skills curriculum: 18 courses, three modules each.
const courseSpecs = [
["prompt-engineering","Prompt Engineering","Design clear, testable instructions for language models.",[
["Context","Background information that helps a model interpret a request."],["Role","A perspective or task identity assigned to guide the response."],["Constraint","A boundary such as length, audience, tone or allowed sources."],["Few-shot example","A sample input and output that demonstrates the expected pattern."],["Output schema","A defined structure such as JSON, a table or labelled sections."]]],
["ai-workflow-automation","AI Workflow Automation","Connect repeatable tasks into understandable human-reviewed workflows.",[
["Trigger","An event that starts a workflow."],["Action","A task performed after a trigger."],["Condition","A rule that selects which workflow path runs."],["Handoff","A transfer of work or context between steps or people."],["Human review","A checkpoint where a person checks an important result."]]],
["ai-content-media","AI Content and Media","Plan accurate, audience-aware written, visual and audio learning media.",[
["Brief","A short document defining audience, purpose and deliverables."],["Storyboard","A sequence of planned scenes or frames."],["Script","The words and narration prepared for a media piece."],["Alt text","A concise text description that makes an image accessible."],["Fact-check","A process of checking claims against reliable evidence."]]],
["api-integration-agents","AI Agents and Chatbots","Design useful conversational assistants and tool-using agent workflows.",[
["Intent","The goal a person is trying to achieve in a conversation."],["Entity","A key piece of information mentioned in a request."],["State","The relevant context retained during a conversation."],["Tool call","A structured request for an external function to perform a task."],["Fallback","A helpful response when the system cannot confidently proceed."]]],
["rag-systems","Retrieval-Augmented Generation (RAG)","Ground generated answers in relevant retrieved documents.",[
["Chunking","Splitting source documents into smaller retrievable passages."],["Embedding","A numeric representation that captures semantic features."],["Retriever","A component that finds relevant source passages."],["Grounding","Using supplied evidence to support an answer."],["Citation","A reference that lets a reader locate supporting source material."]]],
["python-ai-data","Python for AI and Data","Use Python structures and libraries to inspect and transform data.",[
["Variable","A named reference to a value."],["List","An ordered, mutable collection of items."],["Dictionary","A mapping of keys to values."],["Function","A reusable block of code that can accept inputs."],["DataFrame","A tabular data structure with labelled rows and columns."]]],
["fine-tuning-models","AI Fine-Tuning","Prepare examples and evaluate a model adapted to a defined task.",[
["Training example","An input and target output used to teach a model."],["Label","The expected category or answer associated with an example."],["Epoch","One complete pass through the training dataset."],["Validation set","Held-out data used to compare model performance during development."],["Overfitting","When a model learns training examples too specifically and generalises poorly."]]],
["machine-learning","Machine Learning","Understand datasets, model fitting and evaluation for predictive tasks.",[
["Feature","An input variable used by a predictive model."],["Label","The target value a supervised model learns to predict."],["Training set","Data used to fit model parameters."],["Test set","Data held back for final performance evaluation."],["Overfitting","A model fitting training noise instead of general patterns."]]],
["deep-learning","Deep Learning","Explore neural networks, layers, activations and model training.",[
["Neuron","A computational unit that combines inputs and applies an activation."],["Weight","A learnable value controlling the strength of a connection."],["Bias","A learnable offset added to a neuron's weighted input."],["Activation function","A function that adds non-linearity to a neural network."],["Backpropagation","A method for calculating gradients through a network."]]],
["natural-language-processing","Natural Language Processing (NLP)","Prepare, represent and analyse human language with computational methods.",[
["Tokenization","Splitting text into units such as words or subwords."],["Stop word","A frequent word sometimes excluded for a particular text task."],["Stemming","Reducing a word to a crude root form."],["Named entity","A text span identifying a person, place, organisation or similar item."],["Sentiment analysis","Estimating the expressed attitude or polarity in text."]]],
["computer-vision","Computer Vision","Understand image data, classification, detection and evaluation.",[
["Pixel","The smallest addressable picture element in a digital image."],["Image classification","Assigning a category label to an entire image."],["Object detection","Finding objects and their locations within an image."],["Bounding box","A rectangle marking an object's location in an image."],["Augmentation","Creating varied training examples through label-preserving image changes."]]],
["data-science-analytics","Data Analytics","Clean, summarise and communicate insights from structured data.",[
["Missing value","A field for which no observation is recorded."],["Median","The middle value after observations are ordered."],["Mean","The arithmetic average of numerical observations."],["Outlier","An observation unusually far from the rest of a dataset."],["Correlation","A measure of association between two variables."]]],
["ai-ethics-safety","AI Ethics and Safety","Evaluate fairness, privacy, transparency and responsible AI use.",[
["Bias","A systematic pattern that can produce unfair or distorted outcomes."],["Fairness","The principle of treating people equitably in system outcomes."],["Privacy","Appropriate handling and protection of personal information."],["Transparency","Making a system's purpose, limits and use understandable."],["Human oversight","Meaningful human review of consequential system decisions."]]],
["voice-audio-ai","Voice, TTS and STT","Understand speech signals, transcription and generated speech.",[
["STT","Speech-to-text: converting spoken audio into written text."],["TTS","Text-to-speech: generating spoken audio from text."],["Sampling rate","The number of audio samples captured per second."],["Transcript","A written representation of spoken words."],["Prosody","Speech features such as rhythm, stress and intonation."]]],
["vector-databases","Vector Databases (Pinecone & ChromaDB)","Organise embeddings for semantic search and retrieval.",[
["Vector","An ordered list of numbers representing an item."],["Similarity search","Finding vectors close to a query under a distance measure."],["Metadata","Descriptive fields stored alongside a vector record."],["Index","A data structure that helps retrieve vectors efficiently."],["Top-k","The k highest-ranked results returned by a search."]]],
["mlops-deployment","MLOps","Organise model development, release, monitoring and improvement.",[
["Experiment tracking","Recording configurations and results from model runs."],["Model registry","A catalogue of model versions and their lifecycle state."],["Deployment","Making a model available for use in an application."],["Drift","A change in input data or target relationships over time."],["Monitoring","Observing model quality and system behaviour after release."]]],
["spoken-english","Spoken English","Build beginner-friendly everyday speaking and listening confidence.",[
["Greeting","A polite expression used when meeting someone."],["Introduction","A short statement that tells someone who you are."],["Polite request","A respectful way to ask someone to do something."],["Follow-up question","A question that continues a conversation or clarifies a detail."],["Pronunciation","The way sounds and words are spoken."]]],
["digital-literacy","Digital Literacy","Use everyday digital tools thoughtfully, accessibly and responsibly.",[
["Browser","An application used to open and interact with websites."],["Search query","Words entered into a search tool to find relevant information."],["File format","A standard that describes how digital information is stored."],["Accessibility","Design that helps people with different needs use digital content."],["Digital footprint","The trail of information created by online activities."]]]
];
const lessonPlans = [
["Start with the purpose","Identify the problem, audience and expected outcome.","Guided example","Compare a clear example with an unclear one."],
["Build the core skill","Practise the key terms and the steps used in this field.","Worked practice","Complete a short, guided task using the new method."],
["Apply and review","Combine the concepts in a realistic mini-project.","Practical project","Create an artefact and explain the decisions behind it."]
];
const questionPatterns = [
(c)=>({text:"Which description best matches "+c[0]+"?",correct:c[1]}),
(c)=>({text:"In a project, what is the main purpose of "+c[0]+"?",correct:c[1]}),
(c)=>({text:"Choose the accurate explanation of "+c[0]+".",correct:c[1]}),
(c)=>({text:"A learner is studying "+c[0]+". Which statement should they remember?",correct:c[1]}),
(c)=>({text:"Which option defines "+c[0]+" most precisely?",correct:c[1]}),
(c)=>({text:"When reviewing a workflow, how should "+c[0]+" be understood?",correct:c[1]}),
(c)=>({text:"What does the term "+c[0]+" refer to in this course?",correct:c[1]}),
(c)=>({text:"Which statement about "+c[0]+" is correct?",correct:c[1]}),
(c)=>({text:"Select the best beginner-level meaning of "+c[0]+".",correct:c[1]}),
(c)=>({text:"Which explanation would be suitable in a course glossary for "+c[0]+"?",correct:c[1]})
];
function makeQuestionBank(concepts) {
  const bank=[];
  concepts.forEach((concept,conceptIndex)=>{
    questionPatterns.forEach((pattern,patternIndex)=>{
      const q=pattern(concept);
      const distractors=[1,2,3].map(offset=>concepts[(conceptIndex+offset)%concepts.length][1]);
      const options=[q.correct,...distractors];
      const rotation=(conceptIndex*3+patternIndex)%4;
      const rotated=options.map((_,i)=>options[(i+rotation)%4]);
      bank.push({id:"q-"+(bank.length+1),text:q.text,options:rotated,answer:rotated.indexOf(q.correct),explanation:q.correct});
    });
  });
  return bank;
}
export const skillsCatalogue = courseSpecs.map(([id,title,description,concepts])=>({
  id,title,description,track:"skills",status:"draft",
  modules:lessonPlans.map(([moduleTitle,lessonA,lessonB,activity])=>({
    title:moduleTitle,
    lessons:[
      {title:lessonA,content:description+" Focus on "+concepts[0][0]+", "+concepts[1][0]+" and "+concepts[2][0]+".",durationMinutes:20,objectives:["Explain the key idea in your own words.","Recognise when the concept is useful."],activity:lessonB},
      {title:lessonB,content:"Apply "+concepts[3][0]+" and "+concepts[4][0]+". Use examples, check assumptions and record what you learned.",durationMinutes:25,objectives:["Use the course vocabulary accurately.","Complete the guided practice and reflect on the result."],activity}
    ]
  })),
  practical:{title:"Applied mini-project",instructions:"Create a small course-related artefact, include the steps you followed, and add a short reflection describing limitations and improvements."},
  viva:[{question:"Explain the main idea of this course in your own words."},{question:"Describe one practical decision you made and why."},{question:"What limitation would you check before using your result?"}],
  questions:makeQuestionBank(concepts)
}));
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
