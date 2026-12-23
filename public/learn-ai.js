import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig, API_BASE } from "./firebase-config.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

function firstAuthState() {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    const timeout = setTimeout(() => { unsubscribe(); reject(new Error("Firebase sign-in took too long. Please reload and try again.")); }, 15000);
    unsubscribe = onAuthStateChanged(auth, user => { clearTimeout(timeout); unsubscribe(); resolve(user); }, error => { clearTimeout(timeout); unsubscribe(); reject(error); });
  });
}

let authReady;
async function getStudentUser() {
  if (!authReady) authReady = firstAuthState();
  let user = await authReady;
  if (!user) { const credential = await signInAnonymously(auth); user = credential.user; }
  return user;
}

const toolInstructions = {
  tutor: "",
  notes: "Create clear, concise revision notes with definitions, key points and one example for this topic: ",
  quiz: "Create 5 class-level multiple-choice practice questions. Give four options, the correct answer and a short explanation. Topic: ",
  solver: "Explain the following school question step by step. Do not invent missing values. Question: ",
  visual: "Explain this concept as a simple text flowchart or concept map, then explain each stage: ",
  planner: "Create a realistic 7-day study plan for this topic, with short daily tasks and revision: ",
  ideas: "Help turn this learning idea into a clear school project or study prompt: "
};

window.__efAskTutor = async ({ topic, tool = "tutor", language = "Hindi", depth = "normal", history = [], attachment = null, className = "", track = "board_prep" }) => {
  const user = await getStudentUser();
  const token = await user.getIdToken();
  const className = sessionStorage.getItem("ef_guest_class") || localStorage.getItem("ef_selected_class") || "Class 10";
  const question = (toolInstructions[tool] || "") + topic;
  const mappedHistory = history.slice(-8).map(item => ({ role: item.role === "assistant" ? "model" : "user", text: String(item.text || "").slice(0, 1500) })).filter(item => item.text);
  const normalizedLanguage = language === "en" || language === "English" ? "English" : language === "Bilingual" ? "Bilingual" : "Hindi";
  const normalizedDepth = depth === "exam" ? "exam" : depth === "quick" ? "quick" : "normal";
  const data = { question, className: String(className || sessionStorage.getItem("ef_guest_class") || localStorage.getItem("ef_selected_class") || "Class 10"), track, subject: "General study", topic: String(topic).slice(0, 160), tool, language: normalizedLanguage, depth: normalizedDepth, history: mappedHistory };
  if (attachment && attachment.mimeType === "application/pdf") data.document = attachment;
  else if (attachment) data.image = attachment;
  const response = await fetch(API_BASE.replace(/\/+$/, "") + "/api/aiTutorChat", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
    body: JSON.stringify({ data })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || result.message || "AI service returned HTTP " + response.status);
  const answer = String(result.data?.answer || result.answer || "").trim();
  if (!answer) throw new Error("AI Tutor returned an empty answer.");
  return answer;
};

window.__efLearnAuthReady = true;
