const express = require("express");
const cors = require("cors");
const { initializeApp, cert, getApps } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp, FieldPath } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const https = require("https");
const crypto = require("crypto");
const aiAcademyCurriculum = require("./ai-academy-curriculum");
const schoolCurriculum = require("./school-curriculum");

const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!rawServiceAccount) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON environment variable is required.");
const serviceAccount = JSON.parse(rawServiceAccount);
if (!getApps().length) initializeApp({ credential: cert(serviceAccount) });

const db = getFirestore();
const auth = getAuth();
const app = express();
const allowedOrigins = new Set([
  "https://edufuture-1c3dd.web.app",
  "https://edufuture-1c3dd.firebaseapp.com",
  "https://studymeld-1c3dd.web.app",
  "https://studymeld-1c3dd.firebaseapp.com",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
  ...(process.env.EXTRA_ALLOWED_ORIGINS || "").split(",").map(origin => origin.trim()).filter(Boolean),
  ...(process.env.EXTRA_ALLOWED_ORIGIN ? [process.env.EXTRA_ALLOWED_ORIGIN.trim()] : [])
]);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by StudyMeld API."));
  },
  methods: ["POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-File-Name", "X-File-Type"]
}));
app.use(express.json({ limit: "20mb" }));

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function geminiHttpsRequest(endpoint, body, timeoutMs = 75000, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(endpoint);
    const request = https.request(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        ...extraHeaders
      }
    }, response => {
      const chunks = [];
      let size = 0;
      response.on("data", chunk => {
        size += chunk.length;
        if (size > 8 * 1024 * 1024) {
          request.destroy(Object.assign(new Error("Gemini response बहुत बड़ा है।"), { code: "RESPONSE_TOO_LARGE" }));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => {
        const status = Number(response.statusCode || 0);
        resolve({ status, ok: status >= 200 && status < 300, raw: Buffer.concat(chunks).toString("utf8") });
      });
      response.on("error", reject);
    });
    request.setTimeout(timeoutMs, () => {
      request.destroy(Object.assign(new Error("Gemini ने समय पर जवाब नहीं दिया।"), { code: "ETIMEDOUT" }));
    });
    request.on("error", reject);
    request.end(body);
  });
}

async function learningModelRequest(prompt, options = {}) {
  const customUrl = String(process.env.CUSTOM_MODEL_URL || "").trim();
  const maxOutputTokens = Math.max(256, Math.min(7000, Number(options.maxOutputTokens) || 2400));
  const temperature = Number.isFinite(Number(options.temperature)) ? Number(options.temperature) : 0.25;
  if (customUrl) {
    const body = JSON.stringify({
      model: process.env.CUSTOM_MODEL_NAME || "edu-custom",
      messages: [{ role: "system", content: "You are StudyMeld, a safe and accurate tutor for Indian school students in classes 6 to 12. Use age-appropriate language. Follow the requested output format exactly." }, { role: "user", content: prompt }],
      temperature, max_tokens: maxOutputTokens, response_format: options.json ? { type: "json_object" } : undefined
    });
    const response = await geminiHttpsRequest(customUrl, body, options.timeoutMs || 90000, {
      ...(process.env.CUSTOM_MODEL_API_KEY ? { Authorization: "Bearer " + process.env.CUSTOM_MODEL_API_KEY } : {})
    });
    let parsed = {}; try { parsed = JSON.parse(response.raw || "{}"); } catch {}
    if (!response.ok) return response;
    const content = parsed.choices?.[0]?.message?.content || parsed.message?.content || parsed.response || "";
    return { ...response, raw: JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof content === "string" ? content : JSON.stringify(content) }] } }] }) };
  }
  const key = String(process.env.GEMINI_API_KEY || "").trim();
  if (!key) fail("failed-precondition", "Gemini API Key या Custom Model endpoint configure नहीं है।");
  const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash") + ":generateContent?key=" + encodeURIComponent(key);
  return geminiHttpsRequest(endpoint, JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens, temperature, ...(options.json ? { responseMimeType: "application/json" } : {}) }
  }), options.timeoutMs || 90000);
}

const storageBucket = process.env.SUPABASE_BUCKET || "learning";
function storagePathUrl(path) {
  return String(path).split("/").map(encodeURIComponent).join("/");
}

async function deleteStorageObject(path) {
  const clean = String(path || "").replace(/^\/+/, "");
  if (!clean || clean.split("/").some(part => !part || part === "." || part === "..")) return;
  await supabaseStorageRequest("/object/" + encodeURIComponent(storageBucket), {
    method: "DELETE", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [clean] })
  });
}
async function signedStorageUrl(path, expiresIn = 3600) {
  const signed = await supabaseStorageRequest("/object/sign/" + encodeURIComponent(storageBucket) + "/" + storagePathUrl(path), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn })
  });
  const relative = signed.signedURL || signed.signedUrl;
  if (!relative) fail("internal", "Secure media link नहीं बन सका।");
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  return /^https?:\/\//i.test(relative) ? relative :
    (relative.startsWith("/storage/v1/") ? base + relative : base + "/storage/v1" + (relative.startsWith("/") ? relative : "/" + relative));
}
async function supabaseStorageRequest(endpoint, options = {}) {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";
  if (!base || !secret) fail("failed-precondition", "Supabase Storage की server key अभी Render में configure नहीं है।");
  const response = await fetch(base + "/storage/v1" + endpoint, {
    ...options,
    headers: {
      apikey: secret,
      ...(!secret.startsWith("sb_secret_") ? { Authorization: "Bearer " + secret } : {}),
      ...(options.headers || {})
    }
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
  if (!response.ok) {
    const error = new Error(data.message || data.error || "Supabase Storage request failed (" + response.status + ").");
    error.code = response.status === 404 ? "not-found" : "internal";
    error.status = response.status;
    error.supabaseCode = typeof data.code === "string" ? data.code : (typeof data.error === "string" ? data.error : null);
    throw error;
  }
  return data;
}
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const match = header.match(/^Bearer (.+)$/i);
    if (!match) return res.status(401).json({ error: { code: "unauthenticated", message: "कृपया पहले लॉगिन करें।" } });
    req.user = await auth.verifyIdToken(match[1]);
    next();
  } catch (error) {
    return res.status(401).json({ error: { code: "unauthenticated", message: "Login session मान्य नहीं है। दोबारा login करें।" } });
  }
}
async function roleOf(uid) {
  const snap = await db.doc("roles/" + uid).get();
  return snap.exists ? snap.data().role : "student";
}
function requireRegisteredStudent(req){
  if(req.user?.firebase?.sign_in_provider==="anonymous")fail("permission-denied","Official Quiz, Question Reports और Ranking के लिए Sign In या account बनाना जरूरी है।");
}
async function requireAdmin(req, superOnly = false) {
  const role = await roleOf(req.user.uid);
  if (!["admin", "superadmin"].includes(role) || (superOnly && role !== "superadmin")) {
    fail("permission-denied", superOnly ? "यह सुविधा केवल Super Admin के लिए है।" : "केवल Admin उपयोग कर सकता है।");
  }
  return req.user.uid;
}
async function recordAdminActivity(uid, action, entityType, entityId, details = {}) {
  try {
    await db.collection("adminActivity").add({
      actorUid: uid, action: String(action).slice(0,80),
      entityType: String(entityType).slice(0,50), entityId: String(entityId||"").slice(0,140),
      details: JSON.parse(JSON.stringify(details||{})), createdAt: FieldValue.serverTimestamp()
    });
  } catch (error) { console.error("Activity log write failed:", error.message); }
}
async function requireTeacher(req, subject, className) {
  const role = await roleOf(req.user.uid);
  if (!["teacher", "admin", "superadmin"].includes(role)) fail("permission-denied", "यह सुविधा केवल Teacher या Admin के लिए है।");
  if (["admin", "superadmin"].includes(role)) return true;
  const snap = await db.doc("teacherAssignments/" + req.user.uid).get();
  const assignment = snap.exists ? snap.data() : {};
  const subjects = assignment.subjects || [];
  const classes = assignment.classes || [];
  if (subject && !subjects.some(x => String(x).toLowerCase() === String(subject).toLowerCase())) fail("permission-denied", "यह विषय आपको assign नहीं किया गया है।");
  if (subject && (!className || !classes.length || !classes.some(x => normalizeClassName(x) === normalizeClassName(className)))) fail("permission-denied", "यह कक्षा आपको assign नहीं की गई है।");
  return true;
}

function normalizeClassName(value) {
  return String(value || "").toLowerCase().replace(/^(class|कक्षा)\s*/i, "").replace(/[^\p{L}\p{N}]/gu, "");
}

async function setRole(uid, role, extra = {}) {
  const user = await auth.getUser(uid);
  await db.doc("roles/" + uid).set({
    role, email: (user.email || "").toLowerCase(),
    displayName: user.displayName || "", updatedAt: FieldValue.serverTimestamp(), ...extra
  }, { merge: true });
  const claims = { ...(user.customClaims || {}) };
  if (role === "student") delete claims.role;
  else claims.role = role;
  await auth.setCustomUserClaims(uid, claims);
}

async function createIfMissing(ref, data) {
  try { await ref.create(data); return true; }
  catch (error) {
    if (error.code === "already-exists" || error.code === "ALREADY_EXISTS") return false;
    throw error;
  }
}
async function ensureSchoolCurriculum(courseId, uid) {
  const batch=schoolCurriculum[courseId];
  if(!batch)return;
  const existingSnap=await db.collection("courseLessons").where("courseId","==",courseId).get();
  const existingSections=new Set(existingSnap.docs.filter(doc=>doc.data().published===true).map(doc=>String(doc.data().section||"")));
  let nextOrder=existingSnap.docs.reduce((max,doc)=>doc.data().published===true?Math.max(max,Number(doc.data().order)||0):max,0)+1;
  let created=0;
  for(const lesson of batch.lessons){
    if(existingSections.has(lesson.section))continue;
    const order=existingSnap.empty?lesson.order:nextOrder++;
    const id="school_"+courseId+"_"+lesson.order;
    const ref=db.collection("courseLessons").doc(id);
    const didCreate=await createIfMissing(ref,{courseId,title:lesson.title,body:lesson.body,section:lesson.section,order,estimatedMinutes:lesson.minutes||16,revisionNotes:lesson.revisionNotes||[],materials:[],published:true,source:"studymeld-school-curriculum-v1",seeded:true,updatedBy:uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
    if(didCreate)created++;
  }
  const assessmentRef=db.doc("courseModuleAssessments/"+courseId);
  await createIfMissing(assessmentRef,{courseId,questions:batch.assessment,status:"published",source:"studymeld-school-curriculum-v1",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
  const projectRef=db.doc("courseProjects/"+courseId);
  await createIfMissing(projectRef,{courseId,...batch.project,status:"published",source:"studymeld-school-curriculum-v1",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
  if(created)console.info("StudyMeld school curriculum seeded",courseId,created);
}
async function ensureAIAcademyCurriculum(courseId, uid) {
  const batch=aiAcademyCurriculum.find(item=>item.id===courseId);
  if(!batch)return false;
  const existingSnap=await db.collection("courseLessons").where("courseId","==",courseId).get();
  const existingOrders=new Set(existingSnap.docs.filter(doc=>doc.data().published===true).map(doc=>Number(doc.data().order)));
  for(const lesson of batch.lessons){
    if(existingOrders.has(lesson.order))continue;
    const ref=db.collection("courseLessons").doc("aiacademy_"+courseId+"_"+lesson.order);
    await createIfMissing(ref,{courseId,title:lesson.title,body:lesson.body,section:lesson.section,order:lesson.order,estimatedMinutes:lesson.minutes||15,revisionNotes:lesson.revisionNotes||[],materials:[],published:true,source:"studymeld-ai-academy-v1",updatedBy:uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
  }
  const assessmentRef=db.doc("courseModuleAssessments/"+courseId);
  await createIfMissing(assessmentRef,{courseId,questions:batch.assessment,status:"published",source:"studymeld-ai-academy-v1",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
  const projectRef=db.doc("courseProjects/"+courseId);
  await createIfMissing(projectRef,{courseId,...batch.project,status:"published",source:"studymeld-ai-academy-v1",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
  return true;
}
async function run(name, req) {
  const uid = req.user.uid;
  const d = req.body && req.body.data && typeof req.body.data === "object" ? req.body.data : {};
  switch (name) {
    case "ensureStudentRole": {
      const ref = db.doc("roles/" + uid);
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) tx.create(ref, {
          role: "student", email: (req.user.email || "").toLowerCase(),
          displayName: req.user.name || "", className: "", createdAt: FieldValue.serverTimestamp()
        });
        else if (!snap.data().displayName && req.user.name) tx.set(ref, {
          displayName: req.user.name, email: (req.user.email || "").toLowerCase(),
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
      });
      return { role: await roleOf(uid) };
    }
    case "saveStudentProfile": {
      const currentRole = await roleOf(uid);
      if (currentRole !== "student") fail("permission-denied", "केवल Student अपना profile पूरा कर सकता है।");
      const displayName = String(d.displayName || "").trim().replace(/\s+/g, " ").slice(0, 80);
      const allowedPaths = new Set(["school","spoken-english","artificial-intelligence","python-programming","html-css","javascript","law-awareness","digital-literacy","computer-basics","communication-skills"]);
      const learningPaths = [...new Set((Array.isArray(d.learningPaths) ? d.learningPaths : []).filter(x => allowedPaths.has(String(x))))];
      const hasSchool = learningPaths.includes("school");
      const className = hasSchool ? String(d.className || "").trim().slice(0, 30) : "";
      const boardOptions = ["CBSE","Bihar Board","UP Board","Maharashtra Board","Other State Board"];
      const board = hasSchool && boardOptions.includes(d.board) ? d.board : "";
      const mediumOptions = ["Hindi","English","Hinglish"];
      const medium = hasSchool && mediumOptions.includes(d.medium) ? d.medium : "";
      const batchInterest = d.batchInterest === true;
      const batchOptions = ["spoken-english","programming","school","other"];
      const batchCategory = batchInterest && batchOptions.includes(d.batchCategory) ? d.batchCategory : "";
      const spokenEnglishLevel = ["beginner","intermediate","advanced"].includes(d.spokenEnglishLevel) ? d.spokenEnglishLevel : "beginner";
      if (displayName.length < 2 || !learningPaths.length) fail("invalid-argument", "पूरा नाम और कम-से-कम एक learning path चुनना जरूरी है।");
      if (hasSchool && (!className || !board || !medium)) fail("invalid-argument", "School Classes के लिए class, board और learning medium चुनें।");
      await auth.updateUser(uid, { displayName });
      const profile = {
        role: "student", email: (req.user.email || "").toLowerCase(),
        displayName, className, board, medium, learningPaths, batchInterest, batchCategory,
        spokenEnglishLevel, profileCompleted: true, onboardingVersion: 2,
        updatedAt: FieldValue.serverTimestamp()
      };
      await db.doc("roles/" + uid).set(profile, { merge: true });
      return { ok: true, displayName, className, board, medium, learningPaths, batchInterest, batchCategory, spokenEnglishLevel };
    }
    case "bootstrapFirstAdmin": {
      const email = (req.user.email || "").toLowerCase();
      const allowed = (process.env.BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
      if (!allowed || email !== allowed) fail("permission-denied", "यह ईमेल First Super Admin के लिए configured नहीं है।");
      const lockRef = db.doc("system/bootstrap");
      const roleRef = db.doc("roles/" + uid);
      await db.runTransaction(async tx => {
        const lock = await tx.get(lockRef);
        if (lock.exists && lock.data().completed) fail("already-exists", "First Admin setup पहले ही हो चुका है।");
        tx.set(lockRef, { completed: true, uid, email, createdAt: FieldValue.serverTimestamp() });
        tx.set(roleRef, { role: "superadmin", email, displayName: req.user.name || "", createdAt: FieldValue.serverTimestamp() }, { merge: true });
      });
      const user = await auth.getUser(uid);
      await auth.setCustomUserClaims(uid, { ...(user.customClaims || {}), role: "superadmin" });
      return { ok: true, role: "superadmin" };
    }
    case "addAdmin": {
      const actor = await requireAdmin(req, true);
      const email = String(d.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("invalid-argument", "सही ईमेल लिखें।");
      let target;
      try { target = await auth.getUserByEmail(email); }
      catch { fail("not-found", "इस ईमेल से पहले एक बार account बनाकर login करना होगा।"); }
      if (target.uid === actor) fail("invalid-argument", "अपने account की role बदलने के लिए यह विकल्प उपयोग न करें।");
      if (await roleOf(target.uid) === "superadmin") fail("failed-precondition", "किसी दूसरे Super Admin को Admin में नहीं बदला जा सकता।");
      await setRole(target.uid, "admin", { addedBy: actor });
      return { ok: true };
    }
    case "removeAdmin": {
      const actor = await requireAdmin(req, true);
      const targetUid = String(d.uid || "");
      if (!targetUid || targetUid === actor) fail("invalid-argument", "किसी दूसरे Admin को चुनें।");
      if (await roleOf(targetUid) !== "admin") fail("failed-precondition", "यह account Admin नहीं है या Super Admin है।");
      await setRole(targetUid, "student", { removedBy: actor, removedAt: FieldValue.serverTimestamp() });
      return { ok: true };
    }
    case "listAdmins": {
      await requireAdmin(req, true);
      const snap = await db.collection("roles").where("role", "in", ["admin", "superadmin"]).get();
      return { admins: snap.docs.map(x => ({ uid: x.id, ...x.data() })) };
    }
    case "saveQuiz": {
      await requireAdmin(req);
      const questions = Array.isArray(d.questions) ? d.questions : [];
      const title = String(d.title || "").trim();
      const duration = Number(d.duration);
      if (!title || !questions.length || questions.length > 2000) fail("invalid-argument", "Quiz title और 1 से 2000 questions जरूरी हैं।");
      if (!Number.isFinite(duration) || duration < 1 || duration > 600) fail("invalid-argument", "Timer 1 से 600 मिनट के बीच रखें।");
      let totalMarks = 0;
      questions.forEach((q, i) => {
        const type = q.type === "subjective" ? "subjective" : "objective";
        const marks = Number(q.marks ?? 1);
        if (!String(q.text || "").trim() || !Number.isFinite(marks) || marks <= 0 || marks > 100) fail("invalid-argument", "Question " + (i + 1) + " का text और marks जाँचें।");
        if (type === "objective" && (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6 ||
          q.options.some(x => !String(x || "").trim()) || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length)) {
          fail("invalid-argument", "Objective Question " + (i + 1) + " में options या सही answer जाँचें।");
        }
        totalMarks += marks;
      });
      const quizRef = db.collection("quizzes").doc();
      await quizRef.set({
        title, subject: String(d.subject || "General").trim(),
        topic: String(d.topic || "").trim(), className: String(d.className || "").trim(),
        duration, questionCount: questions.length, totalMarks,
        quizType: ["objective","subjective","mixed"].includes(d.quizType) ? d.quizType : (questions.every(q=>q.type==="subjective")?"subjective":questions.every(q=>q.type!=="subjective")?"objective":"mixed"),
        status: "draft",
        createdBy: uid, createdAt: FieldValue.serverTimestamp()
      });
      const writer = db.bulkWriter();
      questions.forEach((q, i) => {
        const type = q.type === "subjective" ? "subjective" : "objective";
        writer.set(quizRef.collection("publicQuestions").doc(String(i)), {
          text: String(q.text).trim(), type,
          options: type === "objective" ? q.options.map(x => String(x).trim()) : [],
          marks: Number(q.marks ?? 1), index: i,
          topic: String(q.topic || d.topic || d.subject || "General").trim(),
          difficulty: ["easy", "medium", "hard"].includes(q.difficulty) ? q.difficulty : "medium"
        });
        writer.set(quizRef.collection("privateAnswers").doc(String(i)), {
          answer: type === "objective" ? q.answer : null,
          modelAnswer: type === "subjective" ? String(q.modelAnswer || "") : "",
          explanation: String(q.explanation || ""),
          marks: Number(q.marks ?? 1), type
        });
      });
      await writer.close();
      let publishedAt = null, closesAt = null, resultsAt = null;
      if (d.publish !== false) {
        const publishedMs = Date.now();
        publishedAt = Timestamp.fromMillis(publishedMs);
        closesAt = Timestamp.fromMillis(publishedMs + 48 * 60 * 60 * 1000);
        resultsAt = Timestamp.fromMillis(publishedMs + 72 * 60 * 60 * 1000);
        await quizRef.update({ status: "published", publishedAt, closesAt, resultsAt });
      }
      return { id: quizRef.id, questionCount: questions.length, totalMarks,
        closesAt: closesAt?.toDate().toISOString() || null,
        resultsAt: resultsAt?.toDate().toISOString() || null };
    }
    case "reportQuizQuestion": {
      requireRegisteredStudent(req);
      if (await roleOf(uid) !== "student") fail("permission-denied", "केवल Student प्रश्न report कर सकता है।");
      const quizId = String(d.quizId || "").trim();
      const questionId = String(d.questionId || "").trim();
      const reason = String(d.reason || "").trim().slice(0, 500);
      if (!quizId || !questionId || reason.length < 3) fail("invalid-argument", "Quiz, question और report reason जरूरी हैं।");
      const quizRef = db.doc("quizzes/" + quizId);
      const quizSnap = await quizRef.get();
      if (!quizSnap.exists || quizSnap.data().status !== "published") fail("not-found", "Quiz उपलब्ध नहीं है।");
      const questionSnap = await quizRef.collection("publicQuestions").doc(questionId).get();
      if (!questionSnap.exists) fail("not-found", "Question नहीं मिला।");
      const profileSnap = await db.doc("roles/" + uid).get();
      const studentClass = profileSnap.exists ? profileSnap.data().className : "";
      const quizClass = String(quizSnap.data().className || "").trim();
      const generalClass = !quizClass || ["all", "general", "सभी"].includes(quizClass.toLowerCase());
      if (!generalClass && normalizeClassName(studentClass) !== normalizeClassName(quizClass)) fail("permission-denied", "यह Quiz आपकी कक्षा के लिए नहीं है।");
      const reportRef = db.collection("quizQuestionReports").doc();
      await reportRef.set({
        quizId, questionId, quizTitle: String(quizSnap.data().title || ""),
        questionText: String(questionSnap.data().text || "").slice(0, 2000),
        reason, reportedBy: uid, status: "open", createdAt: FieldValue.serverTimestamp()
      });
      return { ok: true, reportId: reportRef.id };
    }
    case "getQuizQuestionReports": {
      await requireAdmin(req);
      const snap=await db.collection("quizQuestionReports").orderBy("createdAt","desc").limit(200).get();
      return {reports:snap.docs.map(x=>({id:x.id,...x.data(),createdAt:x.data().createdAt?.toDate?.().toISOString?.()||null}))};
    }
    case "updateQuizQuestionReportStatus": {
      await requireAdmin(req);
      const reportId=String(d.reportId||"").trim();
      const status=String(d.status||"").trim();
      if(!reportId||!["reviewed","resolved"].includes(status))fail("invalid-argument","Valid report ID और status जरूरी हैं।");
      const ref=db.doc("quizQuestionReports/"+reportId),snap=await ref.get();
      if(!snap.exists)fail("not-found","Report नहीं मिली।");
      await ref.update({status,reviewedBy:uid,updatedAt:FieldValue.serverTimestamp()});
      return {ok:true};
    }
    case "startQuiz": {
      requireRegisteredStudent(req);
      if (await roleOf(uid) !== "student") fail("permission-denied", "केवल Student Quiz attempt कर सकता है।");
      const quizId = String(d.id || "");
      if (!quizId) fail("invalid-argument", "Quiz ID missing.");
      const quizRef = db.doc("quizzes/" + quizId);
      const quizSnap = await quizRef.get();
      if (!quizSnap.exists || quizSnap.data().status !== "published") fail("not-found", "Quiz उपलब्ध नहीं है।");
      const quiz = quizSnap.data();
      if (await roleOf(uid) === "student") {
        const profileSnap = await db.doc("roles/" + uid).get();
        const studentClass = profileSnap.exists ? profileSnap.data().className : "";
        const quizClass = String(quiz.className || "").trim();
        const generalClass = !quizClass || ["all", "general", "सभी"].includes(quizClass.toLowerCase());
        if (!generalClass && normalizeClassName(studentClass) !== normalizeClassName(quizClass)) {
          fail("permission-denied", "यह Quiz आपकी कक्षा के लिए नहीं है।");
        }
      }
      const closesAtMs = quiz.closesAt?.toMillis?.() || (quiz.publishedAt?.toMillis?.() || 0) + 48 * 60 * 60 * 1000;
      const attemptRef = quizRef.collection("attempts").doc(uid);
      let attemptData = null;
      await db.runTransaction(async tx => {
        const existing = await tx.get(attemptRef);
        if (existing.exists) {
          if (existing.data().status !== "started") fail("already-exists", "आप यह Quiz पहले submit कर चुके हैं। Result 72 घंटे बाद खुलेगा।");
          attemptData = existing.data();
          return;
        }
        if (!closesAtMs || Date.now() >= closesAtMs) fail("failed-precondition", "यह Quiz उपलब्ध नहीं है। Attempt करने की 48 घंटे की अवधि समाप्त हो गई है।");
        const expiresAt = Timestamp.fromMillis(Date.now() + quiz.duration * 60000);
        attemptData = { uid, status: "started", expiresAt, closesAt: Timestamp.fromMillis(closesAtMs) };
        tx.create(attemptRef, { ...attemptData, startedAt: FieldValue.serverTimestamp() });
      });
      const questions = await quizRef.collection("publicQuestions").orderBy("index").get();
      return { attemptId: uid, title: quiz.title, duration: quiz.duration,
        expiresAt: attemptData.expiresAt.toDate().toISOString(),
        questions: questions.docs.map(x => ({ id: x.id, ...x.data() })) };
    }
    case "submitQuiz": {
      requireRegisteredStudent(req);
      if (await roleOf(uid) !== "student") fail("permission-denied", "केवल Student Quiz submit कर सकता है।");
      const quizId = String(d.id || "");
      const attemptId = String(d.attemptId || "");
      const answers = d.answers && typeof d.answers === "object" && !Array.isArray(d.answers) ? d.answers : {};
      if (!quizId || attemptId !== uid) fail("invalid-argument", "Quiz attempt मान्य नहीं है।");
      const quizRef = db.doc("quizzes/" + quizId);
      const quizSnap = await quizRef.get();
      if (!quizSnap.exists || quizSnap.data().status !== "published") fail("not-found", "Quiz उपलब्ध नहीं है।");
      const quizData = quizSnap.data();
      const profileSnap = await db.doc("roles/" + uid).get();
      const studentClass = profileSnap.exists ? profileSnap.data().className : "";
      const quizClass = String(quizData.className || "").trim();
      const generalClass = !quizClass || ["all", "general", "सभी"].includes(quizClass.toLowerCase());
      if (!generalClass && normalizeClassName(studentClass) !== normalizeClassName(quizClass)) fail("permission-denied", "यह Quiz आपकी कक्षा के लिए नहीं है।");
      const attemptRef = quizRef.collection("attempts").doc(uid);
      const [answerSnap, questionSnap] = await Promise.all([
        quizRef.collection("privateAnswers").get(),
        quizRef.collection("publicQuestions").orderBy("index").get()
      ]);
      const validIds = new Set(answerSnap.docs.map(x => x.id));
      if (Object.keys(answers).some(k => !validIds.has(k))) fail("invalid-argument", "Invalid answer key.");
      if (Buffer.byteLength(JSON.stringify(answers), "utf8") > 700 * 1024) fail("invalid-argument", "उत्तर बहुत बड़े हैं। कृपया उत्तर छोटा करके फिर submit करें।");
      const questionById = new Map(questionSnap.docs.map(x => [x.id, x.data()]));
      let objectiveScore = 0, subjectiveScore = 0, objectiveTotal = 0, subjectiveTotal = 0, pendingReview = 0;
      answerSnap.forEach(x => {
        const a = x.data(), q = questionById.get(x.id) || {}, marks = Number(a.marks || q.marks || 1);
        if (a.type === "subjective" || q.type === "subjective") {
          subjectiveTotal += marks;
          if (String(answers[x.id] || "").trim()) pendingReview++;
        } else {
          objectiveTotal += marks;
          if (Number.isInteger(answers[x.id]) && answers[x.id] === a.answer) objectiveScore += marks;
        }
      });
      const userRecord = await auth.getUser(uid);
      const releaseAt = quizData.resultsAt || Timestamp.fromMillis((quizData.publishedAt?.toMillis?.() || Date.now()) + 72 * 60 * 60 * 1000);
      const totalMarks = Number(quizData.totalMarks || questionSnap.docs.reduce((n,x)=>n+Number(x.data().marks||1),0));
      await db.runTransaction(async tx => {
        const current = await tx.get(attemptRef);
        if (!current.exists || current.data().status !== "started" || current.data().uid !== uid) fail("already-exists", "यह Quiz पहले submit हो चुका है।");
        if (Date.now() > current.data().expiresAt.toMillis() + 30000) fail("deadline-exceeded", "Quiz का समय समाप्त हो गया।");
        tx.update(attemptRef, { status: "submitted", answers, objectiveScore, subjectiveScore: 0, pendingReview, releaseAt, submittedAt: FieldValue.serverTimestamp() });
        tx.set(quizRef.collection("leaderboard").doc(uid), {
          uid, email: (userRecord.email || "").toLowerCase(), displayName: userRecord.displayName || "",
          score: objectiveScore, objectiveScore, subjectiveScore: 0, objectiveTotal, subjectiveTotal,
          total: totalMarks, pendingReview, releaseAt, submittedAt: FieldValue.serverTimestamp()
        });
      });

      const mistakeWriter=db.bulkWriter();
      answerSnap.forEach(x=>{
        const answerData=x.data(),q=questionById.get(x.id)||{};
        if(answerData.type!=="subjective"&&q.type!=="subjective"&&Number.isInteger(answers[x.id])&&answers[x.id]!==answerData.answer){
          const options=Array.isArray(q.options)?q.options:[];
          mistakeWriter.set(db.collection("studentLearning").doc(uid).collection("mistakes").doc(),{
            question:String(q.text||"Quiz question").slice(0,1200),
            correctAnswer:String(options[answerData.answer]??("Option "+(Number(answerData.answer)+1))).slice(0,1200),
            studentAnswer:String(options[answers[x.id]]??("Option "+(Number(answers[x.id])+1))).slice(0,1200),
            topic:String(quizData.topic||quizData.title||"Quiz").slice(0,140),
            subject:String(quizData.subject||"").slice(0,80),source:"quiz",reviewed:false,createdAt:FieldValue.serverTimestamp()
          });
        }
      });
      await mistakeWriter.close();
      return { submitted: true, objectiveScore, pendingReview, releaseAt: releaseAt.toDate().toISOString() };
    }
    case "getLeaderboard": {
      const quizRef = db.doc("quizzes/" + String(d.id || ""));
      const quiz = await quizRef.get();
      if (!quiz.exists) fail("not-found", "Quiz नहीं मिला।");
      const requesterRole = await roleOf(uid);
      const isAdmin = ["admin", "superadmin"].includes(requesterRole);
      const quizData = quiz.data();
      if (requesterRole === "student" && quizData.status !== "published") fail("not-found", "Quiz उपलब्ध नहीं है।");
      if (requesterRole === "student") {
        const profile = await db.doc("roles/" + uid).get();
        const studentClass = profile.exists ? profile.data().className : "";
        const quizClass = String(quizData.className || "").trim();
        const generalClass = !quizClass || ["all", "general", "सभी"].includes(quizClass.toLowerCase());
        if (!generalClass && normalizeClassName(studentClass) !== normalizeClassName(quizClass)) fail("permission-denied", "यह Quiz आपकी कक्षा के लिए नहीं है।");
      } else if (requesterRole === "teacher") {
        await requireTeacher(req, quizData.subject, quizData.className);
      } else if (!isAdmin) {
        fail("permission-denied", "यह परिणाम देखने की अनुमति नहीं है।");
      }
      const rankingType = d.rankingType === "subjective" ? "subjective" : "objective";
      const releaseAt = quizData.resultsAt || Timestamp.fromMillis((quizData.publishedAt?.toMillis?.() || Date.now()) + 72 * 60 * 60 * 1000);
      const snap = await quizRef.collection("leaderboard").get();
      const allRows = snap.docs.map(x => x.data());
      const pendingReview = allRows.reduce((n,x)=>n+Number(x.pendingReview||0),0);
      if (!isAdmin && Date.now() < releaseAt.toMillis()) {
        return { released: false, rankingType, releaseAt: releaseAt.toDate().toISOString(), pendingReview, rows: [] };
      }
      if (!isAdmin && rankingType === "subjective" && pendingReview > 0) {
        return { released: false, rankingType, releaseAt: releaseAt.toDate().toISOString(), pendingReview, rows: [] };
      }
      const scoreOf = x => Number(rankingType === "subjective" ? (x.subjectiveScore||0) : (x.objectiveScore ?? x.score ?? 0));
      allRows.sort((a,b)=>scoreOf(b)-scoreOf(a)||(a.submittedAt?.toMillis()||0)-(b.submittedAt?.toMillis()||0));
      let previousScore = null, previousRank = 0;
      const rows = await Promise.all(allRows.map(async (x,i)=>{
        const value=scoreOf(x);
        if(previousScore===null||value!==previousScore)previousRank=i+1;
        previousScore=value;
        let name=x.displayName||"";
        if(!name||name==="Student"){
          try { const profile=await db.doc("roles/"+x.uid).get(); name=profile.exists?(profile.data().displayName||"Student"):"Student"; } catch { name="Student"; }
        }
        return {uid:x.uid,name,score:value,total:Number(rankingType==="subjective"?(x.subjectiveTotal||0):(x.objectiveTotal??x.total??0)),pendingReview:Number(x.pendingReview||0),rank:previousRank};
      }));
      return { released: isAdmin || (Date.now() >= releaseAt.toMillis() && (rankingType !== "subjective" || pendingReview === 0)), rankingType, releaseAt: releaseAt.toDate().toISOString(), pendingReview, rows };
    }
    case "getMyResults": {
      if (await roleOf(uid) !== "student") fail("permission-denied", "यह सुविधा केवल Student के लिए है।");
      const profile = await db.doc("roles/" + uid).get();
      const studentClass = profile.exists ? profile.data().className : "";
      const quizzes = await db.collection("quizzes").get();
      const now = Date.now(), results = [];
      for (const q of quizzes.docs) {
        const quizData = q.data();
        const quizClass = String(quizData.className || "").trim();
        const generalClass = !quizClass || ["all", "general", "सभी"].includes(quizClass.toLowerCase());
        if (!generalClass && normalizeClassName(studentClass) !== normalizeClassName(quizClass)) continue;
        const snap = await q.ref.collection("leaderboard").doc(uid).get();
        if (!snap.exists) continue;
        const data = snap.data();
        const resultRelease = quizData.resultsAt || Timestamp.fromMillis((quizData.publishedAt?.toMillis?.() || Date.now()) + 72 * 60 * 60 * 1000);
        const released = now >= resultRelease.toMillis();
        let review = [];
        if (released) {
          const [attemptSnap, questionSnap, answerSnap] = await Promise.all([
            q.ref.collection("attempts").doc(uid).get(),
            q.ref.collection("publicQuestions").orderBy("index").get(),
            q.ref.collection("privateAnswers").get()
          ]);
          const attempt = attemptSnap.exists ? attemptSnap.data() : {};
          const chosen = attempt.answers || {}, grades = attempt.grades || {};
          const correctById = new Map(answerSnap.docs.map(x => [x.id, x.data()]));
          review = questionSnap.docs.map(questionDoc => {
            const question = questionDoc.data(), answer = correctById.get(questionDoc.id) || {};
            const subjective = question.type === "subjective" || answer.type === "subjective";
            const selectedAnswer = subjective ? String(chosen[questionDoc.id] || "") : (Number.isInteger(chosen[questionDoc.id]) ? chosen[questionDoc.id] : null);
            const correctAnswer = Number.isInteger(answer.answer) ? answer.answer : null;
            const grade = grades[questionDoc.id] || null;
            return {
              questionId: questionDoc.id, question: question.text || "", options: question.options || [],
              type: subjective ? "subjective" : "objective", marks: Number(question.marks || answer.marks || 1),
              awardedMarks: grade ? Number(grade.marks || 0) : (subjective ? null : (selectedAnswer !== null && selectedAnswer === correctAnswer ? Number(answer.marks || 1) : 0)),
              modelAnswer: answer.modelAnswer || "", topic: question.topic || q.data().subject || "General",
              difficulty: question.difficulty || "medium", selectedAnswer, correctAnswer,
              isCorrect: subjective ? null : selectedAnswer !== null && selectedAnswer === correctAnswer,
              explanation: answer.explanation || ""
            };
          });
        }
        results.push({
          quizId: q.id, title: q.data().title, released,
          ...(released ? { score: data.score, total: data.total, pendingReview: data.pendingReview || 0, review } : {}),
          releaseAt: resultRelease.toDate().toISOString()
        });
      }
      return { results };
    }
    case "getContentDownload": {
      const id = String(d.id || "").trim();
      if (!id) fail("invalid-argument", "Content ID missing.");
      const snap = await db.doc("content/" + id).get();
      if (!snap.exists) fail("not-found", "Content नहीं मिला।");
      const item = snap.data();
      if (item.published !== true) {
        await requireAdmin(req);
      }
      if (!item.storagePath) {
        if (/^https?:\/\//i.test(String(item.url || ""))) return { url: item.url, external: true };
        fail("not-found", "इस सामग्री की फ़ाइल उपलब्ध नहीं है।");
      }
      let objectPath = String(item.storagePath);
      if (objectPath.startsWith("learning/" + id + "/")) objectPath = objectPath.slice("learning/".length);
      if (!objectPath.startsWith(id + "/")) fail("invalid-argument", "Storage path मान्य नहीं है।");
      const signed = await supabaseStorageRequest("/object/sign/" + encodeURIComponent(storageBucket) + "/" + storagePathUrl(objectPath), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresIn: 300 })
      });
      const relative = signed.signedURL || signed.signedUrl;
      if (!relative) fail("internal", "Secure download link नहीं बन सका।");
      const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
      const url = /^https?:\/\//i.test(relative) ? relative :
        (relative.startsWith("/storage/v1/") ? base + relative : base + "/storage/v1" + (relative.startsWith("/") ? relative : "/" + relative));
      return { url, expiresIn: 300 };
    }
    case "discoverPyqPapers": {
      await requireAdmin(req);
      const board=String(d.board||"").trim().slice(0,100);
      const topic=String(d.topic||"").trim().slice(0,140);
      const className=String(d.className||"").trim().slice(0,30);
      const subject=String(d.subject||"").trim().slice(0,80);
      const year=String(d.year||"").trim();
      if(!topic) fail("invalid-argument","Enter a topic to search for.");
      if(!/^20\d{2}$/.test(year)||Number(year)>2100) fail("invalid-argument","A valid four-digit Year is required.");
      const apiKey=String(process.env.GEMINI_API_KEY||"").trim();
      if(!apiKey) fail("failed-precondition","Gemini API key is not configured on the server.");
      const prompt=[
        "You are a careful web research assistant. Find REAL previous-year examination question papers, not newly generated questions.",
        "Use Google Search. Search specifically for the exact topic, exam year and board requested. Try several query variations including topic + board + class + year + question paper PDF. Prefer official board websites and reliable paper archives.",
        "Only include results that are actual previous-year examination question papers. Exclude sample papers, model papers, solutions-only pages, syllabus pages, coaching practice sets and unrelated results.",
        "Return ONLY a JSON array. Each object must contain title, board, className, subject, topic, year, sourceUrl, description. sourceUrl MUST exactly match a URL in the Google Search grounded sources. Never invent a URL. Do not use sourceIndex.",
        "Return at most 12 distinct verified papers. If none can be verified, return an empty array. Never fabricate results.",
        "Requested topic: "+topic,
        "Requested exam year: "+year,
        "Requested board: "+(board||"Any Indian school board"),
        "Requested class: "+(className||"Any class"),
        "Requested subject: "+(subject||"Any subject")
      ].join("\n");
      const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key="+encodeURIComponent(apiKey);
      const response=await geminiHttpsRequest(endpoint,JSON.stringify({
        contents:[{role:"user",parts:[{text:prompt}]}],
        tools:[{google_search:{}}],
        generationConfig:{temperature:0.1,maxOutputTokens:5000}
      }),90000);
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"AI web search is temporarily unavailable.");
      const candidate=payload.candidates?.[0]||{};
      let raw=String(candidate.content?.parts?.map(x=>x.text||"").join("")||"").trim();
      raw=raw.replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/,"");
      let found=[];try{found=JSON.parse(raw)}catch{
        const first=raw.indexOf("["),last=raw.lastIndexOf("]");
        if(first>=0&&last>first){try{found=JSON.parse(raw.slice(first,last+1))}catch{}}
      }
      if(!Array.isArray(found))fail("unavailable","AI search returned an unreadable result. Please try again.");
      const chunks=candidate.groundingMetadata?.groundingChunks||[];
      const sources=chunks.map(x=>x.web).filter(x=>x&&/^https?:\/\//i.test(String(x.uri||"")));
      const normalizeUrl=value=>{try{const u=new URL(String(value));u.hash="";u.search="";return u.toString().replace(/\/$/,"").toLowerCase()}catch{return ""}};
      const grounded=new Map(sources.map(source=>[normalizeUrl(source.uri),source]));
      const results=[];
      for(const item of found.slice(0,12)){
        const requestedUrl=normalizeUrl(item.sourceUrl||"");
        let source=requestedUrl?grounded.get(requestedUrl):null;
        if(!source){const index=Number(item.sourceIndex);source=Number.isInteger(index)?sources[index]:null;}
        if(!source?.uri)continue;
        const sourceUrl=String(source.uri).slice(0,1800);
        const title=String(item.title||source.title||"Question Paper").trim().slice(0,180);
        const ref=db.collection("pyqDiscovery").doc();
        const record={title,board:String(item.board||board||"").slice(0,100),className:String(item.className||className||"").slice(0,30),subject:String(item.subject||subject||"General").slice(0,80),topic:String(item.topic||topic).slice(0,140),year,description:String(item.description||"Found by StudyMeld AI. Verify the source before publishing.").slice(0,500),sourceUrl,sourceTitle:String(source.title||title).slice(0,240),status:"pending",createdBy:uid,createdAt:FieldValue.serverTimestamp()};
        await ref.set(record);
        results.push({id:ref.id,...record,createdAt:null});
      }
      await recordAdminActivity(uid,"discover","pyq",board+"-"+topic+"-"+year,{subject,count:results.length,checkedSources:sources.length});
      return {results,checkedSources:sources.length,searchQueries:candidate.groundingMetadata?.webSearchQueries||[]};
    }
    case "listPyqDiscovery": {
      await requireAdmin(req);
      const snap=await db.collection("pyqDiscovery").where("status","==","pending").limit(100).get();
      return {results:snap.docs.map(x=>({id:x.id,...x.data()}))};
    }
    case "reviewPyqDiscovery": {
      await requireAdmin(req);
      const id=String(d.id||"").trim(),decision=d.decision==="approve"?"approve":d.decision==="reject"?"reject":"";
      if(!id||!decision)fail("invalid-argument","A discovery ID and review decision are required.");
      const ref=db.doc("pyqDiscovery/"+id),snap=await ref.get();
      if(!snap.exists)fail("not-found","Discovered paper not found.");
      const item=snap.data();
      if(item.status!=="pending")return {ok:true,status:item.status,alreadyReviewed:true};
      if(decision==="reject"){
        await ref.update({status:"rejected",reviewedBy:uid,reviewedAt:FieldValue.serverTimestamp()});
        await recordAdminActivity(uid,"reject","pyq",id,{title:item.title||""});
        return {ok:true,status:"rejected"};
      }
      if(!/^https?:\/\//i.test(String(item.sourceUrl||""))||!String(item.board||"").trim()||!String(item.className||"").trim()||!/^20\d{2}$/.test(String(item.year||"")))fail("failed-precondition","The source link, board, class or year is incomplete. Reject this result and search again.");
      const contentRef=db.collection("content").doc();
      await contentRef.set({title:String(item.title||"Question Paper").slice(0,180),subject:String(item.subject||"General").slice(0,80),type:"pyq",board:String(item.board||"").slice(0,100),className:String(item.className||"").slice(0,30),year:String(item.year||""),description:String(item.description||"").slice(0,500),url:String(item.sourceUrl),storagePath:"",published:true,sourceTitle:String(item.sourceTitle||""),sourceUrl:String(item.sourceUrl),createdBy:uid,createdAt:FieldValue.serverTimestamp(),aiDiscovered:true});
      await ref.update({status:"approved",publishedContentId:contentRef.id,reviewedBy:uid,reviewedAt:FieldValue.serverTimestamp()});
      await recordAdminActivity(uid,"publish","pyq",contentRef.id,{title:item.title||"",board:item.board||"",year:item.year||""});
      return {ok:true,status:"approved",contentId:contentRef.id};
    }
    case "addContent": {
      await requireAdmin(req);
      if (!String(d.title || "").trim() || (!d.storagePath && !/^https?:\/\//i.test(String(d.url || "")))) fail("invalid-argument", "Title और valid file link जरूरी है।");
      const contentId = String(d.id || "").trim();
      if (d.storagePath && (!contentId || !String(d.storagePath).startsWith(contentId + "/"))) fail("invalid-argument", "Storage path मान्य नहीं है।");
      const ref = contentId ? db.collection("content").doc(contentId) : db.collection("content").doc();
      const type = String(d.type || "note");
      const className = type === "pyq" ? String(d.className || "").trim().slice(0,30) : "";
      const year = type === "pyq" ? String(d.year || "").trim() : "";
      const board = type === "pyq" ? String(d.board || "").trim().slice(0,100) : "";
      if (type === "pyq" && (!className || !/^20\d{2}$/.test(year) || Number(year) > 2100)) fail("invalid-argument", "PYQ Class and valid Year are required.");
      await ref.set({
        title: String(d.title).trim(), subject: String(d.subject || "General"),
        type, className, year, board, description: String(d.description || ""),
        url: String(d.url || ""), storagePath: String(d.storagePath || ""), published: d.published !== false,
        createdBy: uid, createdAt: FieldValue.serverTimestamp()
      });
      return { id: ref.id };
    }
    case "deleteContent": {
      await requireAdmin(req);
      const id = String(d.id || "").trim();
      if (!id) fail("invalid-argument", "Content ID missing.");
      const ref = db.doc("content/" + id), snap = await ref.get();
      if (!snap.exists) return { ok: true, alreadyDeleted: true };
      const path = String(snap.data().storagePath || "");
      if (path) {
        const objectPath = path.startsWith("learning/" + id + "/") ? path.slice("learning/".length) : path;
        if (!objectPath.startsWith(id + "/")) fail("invalid-argument", "Storage path मान्य नहीं है; सुरक्षा के लिए delete रोका गया।");
        await deleteStorageObject(objectPath);
      }
      await ref.delete();
      await recordAdminActivity(uid,"delete","content",id,{title:snap.data().title||""});
      return { ok: true };
    }
    case "createNotice": {
      await requireTeacher(req);
      const id = String(d.id || "").trim(), title = String(d.title || "").trim().slice(0,140);
      const body = String(d.body || "").trim().slice(0,5000), mediaPath = String(d.mediaPath || "").trim();
      const mediaType = ["image","video"].includes(d.mediaType) ? d.mediaType : "";
      if (!/^[A-Za-z0-9_-]{10,100}$/.test(id) || (!title && !body && !mediaPath)) fail("invalid-argument", "Notice में text, photo या video जोड़ें।");
      if (mediaPath && (!mediaPath.startsWith("notices/" + id + "/") || !mediaType)) fail("invalid-argument", "Notice media path मान्य नहीं है।");
      await db.doc("notices/" + id).set({ title, body, mediaPath, mediaType, createdBy: uid,
        createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now()+30*24*60*60*1000) });
      await recordAdminActivity(uid,"create","notice",id,{title});
      return { id, expiresAt: new Date(Date.now()+30*24*60*60*1000).toISOString() };
    }
    case "listNotices": {
      const snap = await db.collection("notices").orderBy("createdAt","desc").limit(100).get();
      const cutoff = Date.now()-30*24*60*60*1000, notices=[];
      for (const item of snap.docs) {
        const value=item.data(), created=value.createdAt?.toMillis?.()||0;
        if (!created || created<cutoff) continue;
        let mediaUrl="";
        if(value.mediaPath){try{mediaUrl=await signedStorageUrl(value.mediaPath,3600)}catch(e){console.error("Notice media signing failed:",e.message)}}
        const role=await roleOf(uid);
        notices.push({id:item.id,title:value.title||"",body:value.body||"",mediaType:value.mediaType||"",mediaUrl,
          createdAt:value.createdAt?.toDate?.().toISOString()||null,expiresAt:value.expiresAt?.toDate?.().toISOString()||null,
          canDelete:value.createdBy===uid||["admin","superadmin"].includes(role)});
      }
      return { notices };
    }
    case "deleteNotice": {
      await requireTeacher(req);
      const id=String(d.id||"").trim();
      if(!id) fail("invalid-argument","Notice ID missing.");
      const ref=db.doc("notices/"+id), snap=await ref.get();
      if(!snap.exists) return {ok:true,alreadyDeleted:true};
      const role=await roleOf(uid);
      if(snap.data().createdBy!==uid&&!["admin","superadmin"].includes(role)) fail("permission-denied","केवल Notice बनाने वाला Teacher या Admin इसे हटा सकता है।");
      const path=String(snap.data().mediaPath||"");
      if(path){if(!path.startsWith("notices/"+id+"/"))fail("invalid-argument","Notice media path मान्य नहीं है।");await deleteStorageObject(path)}
      await ref.delete();
      await recordAdminActivity(uid,"delete","notice",id,{title:snap.data().title||""});
      return {ok:true};
    }
    case "setContentPublished": {
      await requireAdmin(req);
      const id = String(d.id || "");
      if (!id) fail("invalid-argument", "Content ID missing.");
      const published = d.published === true;
      const ref = db.doc("content/" + id);
      const snap = await ref.get();
      if (!snap.exists) fail("not-found", "Content नहीं मिला।");
      await ref.update({ published, updatedAt: FieldValue.serverTimestamp(), updatedBy: uid });
      await recordAdminActivity(uid,published?"publish":"unpublish","content",id,{title:snap.data().title||""});
      return { ok: true, published };
    }
    case "listStudents": {
      await requireAdmin(req);
      const snap = await db.collection("roles").where("role", "==", "student").limit(500).get();
      return { students: snap.docs.map(x => ({ uid: x.id, email: x.data().email || "", displayName: x.data().displayName || "", className: x.data().className || "" })) };
    }
    case "assignTeacher": {
      await requireAdmin(req);
      const email = String(d.email || "").trim().toLowerCase();
      const subjects = Array.isArray(d.subjects) ? [...new Set(d.subjects.map(x => String(x).trim()).filter(Boolean))].slice(0,30) : [];
      const classes = Array.isArray(d.classes) ? [...new Set(d.classes.map(x => String(x).trim()).filter(Boolean))].slice(0,30) : [];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subjects.length || !classes.length) fail("invalid-argument", "Teacher का registered email, कम-से-कम एक subject और assigned class देना जरूरी है।");
      let target;
      try { target = await auth.getUserByEmail(email); } catch { fail("not-found", "पहले इस email से Teacher account बनवाएँ।"); }
      const targetRole = await roleOf(target.uid);
      if (["admin", "superadmin"].includes(targetRole)) fail("failed-precondition", "Admin या Super Admin को Teacher में नहीं बदला जा सकता।");
      await setRole(target.uid, "teacher", { assignedBy: uid });
      await db.doc("teacherAssignments/" + target.uid).set({ subjects, classes, updatedAt: FieldValue.serverTimestamp(), updatedBy: uid }, { merge: true });
      return { ok: true, uid: target.uid, subjects, classes };
    }
    case "createDoubt": {
      if (await roleOf(uid) !== "student") fail("permission-denied", "केवल Student Teacher को Doubt भेज सकता है।");
      const question = String(d.question || "").trim();
      const subject = String(d.subject || "").trim();
      const requestId = String(d.requestId || "");
      if (!/^[A-Za-z0-9_-]{12,100}$/.test(requestId)) fail("invalid-argument", "Doubt request ID मान्य नहीं है।");
      if (!question || question.length > 5000 || !subject) fail("invalid-argument", "Subject और doubt लिखें (अधिकतम 5000 अक्षर)।");
      const profileSnap = await db.doc("roles/" + uid).get();
      const studentName = profileSnap.exists ? (profileSnap.data().displayName || req.user.name || req.user.email || "Student") : (req.user.name || req.user.email || "Student");
      const ref = db.collection("doubts").doc(uid + "_" + requestId);
      await db.runTransaction(async tx => {
        const existing = await tx.get(ref);
        if (existing.exists) return;
        tx.create(ref, {
          uid, studentName, studentClass: profileSnap.exists ? (profileSnap.data().className || "") : "",
          subject, topic: String(d.topic || "").trim(), question,
          status: "open", createdAt: FieldValue.serverTimestamp()
        });
      });
      return { id: ref.id };
    }
    case "listDoubts": {
      const role = await roleOf(uid);
      let snap;
      if (role === "student") snap = await db.collection("doubts").where("uid", "==", uid).limit(100).get();
      else if (["teacher","admin","superadmin"].includes(role)) {
        let subjects = [], classes = [];
        if (role === "teacher") {
          const a = await db.doc("teacherAssignments/" + uid).get();
          subjects = a.exists ? (a.data().subjects || []) : [];
          classes = a.exists ? (a.data().classes || []) : [];
          if (!subjects.length || !classes.length) return { doubts: [] };
        }
        snap = await db.collection("doubts").limit(300).get();
        if (role === "teacher") snap = { docs: snap.docs.filter(x =>
          subjects.some(v => String(v).toLowerCase() === String(x.data().subject).toLowerCase()) &&
          classes.some(v => normalizeClassName(v) === normalizeClassName(x.data().studentClass))
        ) };
      } else fail("permission-denied", "Access denied.");
      return { doubts: snap.docs.map(x => ({ id:x.id, ...x.data(), createdAt:x.data().createdAt?.toDate().toISOString() || null })) };
    }
    case "replyDoubt": {
      const ref = db.doc("doubts/" + String(d.id || ""));
      const snap = await ref.get();
      if (!snap.exists) fail("not-found", "Doubt नहीं मिला।");
      await requireTeacher(req, snap.data().subject, snap.data().studentClass);
      const reply = String(d.reply || "").trim();
      if (!reply || reply.length > 5000) fail("invalid-argument", "Reply 1 से 5000 अक्षर का होना चाहिए।");
      await ref.update({ reply, repliedBy: uid, repliedAt: FieldValue.serverTimestamp(), status: "answered" });
      return { ok: true };
    }
    case "listTeacherStudents": {
      await requireTeacher(req);
      const currentRole = await roleOf(uid);
      const snap = await db.collection("roles").where("role","==","student").limit(500).get();
      if (["admin", "superadmin"].includes(currentRole)) {
        return { students: snap.docs.map(x=>({uid:x.id,email:x.data().email||"",displayName:x.data().displayName||"",className:x.data().className||""})), assignedClasses: [] };
      }
      const assignment = await db.doc("teacherAssignments/" + uid).get();
      const assignedClasses = assignment.exists ? (assignment.data().classes || []) : [];
      if (!assignedClasses.length) return { students: [], assignedClasses: [] };
      const allowed = new Set(assignedClasses.map(normalizeClassName));
      const students = snap.docs.filter(x => allowed.has(normalizeClassName(x.data().className)))
        .map(x=>({uid:x.id,email:x.data().email||"",displayName:x.data().displayName||"",className:x.data().className||""}));
      return { students, assignedClasses };
    }
    case "listSubjectiveSubmissions": {
      const role = await roleOf(uid);
      if (!["teacher","admin","superadmin"].includes(role)) fail("permission-denied", "केवल Teacher या Admin उपयोग कर सकता है।");
      let subjects = [], classes = [];
      if (role === "teacher") {
        const assigned = await db.doc("teacherAssignments/" + uid).get();
        subjects = assigned.exists ? (assigned.data().subjects || []) : [];
        classes = assigned.exists ? (assigned.data().classes || []) : [];
        if (!subjects.length || !classes.length) return { submissions: [], quizCursor: null, hasMoreQuizzes: false };
      }
      const pageSize = Math.min(25, Math.max(5, Number(d.limit) || 20));
      const quizDocs = [];
      let quizCursor = null, hasMoreQuizzes = false;
      if (d.quizId) {
        const q = await db.doc("quizzes/" + String(d.quizId)).get();
        if (q.exists) quizDocs.push(q);
      } else {
        let q = db.collection("quizzes").orderBy(FieldPath.documentId()).limit(pageSize + 1);
        if (d.cursor) {
          const cursorDoc = await db.doc("quizzes/" + String(d.cursor)).get();
          if (cursorDoc.exists) q = q.startAfter(cursorDoc);
        }
        const snap = await q.get();
        hasMoreQuizzes = snap.docs.length > pageSize;
        quizDocs.push(...snap.docs.slice(0, pageSize));
        if (quizDocs.length) quizCursor = quizDocs[quizDocs.length - 1].id;
      }
      const items = [];
      for (const quizDoc of quizDocs) {
        const quiz = quizDoc.data();
        if (role === "teacher" && (!subjects.some(v => String(v).toLowerCase() === String(quiz.subject || "").toLowerCase()) ||
          !classes.some(v => normalizeClassName(v) === normalizeClassName(quiz.className)))) continue;
        const pageAttempts = Math.min(50, Math.max(5, Number(d.attemptLimit) || 25));
        let attemptsQuery = quizDoc.ref.collection("attempts").where("status","==","submitted").orderBy(FieldPath.documentId()).limit(pageAttempts + 1);
        if (d.quizId && d.attemptCursor) {
          const cursorAttempt = await quizDoc.ref.collection("attempts").doc(String(d.attemptCursor)).get();
          if (cursorAttempt.exists) attemptsQuery = attemptsQuery.startAfter(cursorAttempt);
        }
        const attemptsSnap = await attemptsQuery.get();
        const hasMoreAttempts = attemptsSnap.docs.length > pageAttempts;
        const attemptDocs = attemptsSnap.docs.slice(0, pageAttempts);
        const [questions, answers] = await Promise.all([
          quizDoc.ref.collection("publicQuestions").orderBy("index").get(),
          quizDoc.ref.collection("privateAnswers").get()
        ]);
        const answerMap = new Map(answers.docs.map(x=>[x.id,x.data()]));
        for (const attemptDoc of attemptDocs) {
          const attempt = attemptDoc.data(), grades = attempt.grades || {};
          const reviewed = questions.docs.filter(x=>{
            const a=answerMap.get(x.id)||{};
            return (x.data().type==="subjective"||a.type==="subjective") && String((attempt.answers||{})[x.id]||"").trim();
          }).map(x=>{
            const grade=grades[x.id]||null, a=answerMap.get(x.id)||{};
            return {questionId:x.id,question:x.data().text,studentAnswer:String((attempt.answers||{})[x.id]||""),maxMarks:Number(x.data().marks||1),modelAnswer:a.modelAnswer||"",graded:Boolean(grade),awardedMarks:grade?Number(grade.marks||0):null,feedback:grade?.feedback||""};
          });
          if (reviewed.length) {
            let studentName="Student";
            try { const u=await auth.getUser(attempt.uid); studentName=u.displayName||u.email||studentName; } catch {}
            items.push({quizId:quizDoc.id,quizTitle:quiz.title,subject:quiz.subject,topic:quiz.topic||"",uid:attempt.uid,studentName,questions:reviewed,hasMoreAttempts,attemptCursor:attemptDocs.length?attemptDocs[attemptDocs.length-1].id:null});
          }
        }
        if (d.quizId) return { submissions: items, hasMoreAttempts, attemptCursor: attemptDocs.length ? attemptDocs[attemptDocs.length-1].id : null, quizCursor: null, hasMoreQuizzes: false };
      }
      return { submissions: items, quizCursor, hasMoreQuizzes };
    }
    case "gradeSubjective": {
      const quizId = String(d.quizId || ""), attemptUid = String(d.uid || ""), questionId = String(d.questionId || "");
      const marks = Number(d.marks);
      const quizRef = db.doc("quizzes/" + quizId), quizSnap = await quizRef.get();
      if (!quizSnap.exists) fail("not-found", "Quiz नहीं मिला।");
      await requireTeacher(req, quizSnap.data().subject, quizSnap.data().className);
      const maxSnap = await quizRef.collection("privateAnswers").doc(questionId).get();
      if (!maxSnap.exists || maxSnap.data().type !== "subjective") fail("invalid-argument", "Subjective question नहीं मिला।");
      if (!Number.isFinite(marks) || marks < 0 || marks > Number(maxSnap.data().marks || 1)) fail("invalid-argument", "दिए गए अंक प्रश्न के अधिकतम अंकों के भीतर रखें।");
      const attemptRef = quizRef.collection("attempts").doc(attemptUid);
      const attemptSnap = await attemptRef.get();
      if (!attemptSnap.exists || attemptSnap.data().status !== "submitted") fail("not-found", "Submitted attempt नहीं मिला।");
      const attemptData = attemptSnap.data();
      if (!String((attemptData.answers || {})[questionId] || "").trim()) fail("failed-precondition", "इस प्रश्न का कोई उत्तर जमा नहीं हुआ है।");
      const grades = attemptData.grades || {};
      const previousGrade = grades[questionId] || null;
      const feedback = String(d.feedback || "").trim().slice(0, 2000);
      const history = Array.isArray(attemptData.gradeHistory) ? attemptData.gradeHistory : [];
      if (previousGrade) history.push({ questionId, previousMarks: Number(previousGrade.marks || 0), newMarks: marks, changedBy: uid, changedAt: new Date().toISOString() });
      grades[questionId] = { marks, feedback, gradedBy: uid, gradedAt: new Date().toISOString() };
      const allAnswers = await quizRef.collection("privateAnswers").get();
      let pendingReview = 0;
      allAnswers.forEach(x => {
        if (x.data().type === "subjective" && String((attemptData.answers || {})[x.id] || "").trim() && !grades[x.id]) pendingReview++;
      });
      let subjectiveScore = 0;
      Object.values(grades).forEach(x => { subjectiveScore += Number(x.marks || 0); });
      const finalScore = Number(attemptData.objectiveScore || 0) + subjectiveScore;
      await attemptRef.update({ grades, gradeHistory: history.slice(-100), pendingReview, subjectiveScore, finalScore });
      await quizRef.collection("leaderboard").doc(attemptUid).update({ score: finalScore, subjectiveScore, pendingReview });
      return { ok: true, updated: Boolean(previousGrade), pendingReview, score: finalScore, subjectiveScore };
    }

    case "listAiTutorChats": {
      const snap = await db.collection("users").doc(uid).collection("aiTutorChats").orderBy("updatedAt", "desc").limit(60).get();
      return { chats: snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) };
    }
    case "saveAiTutorChat": {
      const id=String(d.id||"").trim().slice(0,100);
      if(!id||!Array.isArray(d.messages))fail("invalid-argument","Chat ID और messages जरूरी हैं।");
      const messages=d.messages.slice(-100).map(m=>({role:m.role==="model"?"model":"user",text:String(m.text||"").slice(0,12000)})).filter(m=>m.text);
      const history=Array.isArray(d.history)?d.history.slice(-8).map(m=>({role:m.role==="model"?"model":"user",text:String(m.text||"").slice(0,1500)})).filter(m=>m.text):[];
      await db.collection("users").doc(uid).collection("aiTutorChats").doc(id).set({title:String(d.title||"नई बातचीत").slice(0,100),messages,history,updatedAt:FieldValue.serverTimestamp()},{merge:true});
      return {ok:true};
    }
    case "deleteAiTutorChat": {
      const id=String(d.id||"").trim().slice(0,100);if(!id)fail("invalid-argument","Chat ID जरूरी है।");
      await db.collection("users").doc(uid).collection("aiTutorChats").doc(id).delete();return {ok:true};
    }
    case "saveAiTutorFeedback": {
      const role=await roleOf(uid);
      if(!["student","admin","superadmin"].includes(role))fail("permission-denied","यह सुविधा उपलब्ध नहीं है।");
      const rating=["helpful","incorrect","unclear"].includes(d.rating)?d.rating:"incorrect";
      const text=String(d.text||"").trim().slice(0,1200);
      const question=String(d.question||"").trim().slice(0,1200);
      if(!question&&!text)fail("invalid-argument","Feedback खाली है।");
      await db.collection("aiTutorFeedback").add({uid,role,rating,text,question,chatId:String(d.chatId||"").slice(0,100),createdAt:FieldValue.serverTimestamp()});
      return {ok:true};
    }
    case "generatePracticeFromAnswer": {
      const role=await roleOf(uid);
      if(!["student","admin","superadmin"].includes(role))fail("permission-denied","यह सुविधा उपलब्ध नहीं है।");
      const apiKey=String(process.env.GEMINI_API_KEY||"").trim();
      if(!apiKey)fail("failed-precondition","Gemini API Key उपलब्ध नहीं है।");
      const answer=String(d.answer||"").trim().slice(0,7000);
      const classSnap=await db.doc("roles/"+uid).get(),profile=classSnap.exists?classSnap.data():{};
      const className=role==="student"?String(profile.className||""):String(d.className||"");
      if(!answer)fail("invalid-argument","पहले AI का उत्तर चुनें।");
      const prompt=["Create 5 multiple-choice practice questions strictly based on the following study answer.","Class: "+className,"Use simple Hindi. Return ONLY a JSON array of objects with keys text, options (4 strings), answer (zero-based index), explanation, marks (1). Do not include markdown fences.","Answer source:\n"+answer].join("\n");
      const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key="+encodeURIComponent(apiKey);
      const response=await geminiHttpsRequest(endpoint,JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:2400,temperature:0.25,responseMimeType:"application/json"}}),60000);
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"अभ्यास Quiz नहीं बन सका।");
      let raw=String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim().replace(/^\`\`\`(?:json)?/i,"").replace(/\`\`\`$/,"");
      let questions=[];try{questions=JSON.parse(raw)}catch{}
      if(!Array.isArray(questions)||questions.length!==5)fail("unavailable","AI से सही Quiz format नहीं मिला। फिर कोशिश करें।");
      questions=questions.map(q=>({text:String(q.text||"").slice(0,800),options:Array.isArray(q.options)?q.options.slice(0,4).map(x=>String(x).slice(0,300)):[],answer:Number(q.answer),explanation:String(q.explanation||"").slice(0,900),marks:1}));
      if(questions.some(q=>!q.text||q.options.length!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3))fail("unavailable","Quiz के कुछ प्रश्न अधूरे हैं।");
      return {questions,className};
    }
    case "getStudentProgress": {
      if(await roleOf(uid)!=="student")fail("permission-denied","यह पेज केवल Student के लिए है।");
      const profile=await db.doc("roles/"+uid).get(),className=profile.exists?profile.data().className:"";
      const quizzes=await db.collection("quizzes").where("status","==","published").get();
      let attempts=0,completed=0,score=0,total=0,topicStats={};
      for(const quiz of quizzes.docs){
        const q=quiz.data(),qc=String(q.className||"");
        if(qc&&!["all","general","सभी"].includes(qc.toLowerCase())&&normalizeClassName(qc)!==normalizeClassName(className))continue;
        const attempt=await quiz.ref.collection("attempts").doc(uid).get();
        if(!attempt.exists)continue;
        attempts++;
        if(attempt.data().status!=="submitted")continue;
        completed++;
        const board=await quiz.ref.collection("leaderboard").doc(uid).get();
        if(board.exists){const b=board.data();score+=Number(b.score||0);total+=Number(b.total||0);}
        const [questions,answers]=await Promise.all([quiz.ref.collection("publicQuestions").orderBy("index").get(),quiz.ref.collection("privateAnswers").get()]);
        const answerMap=new Map(answers.docs.map(x=>[x.id,x.data()])),chosen=attempt.data().answers||{},grades=attempt.data().grades||{};
        questions.docs.forEach(x=>{const question=x.data(),answer=answerMap.get(x.id)||{},topic=String(question.topic||q.subject||"सामान्य");topicStats[topic]??={topic,correct:0,total:0};const bucket=topicStats[topic];if(question.type==="subjective"||answer.type==="subjective"){const grade=grades[x.id];if(grade){bucket.total+=1;if(Number(grade.marks||0)>=Number(answer.marks||question.marks||1)*0.7)bucket.correct+=1;}}else{bucket.total+=1;if(Number.isInteger(chosen[x.id])&&chosen[x.id]===answer.answer)bucket.correct+=1;}});
      }
      const topics=Object.values(topicStats).map(x=>({...x,accuracy:x.total?Math.round(x.correct/x.total*100):0})).sort((a,b)=>a.accuracy-b.accuracy);
      return {attempts,completed,score,total,accuracy:total?Math.round(score/total*100):0,weakTopics:topics.slice(0,5)};
    }
    case "getTeacherAnalytics": {
      await requireTeacher(req);
      const role=await roleOf(uid),assignment=role==="teacher"?await db.doc("teacherAssignments/"+uid).get():null;
      const classes=role==="teacher"?(assignment?.exists?assignment.data().classes||[]:[]):[];
      const allowed=classes.length?new Set(classes.map(normalizeClassName)):null;
      const studentsSnap=await db.collection("roles").where("role","==","student").limit(500).get();
      const students=studentsSnap.docs.filter(x=>!allowed||allowed.has(normalizeClassName(x.data().className)));
      const quizSnap=await db.collection("quizzes").orderBy("createdAt","desc").limit(30).get();
      let submissions=0,score=0,total=0,bySubject={};
      for(const q of quizSnap.docs){
        const data=q.data();if(role==="teacher"&&(!classes.some(x=>normalizeClassName(x)===normalizeClassName(data.className))||!(assignment.data().subjects||[]).some(x=>String(x).toLowerCase()===String(data.subject||"").toLowerCase())))continue;
        const rows=await q.ref.collection("leaderboard").limit(500).get();
        rows.forEach(r=>{if(!students.some(st=>st.id===r.id))return;const v=r.data();submissions++;score+=Number(v.score||0);total+=Number(v.total||0);const k=String(data.subject||"अन्य");bySubject[k]??={subject:k,attempts:0,score:0,total:0};bySubject[k].attempts++;bySubject[k].score+=Number(v.score||0);bySubject[k].total+=Number(v.total||0);});
      }
      return {studentCount:students.length,submissions,average:total?Math.round(score/total*100):0,subjects:Object.values(bySubject).map(x=>({...x,accuracy:x.total?Math.round(x.score/x.total*100):0})).sort((a,b)=>a.accuracy-b.accuracy)};
    }
    case "listAdminActivity": {
      await requireAdmin(req);
      const snap=await db.collection("adminActivity").orderBy("createdAt","desc").limit(100).get();
      return {items:snap.docs.map(x=>({id:x.id,...x.data(),createdAt:x.data().createdAt?.toDate?.().toISOString?.()||null}))};
    }
    case "saveAiNoteImages": {
      await requireAdmin(req);
      const id=String(d.id||"").trim(),paths=Array.isArray(d.paths)?d.paths.filter(x=>typeof x==="string"&&x.startsWith(id+"/")).slice(0,8):[];
      if(!id)fail("invalid-argument","Notes ID जरूरी है。");
      const ref=db.doc("aiNotes/"+id),snap=await ref.get();if(!snap.exists)fail("not-found","Notes नहीं मिले।");
      await ref.update({imagePaths:paths,updatedAt:FieldValue.serverTimestamp()});
      return {ok:true};
    }
    case "generatePersonalStudyPlan": {
      const currentRole=await roleOf(uid);
      if(!["student","admin","superadmin"].includes(currentRole))fail("permission-denied","यह सुविधा केवल Student और Admin के लिए उपलब्ध है।");
      const apiKey=String(process.env.GEMINI_API_KEY||"").trim();
      if(!apiKey)fail("failed-precondition","Gemini API Key Render में उपलब्ध नहीं है।");
      const profileSnap=await db.doc("roles/"+uid).get(),profile=profileSnap.exists?profileSnap.data():{};
      const className=currentRole==="student"?String(profile.className||"").trim():String(d.className||"").trim();
      if(!className)fail("failed-precondition","पहले Student Profile में अपनी कक्षा भरें।");
      const weak=String(d.weak||"").trim().slice(0,1600),goal=String(d.goal||"").trim().slice(0,180);
      if(!weak)fail("invalid-argument","कमजोर विषय और Chapters लिखें।");
      const hours=Math.min(4,Math.max(1,Number(d.hours)||2));
      const target=String(d.date||"निर्धारित नहीं").slice(0,30);
      const prompt=["You are StudyMeld, a supportive school study planner for an Indian student.","Create a realistic 7-day personal study plan in simple Hindi.","Class: "+className,"Daily available study time: "+hours+" hours. Keep the plan within this time and include short breaks.","Target date: "+target,"Weak subjects and chapters: "+weak,"Goal: "+goal,"Include a day-wise timetable, focused practice, revision, rest and a weekly self-check. Avoid unhealthy schedules, pressure, guarantees of marks, or invented syllabus claims."].join("\n");
      const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key="+encodeURIComponent(apiKey);
      const response=await geminiHttpsRequest(endpoint,JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:2400,temperature:0.35}}),60000);
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Study Plan अभी नहीं बन सका।");
      const answer=String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim();
      if(!answer)fail("unavailable","AI से Study Plan खाली मिला।");
      return {answer,className};
    }
    case "generatePrivateCustomTest": {
      const currentRole=await roleOf(uid);
      if(!["student","admin","superadmin"].includes(currentRole))fail("permission-denied","यह सुविधा केवल Student और Admin के लिए उपलब्ध है।");
      const apiKey=String(process.env.GEMINI_API_KEY||"").trim();
      if(!apiKey)fail("failed-precondition","Gemini API Key Render में उपलब्ध नहीं है।");
      const profileSnap=await db.doc("roles/"+uid).get(),profile=profileSnap.exists?profileSnap.data():{};
      const className=currentRole==="student"?String(profile.className||"").trim():String(d.className||"").trim();
      if(!className)fail("failed-precondition","पहले Student Profile में अपनी कक्षा भरें।");
      const subject=String(d.subject||"").trim().slice(0,80),topic=String(d.topic||"").trim().slice(0,160);
      const difficulty=["Easy","Medium","Hard"].includes(d.difficulty)?d.difficulty:"Medium";
      const count=Math.min(50,Math.max(5,Number(d.count)||10));
      if(!subject||!topic)fail("invalid-argument","Subject और Chapter भरें।");
      const prompt=["भारतीय स्कूल के विद्यार्थी के लिए ठीक "+count+" मौलिक बहुविकल्पीय प्रश्न बनाओ।","कक्षा: "+className,"विषय: "+subject,"अध्याय/टॉपिक: "+topic,"कठिनाई: "+difficulty,"अत्यंत जरूरी: सभी प्रश्न, चारों विकल्प और व्याख्या सरल, स्वाभाविक हिंदी में ही लिखो। अंग्रेज़ी में प्रश्न या विकल्प मत लिखो। गणितीय संकेत, वैज्ञानिक इकाइयाँ और मानक सूत्र जैसे हैं वैसे रख सकते हो।","कक्षा और अध्याय के अनुरूप सही तथ्य और गणना इस्तेमाल करो। हर प्रश्न के ठीक चार अलग-अलग विकल्प हों। हर प्रश्न की छोटी, स्पष्ट हिंदी व्याख्या दो। प्रश्न दोहराना नहीं।","केवल वैध JSON लौटाओ, Markdown नहीं। संरचना: {\"questions\":[{\"question\":\"...\",\"options\":[\"विकल्प 1\",\"विकल्प 2\",\"विकल्प 3\",\"विकल्प 4\"],\"answer\":0,\"explanation\":\"...\"}]}","answer शून्य से शुरू होने वाला 0 से 3 तक पूर्णांक हो। कोई रैंक, लीडरबोर्ड या विद्यार्थी की पहचान शामिल न करो।"].join("\n");
      const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key="+encodeURIComponent(apiKey);
      const response=await geminiHttpsRequest(endpoint,JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:8192,temperature:0.25,responseMimeType:"application/json"}}),120000);
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Private Test अभी नहीं बन सका।");
      const raw=String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim().replace(/^\x60{3}(?:json)?/i,"").replace(/\x60{3}$/,"").trim();
      let parsed;try{parsed=JSON.parse(raw)}catch{fail("unavailable","AI से सही Test format नहीं मिला। फिर कोशिश करें।");}
      const questions=Array.isArray(parsed.questions)?parsed.questions:[];
      if(questions.length!==count)fail("unavailable","AI ने पूरे प्रश्न नहीं दिए। फिर कोशिश करें।");
      const clean=questions.map(q=>({question:String(q.question||"").slice(0,1200),options:Array.isArray(q.options)?q.options.slice(0,4).map(x=>String(x).slice(0,400)):[],answer:Number(q.answer),explanation:String(q.explanation||"").slice(0,1000)}));
      if(clean.some(q=>!q.question||q.options.length!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3))fail("unavailable","AI ने कुछ अधूरे प्रश्न दिए। फिर कोशिश करें।");
      return {questions:clean,className,subject,topic,difficulty};
    }


    case "why-breakdown": {
      const step=String(d.step||"").trim().slice(0,900),topic=String(d.topic||"").trim().slice(0,140),className=String(d.className||"").trim().slice(0,30),subject=String(d.subject||"").trim().slice(0,80);
      if(!step)fail("invalid-argument","जिस step में दिक्कत है उसे लिखें।");
      const prompt=["Explain ONLY this confusing step for an Indian school student. Break it into 3-5 tiny steps, use one everyday Indian example and a simple text diagram. Keep it concise and use Hindi unless the step is clearly English grammar.","Class: "+className,"Subject: "+subject,"Topic: "+topic,"Confusing step: "+step,"Return JSON {\"why\":\"...\",\"substeps\":[\"...\"],\"analogy\":\"...\",\"diagram\":\"A → B → C\",\"checkQuestion\":\"...\",\"checkAnswer\":\"...\"}."].join("\n");
      const response=await learningModelRequest(prompt,{maxOutputTokens:1800,temperature:0.25,json:true});
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{};if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable","Why mode अभी जवाब नहीं दे पाया।");
      let out;try{out=JSON.parse(String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim().replace(/^\x60{3}(?:json)?/i,"").replace(/\x60{3}$/,"").trim())}catch{fail("unavailable","Why explanation format गलत है।");}
      await db.collection("studentLearning").doc(uid).collection("whySessions").add({topic,subject,step,explanation:out,createdAt:FieldValue.serverTimestamp()});
      return out;
    }
    case "save-study-settings": {
      const date=String(d.examDate||"").trim(),goal=Number(d.dailyGoalMinutes);
      if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))fail("invalid-argument","Exam date सही चुनें।");
      if(!Number.isInteger(goal)||goal<10||goal>600)fail("invalid-argument","Daily goal 10 से 600 मिनट के बीच रखें।");
      const settings={examDate:date||null,dailyGoalMinutes:goal,updatedAt:FieldValue.serverTimestamp()};
      await db.collection("studentLearning").doc(uid).set({settings},{merge:true});
      return {examDate:date,dailyGoalMinutes:goal};
    }
    case "get-study-vault": {
      const root=db.collection("studentLearning").doc(uid),snap=await root.get(),data=snap.exists?snap.data():{};
      const [mistakes,bookmarks]=await Promise.all([
        root.collection("mistakes").orderBy("createdAt","desc").limit(60).get(),
        root.collection("bookmarks").orderBy("createdAt","desc").limit(60).get()
      ]);
      const plain=x=>{const v=x.data();return {id:x.id,...v,createdAt:v.createdAt?.toDate?.().toISOString?.()||null};};
      return {settings:data.settings||{},mistakes:mistakes.docs.map(plain),bookmarks:bookmarks.docs.map(plain)};
    }
    case "save-bookmark": {
      const title=String(d.title||"").trim().slice(0,140),content=String(d.content||"").trim().slice(0,3000);
      if(!title||!content)fail("invalid-argument","Title और content दोनों जरूरी हैं।");
      const item={title,content,kind:["formula","concept","date","diagram","doubt"].includes(d.kind)?d.kind:"concept",subject:String(d.subject||"").slice(0,80),className:String(d.className||"").slice(0,30),createdAt:FieldValue.serverTimestamp()};
      const ref=await db.collection("studentLearning").doc(uid).collection("bookmarks").add(item);return {id:ref.id,...item};
    }
    case "save-mistake": {
      const question=String(d.question||"").trim().slice(0,1200),answer=String(d.correctAnswer||"").trim().slice(0,1200),attempt=String(d.studentAnswer||"").trim().slice(0,1200);
      if(!question||!answer)fail("invalid-argument","Question और सही जवाब जरूरी हैं।");
      const item={question,correctAnswer:answer,studentAnswer:attempt,topic:String(d.topic||"").slice(0,140),subject:String(d.subject||"").slice(0,80),source:["quiz","jack","practice","tutor"].includes(d.source)?d.source:"practice",reviewed:false,createdAt:FieldValue.serverTimestamp()};
      const ref=await db.collection("studentLearning").doc(uid).collection("mistakes").add(item);return {id:ref.id};
    }

    case "diagnostic-test": {
      const profileSnap=await db.doc("roles/"+uid).get(),profile=profileSnap.exists?profileSnap.data():{};
      const className=String(d.className||profile.className||"").trim().slice(0,30),board=String(d.board||profile.board||"Other State Board").trim().slice(0,80),subject=String(d.subject||"").trim().slice(0,80),topic=String(d.topic||"").trim().slice(0,140);
      if(!className||!subject||!topic)fail("invalid-argument","Class, subject और topic चुनें।");
      if(!process.env.CUSTOM_MODEL_URL&&!process.env.GEMINI_API_KEY)fail("failed-precondition","Gemini या Custom Model configure नहीं है।");
      const prior=await db.collection("studentLearning").doc(uid).collection("topics").where("topic","==",topic).limit(1).get();
      const history=prior.empty?"No previous topic record.":JSON.stringify(prior.docs[0].data()).slice(0,1200);
      const prompt=["Create exactly 4 short diagnostic questions for an Indian school learner.","Class: "+className,"Board: "+board,"Subject: "+subject,"Topic: "+topic,"Previous learning context: "+history,"Questions should progress from basic to challenging, mix conceptual and simple application questions, and be answerable without long writing.","Return ONLY JSON: {\"questions\":[{\"question\":\"...\",\"options\":[\"...\",\"...\",\"...\",\"...\"],\"answer\":0,\"explanation\":\"...\"}]} Each answer is an index 0-3."].join("\n");
      const response=await learningModelRequest(prompt,{maxOutputTokens:2400,temperature:0.25,json:true});
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{};if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Diagnostic test generate नहीं हुआ।");
      const raw=String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim().replace(/^\x60{3}(?:json)?/i,"").replace(/\x60{3}$/,"").trim();
      let parsed;try{parsed=JSON.parse(raw)}catch{fail("unavailable","AI से सही diagnostic format नहीं मिला।");}
      const questions=(parsed.questions||[]).slice(0,5).map(q=>({question:String(q.question||"").slice(0,700),options:Array.isArray(q.options)?q.options.slice(0,4).map(x=>String(x).slice(0,220)):[],answer:Number(q.answer),explanation:String(q.explanation||"").slice(0,500)}));
      if(questions.length<3||questions.some(q=>!q.question||q.options.length!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3))fail("unavailable","Diagnostic questions अधूरे हैं। फिर कोशिश करें।");
      const ref=await db.collection("studentLearning").doc(uid).collection("diagnostics").add({className,board,subject,topic,questions,createdAt:FieldValue.serverTimestamp(),status:"pending"});
      return {diagnosticId:ref.id,className,subject,topic,questions:questions.map(({answer,explanation,...q})=>q)};
    }
    case "adaptive-tutor": {
      const diagnosticId=String(d.diagnosticId||"").trim(),answers=Array.isArray(d.answers)?d.answers.slice(0,5).map(Number):[];
      if(!diagnosticId||!answers.length)fail("invalid-argument","Diagnostic answers जरूरी हैं।");
      const ref=db.collection("studentLearning").doc(uid).collection("diagnostics").doc(diagnosticId),snap=await ref.get();
      if(!snap.exists)fail("not-found","Diagnostic session नहीं मिला।");
      const record=snap.data(),questions=record.questions||[],count=Math.min(questions.length,answers.length);
      let correct=0;for(let i=0;i<count;i++)if(answers[i]===questions[i].answer)correct++;
      const score=count?correct/count:0,level=score<0.4?"Beginner":score<0.8?"Intermediate":"Advanced";
      if(!process.env.CUSTOM_MODEL_URL&&!process.env.GEMINI_API_KEY)fail("failed-precondition","Gemini या Custom Model configure नहीं है।");
      const prompt=["You are StudyMeld's adaptive one-to-one school tutor. Teach ONLY one micro-concept now; do not dump a full chapter.","Class: "+record.className,"Board: "+(record.board||"Other State Board"),"Subject: "+record.subject,"Topic: "+record.topic,"Diagnostic level: "+level,"Student score: "+correct+"/"+count,"Use simple Hindi with familiar Indian classroom examples. Keep the lesson concise and step-by-step. Include one simple text flow diagram using arrows, then one 3-option mini-test.","Return ONLY JSON: {\"level\":\"Beginner|Intermediate|Advanced\",\"conceptTitle\":\"...\",\"lesson\":\"...\",\"diagram\":\"A → B → C\",\"miniTest\":{\"question\":\"...\",\"options\":[\"...\",\"...\",\"...\"],\"answer\":0,\"explanation\":\"...\"}}"].join("\n");
      const response=await learningModelRequest(prompt,{maxOutputTokens:2200,temperature:0.3,json:true});
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{};if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Adaptive lesson नहीं बन सका।");
      let lesson;try{lesson=JSON.parse(String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim().replace(/^\x60{3}(?:json)?/i,"").replace(/\x60{3}$/,"").trim())}catch{fail("unavailable","AI lesson format गलत है।");}
      await ref.set({answers,correct,count,level,status:"lesson_ready",updatedAt:FieldValue.serverTimestamp()},{merge:true});
      await db.collection("studentLearning").doc(uid).collection("topics").add({className:record.className,subject:record.subject,topic:record.topic,level,diagnosticScore:Math.round(score*100),weakAreas:level==="Beginner"?[record.topic]:[],updatedAt:FieldValue.serverTimestamp()});
      return {diagnosticId,correct,count,score:Math.round(score*100),level,lesson};
    }
    case "jack-spoken": {
      const role=await roleOf(uid);if(!["student","admin","superadmin"].includes(role))fail("permission-denied","Jack केवल Student और Admin के लिए उपलब्ध है।");
      const mode=["grammar","interview","conversation","challenge"].includes(d.mode)?d.mode:"conversation",answer=String(d.answer||"").trim().slice(0,1800),scenario=String(d.scenario||"School introduction").slice(0,100);
      if(!answer)fail("invalid-argument","अपना जवाब लिखें या बोलें।");
      if(!process.env.CUSTOM_MODEL_URL&&!process.env.GEMINI_API_KEY)fail("failed-precondition","Gemini या Custom Model configure नहीं है।");
      const prompt=["You are Jack, a kind and encouraging spoken-English coach for Indian school students. Keep feedback age-appropriate, respectful and practical.","Mode: "+mode,"Scenario: "+scenario,"Student text: "+answer,"For grammar mode, give a natural corrected English sentence and explain the main correction simply in Hindi.","For interview and daily challenge modes, respond like a supportive speaking coach, give 2-3 actionable tips in simple language, identify filler words such as umm, uh, like, actually and matlab, and estimate scores from 1 to 10 for fluency, grammar, vocabulary and confidence based only on the written transcript. Do not claim to measure voice tone or actual confidence.","Return ONLY JSON: {\"reply\":\"...\",\"scores\":{\"fluency\":0,\"grammar\":0,\"vocabulary\":0,\"confidence\":0}}"].join("\n");
      const response=await learningModelRequest(prompt,{maxOutputTokens:1200,temperature:0.35,json:true});
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{};if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Jack अभी जवाब नहीं दे पाया।");
      let out;try{out=JSON.parse(String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim().replace(/^\x60{3}(?:json)?/i,"").replace(/\x60{3}$/,"").trim())}catch{fail("unavailable","Jack का feedback format गलत है।");}
      const scores={};for(const k of ["fluency","grammar","vocabulary","confidence"])scores[k]=Math.max(0,Math.min(10,Number(out.scores?.[k])||0));
      await db.collection("studentLearning").doc(uid).collection("jackSessions").add({mode,scenario,transcript:answer,feedback:String(out.reply||"").slice(0,2500),scores,createdAt:FieldValue.serverTimestamp()});
      if(mode==="challenge"){const fillers=(answer.toLowerCase().match(/\b(umm+|uh+|um+|like|actually|basically|matlab)\b/g)||[]);await db.collection("studentLearning").doc(uid).collection("speakingChallenges").add({scenario,transcript:answer,fillerWords:fillers,feedback:String(out.reply||"").slice(0,2500),scores,createdAt:FieldValue.serverTimestamp()});}
      return {reply:String(out.reply||"Keep practising. Small steps make progress."),scores};
    }
    case "evaluate-speech": {
      const expected=String(d.expected||"").slice(0,300),transcript=String(d.transcript||"").slice(0,500);
      if(!expected||!transcript)fail("invalid-argument","Expected sentence और transcript जरूरी हैं।");
      const clean=s=>s.toLowerCase().replace(/[^a-z0-9' ]/g,"").split(/\s+/).filter(Boolean);
      const a=clean(expected),b=clean(transcript);let pos=0;const words=a.map(word=>{const at=b.indexOf(word,pos);if(at<0)return {word,matched:false};pos=at+1;return {word,matched:true};});
      const matched=words.filter(x=>x.matched).length,score=Math.round(matched/Math.max(1,words.length)*100);
      await db.collection("studentLearning").doc(uid).collection("jackSessions").add({mode:"repeat",expected,transcript,matchScore:score,createdAt:FieldValue.serverTimestamp()});
      return {words,score,notice:"This is transcript word matching, not acoustic pronunciation assessment."};
    }
    case "generate-notes": {
      const role=await roleOf(uid);if(!["student","admin","superadmin"].includes(role))fail("permission-denied","Notes generation is for students and admins.");
      const className=String(d.className||"").trim().slice(0,30),subject=String(d.subject||"").trim().slice(0,80),topic=String(d.topic||"").trim().slice(0,140);
      if(!className||!subject||!topic)fail("invalid-argument","Class, subject और chapter भरें।");
      const apiKey=String(process.env.GEMINI_API_KEY||"").trim();if(!apiKey)fail("failed-precondition","Gemini API Key Render में configure नहीं है।");
      const prompt=["Create concise, accurate revision notes for an Indian school student.","Class: "+className,"Subject: "+subject,"Topic: "+topic,"Use simple Hindi, headings, definitions, short examples, key points, formulas if relevant, and 5 revision questions with answers.","Include one simple text-only concept map using arrows. Do not invent board-specific page numbers or citations. Keep the level suitable for the class."].join("\n");
      const response=await learningModelRequest(prompt,{maxOutputTokens:5000,temperature:0.3,timeoutMs:100000});
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{};if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Notes generate नहीं हुए।");
      const notes=String(payload.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"").trim();if(!notes)fail("unavailable","AI Notes खाली मिले।");
      const ref=await db.collection("studentLearning").doc(uid).collection("notes").add({className,subject,topic,notes,createdAt:FieldValue.serverTimestamp()});
      return {id:ref.id,className,subject,topic,notes};
    }
    case "aiTutorChat": {
      const currentRole = await roleOf(uid);
      if (!["student","admin","superadmin"].includes(currentRole)) fail("permission-denied","AI Study Chat केवल Student और Admin के लिए उपलब्ध है।");
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      const customModelUrl = String(process.env.CUSTOM_MODEL_URL || "").trim();
      if (!apiKey && !customModelUrl) fail("failed-precondition","AI service configured नहीं है। Render में GEMINI_API_KEY या CUSTOM_MODEL_URL configure करें।");
      const profileSnap = await db.doc("roles/" + uid).get();
      const profile = profileSnap.exists ? profileSnap.data() : {};
      const student = currentRole === "student";
      const anonymousStudent=student&&req.user?.firebase?.sign_in_provider==="anonymous";
      const learningPaths = Array.isArray(profile.learningPaths) ? profile.learningPaths : [];
      const schoolLearner = student && learningPaths.includes("school");
      const className = student ? (schoolLearner ? String(profile.className || "").trim() : "Skill learning") : String(d.className || "General learning").trim();
      const subject = String(d.subject || "सामान्य पढ़ाई").trim().slice(0,80);
      const topic = String(d.topic || ("कक्षा " + className + " का पाठ्यक्रम")).trim().slice(0,160);
      const question = String(d.question || "").trim().slice(0,3000);
      const image=d.image&&typeof d.image==="object"?d.image:null;
      if(image&&(!["image/jpeg","image/png","image/webp"].includes(String(image.mimeType))||!/^([A-Za-z0-9+/]+={0,2})$/.test(String(image.data||""))||Buffer.byteLength(String(image.data||""),"base64")>3*1024*1024))fail("invalid-argument","Image JPG, PNG या WebP हो और 3 MB से छोटी हो।");
      const history = Array.isArray(d.history) ? d.history.slice(-8).map(x => ({
        role: x.role === "model" ? "model" : "user",
        parts: [{ text: String(x.text || "").slice(0,1500) }]
      })).filter(x => x.parts[0].text) : [];
      if (schoolLearner && !className) fail("failed-precondition","AI Tutor इस्तेमाल करने से पहले अपनी School Class चुनें।");
      if (!question) fail("invalid-argument","अपना पढ़ाई से जुड़ा सवाल लिखें।");
      const prompt = [
        "You are StudyMeld Study Tutor for a school student in India.",
        "Answer school-learning and academic questions suitable for the declared class across school subjects. The student does not need to choose a subject or chapter.",
        "If the request is unrelated to studies, politely say you can only help with school learning and invite a study question.",
        "Use very simple everyday Hindi suitable for the declared class. Prefer familiar school textbook terms used in Bihar/NCERT books. Avoid difficult, artificial or machine-translated Hindi. Explain every new term in one short sentence.",
        "Keep the answer clear and not unnecessarily long. Use short headings, numbered steps and one simple example. For maths, show the standard school-book formula first, then substitute values step by step. End with one short practice question.",
        "Do not invent textbook page numbers, board syllabus claims, citations or facts. If unsure, clearly say so.",
        "For mathematics, preserve exact mathematical notation. Write inline formulas as \\( ... \\) and display formulas as \\[ ... \\]. Use standard LaTeX commands such as \\frac{a}{b}, \\sqrt{x}, x^2, \\times, \div, \\le and \\ge; never replace formulas with vague words or malformed symbols.",
        "Do not ask for personal information. Avoid adult, dangerous or harmful content.",
        "Learner level: " + className,
        "Selected learning paths: " + (learningPaths.length ? learningPaths.join(", ") : "general learning"),
        "For skill-based learning, explain from beginner level unless the learner specifies otherwise.",
        "Latest student question: " + question
      ].join("\n");
      let response;
      if (customModelUrl && !apiKey) {
        response = await learningModelRequest(prompt, { maxOutputTokens: 1400, temperature: 0.35, timeoutMs: 90000 });
      } else {
        const model = String(process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
        const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(apiKey);
        const userParts=[{text:prompt}];if(image)userParts.push({inlineData:{mimeType:image.mimeType,data:image.data}});
        const contents = [...history, { role:"user", parts:userParts }];
        response = await geminiHttpsRequest(endpoint, JSON.stringify({ contents, generationConfig:{maxOutputTokens:1400,temperature:0.35} }), 90000);
      }
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok){
        const error=new Error(payload.error?.message||"AI Tutor अभी जवाब नहीं दे पाया।");
        error.code=response.status===429?"resource-exhausted":[500,502,503,504].includes(response.status)?"unavailable":"failed-precondition";
        throw error;
      }
      const answer=String(payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"").trim();
      if(!answer)fail("unavailable","AI Tutor से खाली जवाब मिला। फिर कोशिश करें।");
      return {answer,className,subject,topic};
    }
    case "adminGenerateMedia": {
      await requireAdmin(req);
      if(d.kind==="video")fail("failed-precondition","StudyMeld में video upload या video generation उपलब्ध नहीं है।");
      const apiKey=String(process.env.GEMINI_API_KEY||"").trim();
      if(!apiKey)fail("failed-precondition","Gemini API Key Render में उपलब्ध नहीं है।");
      const kind=d.kind==="video"?"video":"image";
      const prompt=String(d.prompt||"").trim().slice(0,1600);
      if(prompt.length<8)fail("invalid-argument","चित्र या वीडियो के लिए थोड़ा विस्तार से निर्देश लिखें।");
      const mediaId=db.collection("adminAiMedia").doc().id;
      if(kind==="image"){
        const response=await geminiHttpsRequest("https://generativelanguage.googleapis.com/v1beta/interactions",JSON.stringify({
          model:"gemini-3.1-flash-image",input:[{type:"text",text:prompt}],
          response_format:{type:"image",mime_type:"image/jpeg",aspect_ratio:"16:9",image_size:"1K"}
        }),120000,{"x-goog-api-key":apiKey});
        let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
        if(!response.ok)fail(response.status===429?"resource-exhausted":"unavailable",payload.error?.message||"Gemini चित्र नहीं बना पाया।");
        const img=payload.output_image||payload.outputImage||payload.output?.find?.(x=>x.type==="image");
        if(!img?.data)fail("unavailable","Gemini से चित्र प्राप्त नहीं हुआ।");
        const mime=String(img.mime_type||img.mimeType||"image/jpeg");
        const ext=mime==="image/png"?"png":mime==="image/webp"?"webp":"jpg";
        const path="admin-ai-media/"+mediaId+"/generated."+ext;
        await supabaseStorageRequest("/object/"+encodeURIComponent(storageBucket)+"/"+storagePathUrl(path),{method:"POST",headers:{"Content-Type":mime,"x-upsert":"true"},body:Buffer.from(img.data,"base64")});
        const url=await signedStorageUrl(path,604800);
        await db.collection("adminAiMedia").doc(mediaId).set({kind,prompt,path,createdBy:uid,createdAt:FieldValue.serverTimestamp()});
        await recordAdminActivity(uid,"generate","ai-media",mediaId,{kind});
        return {kind,url,path};
      }
      // Free-tier fallback: ask the existing text model for an educational storyboard.
      // The browser turns these scenes into a downloadable animated WebM; no paid video API is called.
      const storyboardPrompt=[
        "Create a concise educational explainer video storyboard for an Indian school.",
        "Return ONLY valid JSON with this exact shape: {\"title\":\"...\",\"scenes\":[{\"heading\":\"...\",\"text\":\"...\"}]}",
        "Create 4 to 6 scenes. Each heading must be short. Each text must be simple Hindi, accurate, and no more than 25 words.",
        "Use clear step-by-step explanations. Do not include markdown, narration tags, or extra keys.",
        "Topic and visual direction: "+prompt
      ].join("\n");
      const response=await geminiHttpsRequest(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key="+encodeURIComponent(apiKey),
        JSON.stringify({contents:[{role:"user",parts:[{text:storyboardPrompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:1200,responseMimeType:"application/json"}}),
        90000
      );
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok){
        const message=payload.error?.message||("Storyboard request failed ("+response.status+").");
        fail(response.status===429?"resource-exhausted":"unavailable",message);
      }
      const raw=String(payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"").trim();
      let storyboard={};try{storyboard=JSON.parse(raw)}catch{fail("unavailable","AI से सही storyboard नहीं मिला। फिर कोशिश करें।");}
      const scenes=Array.isArray(storyboard.scenes)?storyboard.scenes.slice(0,6).map(x=>({heading:String(x.heading||"").slice(0,90),text:String(x.text||"").slice(0,260)})).filter(x=>x.heading&&x.text):[];
      if(scenes.length<3)fail("unavailable","AI ने पर्याप्त video scenes नहीं बनाए। फिर कोशिश करें।");
      return {kind:"video",title:String(storyboard.title||prompt).slice(0,120),scenes,format:"webm",notice:"यह AI storyboard से बना animated explainer है; paid video-generation API इस्तेमाल नहीं हुई।"};
    }
    case "generateAiNotes": {
      await requireAdmin(req);
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) fail("failed-precondition","Gemini API Key Render में उपलब्ध नहीं है।");
      const className=String(d.className||"").trim().slice(0,40);
      const subject=String(d.subject||"").trim().slice(0,80);
      const topic=String(d.topic||"").trim().slice(0,160);
      const command=String(d.command||"").trim().slice(0,2500);
      const language=["Hindi","English","Bilingual"].includes(d.language)?d.language:"Hindi";
      const level=["Short Revision","Detailed Notes","Exam Preparation"].includes(d.level)?d.level:"Detailed Notes";
      if(!className||!subject||!topic||!command)fail("invalid-argument","Class, Subject, Topic और Admin Command भरना जरूरी है।");
      const prompt=[
        "Create original, accurate school study notes for an Indian school learner.",
        "Class: "+className,"Subject: "+subject,"Chapter/topic: "+topic,
        "Language: "+language,"Depth: "+level,
        "Admin's exact instruction: "+command,
        "Use a clear title, learning objectives, well-organized headings, definitions, explanations, worked examples where appropriate, key points, a short summary and 5 revision questions with answers.",
        "Keep the level appropriate to the declared class. Stay focused on the requested subject and chapter. Never invent board-specific textbook references or page numbers. If an instruction asks for unsupported facts, mark uncertainty rather than fabricate.",
        "Write in very simple, natural school-level Hindi. Use the exact familiar Hindi terms from school textbooks; do not invent translations. Explain hard words in brackets. For mathematics, use standard LaTeX notation: inline $x^2$, fractions $\\frac{a}{b}$, roots $\\sqrt{x}$, and display equations between $ ... $. Include a worked example with each important formula. Keep paragraphs short. Do not include HTML, scripts, fake citations or fabricated textbook page numbers."
      ].join("\n");
      const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key="+encodeURIComponent(apiKey);
      const response=await geminiHttpsRequest(endpoint,JSON.stringify({
        contents:[{role:"user",parts:[{text:prompt}]}],
        generationConfig:{maxOutputTokens:7000,temperature:0.3}
      }),120000);
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok){
        const error=new Error(payload.error?.message||"AI Notes generate नहीं हो सके।");
        error.code=response.status===429?"resource-exhausted":[500,502,503,504].includes(response.status)?"unavailable":"failed-precondition";
        throw error;
      }
      const content=String(payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"").trim();
      if(!content)fail("unavailable","AI Notes का उत्तर खाली आया। फिर कोशिश करें।");
      const ref=db.collection("aiNotes").doc();
      const imagePaths=[],imageErrors=[];
      const imagePrompts=[
        "Create one polished, accurate educational textbook infographic for Class "+className+", subject "+subject+", chapter "+topic+". Base it on these notes: "+content.slice(0,2200)+". Choose the most important concept and explain it visually with a clear diagram, labelled arrows only when essential, simple visual examples and a neat school-book layout. Use a white background, light-blue and teal pastel palette, crisp readable shapes, correct scientific or mathematical relationships, generous margins, portrait-friendly 4:3 composition. Do not add a title, paragraphs, watermark, logo or decorative clutter. This is an illustration to be embedded inside printed school study notes."
      ];
      for(let index=0;index<imagePrompts.length;index++){
        try{
          const imageEndpoint="https://generativelanguage.googleapis.com/v1beta/interactions";
          const imageResponse=await geminiHttpsRequest(imageEndpoint,JSON.stringify({
            model:"gemini-3.1-flash-image",
            input:[{type:"text",text:imagePrompts[index]}],
            response_format:{type:"image",mime_type:"image/jpeg",aspect_ratio:"4:3",image_size:"1K"}
          }),90000,{"x-goog-api-key":apiKey});
          let imagePayload={};try{imagePayload=JSON.parse(imageResponse.raw||"{}")}catch{}
          if(!imageResponse.ok)throw new Error(imagePayload.error?.message||"Gemini Image API request failed ("+imageResponse.status+").");
          const generatedImage=imagePayload.output_image||imagePayload.outputImage||null;
          const imageData=generatedImage?.data||imagePayload.output?.find?.(part=>part.type==="image")?.data||"";
          if(!imageData)throw new Error(imagePayload.error?.message||"Gemini ने Image API में कोई चित्र नहीं लौटाया।");
          const mime=String(generatedImage?.mime_type||generatedImage?.mimeType||"image/png");
          const extension=mime==="image/jpeg"?"jpg":mime==="image/webp"?"webp":"png";
          const imagePath="ai-notes/"+ref.id+"/ai-illustration-"+(index+1)+"."+extension;
          const bytes=Buffer.from(imageData,"base64");
          await supabaseStorageRequest("/object/"+encodeURIComponent(storageBucket)+"/"+storagePathUrl(imagePath),{
            method:"POST",headers:{"Content-Type":mime,"x-upsert":"true"},body:bytes
          });
          imagePaths.push(imagePath);
        }catch(imageError){
          imageErrors.push("चित्र "+(index+1)+": "+String(imageError.message||"अनजान त्रुटि").slice(0,220));
          console.error("AI notes illustration "+(index+1)+" failed:",imageError.message);
        }
      }
      await ref.set({className,subject,topic,command,language,level,content,imagePaths,imageErrors,illustrationStatus:imagePaths.length===imagePrompts.length?"complete":imagePaths.length?"partial":"failed",createdBy:uid,createdAt:FieldValue.serverTimestamp()});
      const imageUrls=await Promise.all(imagePaths.map(path=>signedStorageUrl(path,3600).catch(()=>null)));
      return {id:ref.id,className,subject,topic,content,imageUrls:imageUrls.filter(Boolean),illustrationStatus:imagePaths.length===imagePrompts.length?"complete":imagePaths.length?"partial":"failed",imageErrors};
    }
    case "listAiNotes": {
      await requireAdmin(req);
      const snap=await db.collection("aiNotes").orderBy("createdAt","desc").limit(30).get();
      return {notes:await Promise.all(snap.docs.map(async x=>{const v=x.data();const imageUrls=await Promise.all((v.imagePaths||[]).map(p=>signedStorageUrl(p,3600).catch(()=>null)));return {id:x.id,...v,imageUrls:imageUrls.filter(Boolean),createdAt:v.createdAt?.toDate?.().toISOString?.()||null};}))};
    }
    case "publishAiNote": {
      await requireAdmin(req);
      const id=String(d.id||"").trim();
      const published=d.published===true;
      if(!id||id.length>128)fail("invalid-argument","Notes ID मान्य नहीं है।");
      const ref=db.doc("aiNotes/"+id),snap=await ref.get();
      if(!snap.exists)fail("not-found","AI Notes नहीं मिले।");
      await ref.update({published,publishedAt:published?FieldValue.serverTimestamp():null,updatedAt:FieldValue.serverTimestamp()});
      await recordAdminActivity(uid,published?"publish":"unpublish","aiNote",id,{topic:snap.data().topic||""});
      return {ok:true,id,published};
    }
    case "listPublishedAiNotes": {
      const currentRole=await roleOf(uid);
      if(!["student","admin","superadmin","teacher"].includes(currentRole))fail("permission-denied","Login जरूरी है।");
      // Filter by the published flag only; sort in memory to avoid a composite-index dependency.
      const snap=await db.collection("aiNotes").where("published","==",true).limit(100).get();
      const profileSnap=await db.doc("roles/"+uid).get(),profile=profileSnap.exists?profileSnap.data():{};
      const normalizeClass=value=>String(value||"").toLowerCase().normalize("NFKC")
        .replace(/^(class|कक्षा)\s*/i,"").replace(/(st|nd|rd|th)$/i,"").replace(/\s+/g,"").trim();
      const studentClass=normalizeClass(profile.className||profile.class||"");
      const notes=await Promise.all(snap.docs.map(async x=>{
        const v=x.data();
        const imageUrls=await Promise.all((v.imagePaths||[]).map(p=>signedStorageUrl(p,3600).catch(error=>{
          console.error("Published AI note image URL failed:",x.id,error.message);return null;
        })));
        return {id:x.id,...v,imageUrls:imageUrls.filter(Boolean),createdAt:v.createdAt?.toDate?.().toISOString?.()||null};
      }));
      const visibleNotes=notes.filter(n=>{
        if(currentRole!=="student")return true;
        const noteClass=normalizeClass(n.className);
        return !studentClass||!noteClass||studentClass===noteClass;
      }).sort((a,b)=>{
        const time=n=>{const value=n.publishedAt||n.createdAt;return value?.toDate?value.toDate().getTime():new Date(value||0).getTime();};
        return time(b)-time(a);
      });
      return {notes:visibleNotes};
    }
    case "deleteAiNote": {
      await requireAdmin(req);
      const id=String(d.id||"").trim();
      if(!id||id.length>128)fail("invalid-argument","Notes ID मान्य नहीं है।");
      const ref=db.doc("aiNotes/"+id);
      const snap=await ref.get();
      if(!snap.exists)fail("not-found","AI Notes नहीं मिले या पहले ही हटाए जा चुके हैं।");
      const imagePaths=Array.isArray(snap.data().imagePaths)?snap.data().imagePaths:[];
      await ref.delete();
      await Promise.all(imagePaths.map(path=>deleteStorageObject(path).catch(error=>console.error("AI note image cleanup failed:",path,error.message))));
      await recordAdminActivity(uid,"delete","aiNote",id,{topic:snap.data().topic||"",imageCount:imagePaths.length});
      return {ok:true,id};
    }
    case "generateQuestionDraft": {
      await requireAdmin(req);
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) fail("failed-precondition", "Gemini API Key अभी Render Environment में configure नहीं है।");
      const className = String(d.className || "").trim().slice(0, 40);
      const subject = String(d.subject || "").trim().slice(0, 80);
      const topic = String(d.topic || "").trim().slice(0, 160);
      const type = d.type === "subjective" ? "subjective" : "objective";
      const difficulty = ["easy","medium","hard"].includes(d.difficulty) ? d.difficulty : "medium";
      const count = Math.min(100, Math.max(10, Number(d.count) || 10));
      if (!className || !subject || !topic) fail("invalid-argument", "Class, Subject और Chapter/Topic भरना जरूरी है।");
      const model = "gemini-3.5-flash-lite";
      const prompt = [
        "Create exactly " + count + " original school-level practice questions.",
        "Class: " + className, "Subject: " + subject, "Chapter/topic: " + topic,
        "Difficulty: " + difficulty, "Question type: " + type,
        "Return ONLY a JSON array. Every item must have keys: text, options, answer, modelAnswer, explanation, marks, difficulty, topic. Include a meaningful explanation for every question and suitable marks.",
        type === "objective"
          ? "For each item, options must be exactly four short strings and answer must be a zero-based integer from 0 to 3. modelAnswer must be an empty string."
          : "For each item, options must be an empty array, answer must be null, modelAnswer must contain a correct reference answer, and explanation must clearly explain the answer step by step in simple Hindi so a teacher can use it while grading.",
        "Use clear age-appropriate Hindi. Do not include markdown fences. Ensure the answer is factually accurate."
      ].join("\n");
      const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(apiKey);
      const requestBody = JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8192 }
      });
      let response, raw = "", payload = {};
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          response = await geminiHttpsRequest(endpoint, requestBody, 150000);
        } catch (error) {
          if (attempt === 0 && error.code !== "ETIMEDOUT" && error.code !== "RESPONSE_TOO_LARGE") {
            await new Promise(resolve => setTimeout(resolve, 700));
            continue;
          }
          const timeoutError = new Error(error.code === "ETIMEDOUT"
            ? "Gemini ने 150 सेकंड में जवाब नहीं दिया। कम प्रश्नों के साथ फिर कोशिश करें।"
            : "Gemini से सुरक्षित कनेक्शन नहीं बन पाया। थोड़ी देर बाद फिर कोशिश करें।");
          timeoutError.code = error.code === "ETIMEDOUT" ? "deadline-exceeded" : "unavailable";
          throw timeoutError;
        }
        raw = response.raw;
        payload = {};
        try { payload = raw ? JSON.parse(raw) : {}; } catch {}
        if (response.ok || ![429, 500, 502, 503, 504].includes(response.status) || attempt === 1) break;
        await new Promise(resolve => setTimeout(resolve, 700));
      }
      if (!response.ok) {
        const detail = payload.error?.message || "Gemini API request असफल रही (" + response.status + ").";
        const err = new Error(response.status === 503
          ? "Gemini अभी अधिक व्यस्त है। Retry के बाद भी उत्तर नहीं मिला। थोड़ी देर बाद फिर कोशिश करें।"
          : detail.slice(0, 500));
        err.code = response.status === 429 ? "resource-exhausted"
          : [500, 502, 503, 504].includes(response.status) ? "unavailable"
          : response.status === 400 ? "invalid-argument" : "failed-precondition";
        throw err;
      }
      const generatedText = payload.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
      let generated;
      try { generated = JSON.parse(generatedText); } catch { fail("internal", "AI का उत्तर सही JSON में नहीं आया। फिर से कोशिश करें।"); }
      if (!Array.isArray(generated) || generated.length !== count) fail("internal", "AI ने अपेक्षित संख्या में प्रश्न नहीं बनाए। फिर से कोशिश करें।");
      const batch = db.batch();
      const drafts = [];
      generated.forEach((q, index) => {
        const text = String(q.text || "").trim().slice(0, 3000);
        const options = type === "objective" && Array.isArray(q.options) ? q.options.slice(0,4).map(x => String(x || "").trim().slice(0,500)) : [];
        const answer = type === "objective" ? Number(q.answer) : null;
        if (!text || (type === "objective" && (options.length !== 4 || options.some(x => !x) || !Number.isInteger(answer) || answer < 0 || answer > 3))) {
          fail("internal", "AI से मिला प्रश्न " + (index + 1) + " जाँच में असफल रहा। दोबारा Generate करें।");
        }
        const ref = db.collection("aiQuestionDrafts").doc();
        const draft = {
          className, subject, topic, type, difficulty,
          text, options, answer,
          modelAnswer: type === "subjective" ? String(q.modelAnswer || "").trim().slice(0,5000) : "",
          explanation: String(q.explanation || (type === "subjective" ? "उत्तर की व्याख्या: " + String(q.modelAnswer || "").trim() : "")).trim().slice(0,2000),
          marks: Math.min(20, Math.max(1, Number(q.marks) || (type === "subjective" ? 5 : 1))),
          status: "pending", createdBy: uid, createdAt: FieldValue.serverTimestamp()
        };
        batch.set(ref, draft);
        drafts.push({ id: ref.id, ...draft, createdAt: null });
      });
      await batch.commit();
      return { drafts };
    }
    case "listQuestionDrafts": {
      await requireAdmin(req);
      const snap = await db.collection("aiQuestionDrafts").orderBy("createdAt", "desc").limit(100).get();
      return { drafts: snap.docs.map(x => ({ id: x.id, ...x.data(), createdAt: x.data().createdAt?.toDate?.().toISOString?.() || null })) };
    }
    case "listQuestionBank": {
      await requireAdmin(req);
      const snap = await db.collection("questionBank").where("status", "==", "approved").limit(100).get();
      const questions = snap.docs.map(x => ({ id: x.id, ...x.data(), approvedAt: x.data().approvedAt?.toDate?.().toISOString?.() || null }));
      questions.sort((a, b) => String(b.approvedAt || "").localeCompare(String(a.approvedAt || "")));
      return { questions };
    }
    case "reviewQuestionDraft": {
      await requireAdmin(req);
      const id = String(d.id || "");
      const decision = ["approve","reject","saveDraft"].includes(d.decision) ? d.decision : "";
      if (!id || !decision) fail("invalid-argument", "Draft और review action जरूरी हैं।");
      const ref = db.doc("aiQuestionDrafts/" + id);
      const snap = await ref.get();
      if (!snap.exists || snap.data().status !== "pending") fail("not-found", "यह pending AI draft नहीं मिला।");
      if (decision === "reject") {
        await ref.update({ status: "rejected", reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp() });
        await recordAdminActivity(uid,"reject","questionDraft",id,{topic:snap.data().topic||""});
        return { ok: true, status: "rejected" };
      }
      const original = snap.data();
      if (decision === "saveDraft") {
        const edited = d.question && typeof d.question === "object" ? d.question : {};
        const text = String(edited.text ?? original.text).trim().slice(0,3000);
        const type = original.type === "subjective" ? "subjective" : "objective";
        const options = type === "objective" ? (Array.isArray(edited.options) ? edited.options : original.options).slice(0,4).map(x=>String(x||"").trim().slice(0,500)) : [];
        const answer = type === "objective" ? Number(edited.answer ?? original.answer) : null;
        const modelAnswer = type === "subjective" ? String(edited.modelAnswer ?? original.modelAnswer ?? "").trim().slice(0,5000) : "";
        const explanation = String(edited.explanation ?? original.explanation ?? "").trim().slice(0,2000);
        const marks = Math.min(20,Math.max(1,Number(edited.marks ?? original.marks)||1));
        if (!text || (type === "objective" && (options.length !== 4 || options.some(x=>!x) || !Number.isInteger(answer) || answer<0 || answer>3))) fail("invalid-argument", "प्रश्न, चारों विकल्प और सही उत्तर जाँचें।");
        if (type === "subjective" && (!modelAnswer || !explanation)) fail("invalid-argument", "Subjective प्रश्न का Model Answer और Explanation जरूरी है।");
        await ref.update({ text, options, answer, modelAnswer, explanation, marks, status:"draft", savedAsDraftBy:uid, savedAsDraftAt:FieldValue.serverTimestamp() });
        await recordAdminActivity(uid,"saveDraft","questionDraft",id,{topic:original.topic||""});
        return { ok:true, status:"draft" };
      }
      const edited = d.question && typeof d.question === "object" ? d.question : {};
      const text = String(edited.text ?? original.text).trim().slice(0,3000);
      const type = original.type === "subjective" ? "subjective" : "objective";
      const options = type === "objective" ? (Array.isArray(edited.options) ? edited.options : original.options).slice(0,4).map(x=>String(x||"").trim().slice(0,500)) : [];
      const answer = type === "objective" ? Number(edited.answer ?? original.answer) : null;
      const modelAnswer = type === "subjective" ? String(edited.modelAnswer ?? original.modelAnswer ?? "").trim().slice(0,5000) : "";
      if (!text || (type === "objective" && (options.length !== 4 || options.some(x=>!x) || !Number.isInteger(answer) || answer<0 || answer>3))) fail("invalid-argument", "Approve करने से पहले प्रश्न, चारों विकल्प और सही उत्तर जाँचें।");
      if (type === "subjective" && !modelAnswer) fail("invalid-argument", "Subjective प्रश्न का Model Answer भरें।");
      const bankRef = db.collection("questionBank").doc();
      const bankQuestion = {
        className: original.className, subject: original.subject, topic: original.topic,
        type, difficulty: original.difficulty, text, options, answer, modelAnswer,
        explanation: String(edited.explanation ?? original.explanation ?? "").trim().slice(0,2000),
        marks: Math.min(20,Math.max(1,Number(edited.marks ?? original.marks)||1)),
        status: "approved", source: "gemini", sourceDraftId: id,
        createdBy: original.createdBy, approvedBy: uid,
        createdAt: FieldValue.serverTimestamp(), approvedAt: FieldValue.serverTimestamp()
      };
      await db.runTransaction(async tx => {
        const current = await tx.get(ref);
        if (!current.exists || current.data().status !== "pending") fail("already-exists", "इस Draft की review पहले हो चुकी है।");
        tx.create(bankRef, bankQuestion);
        tx.update(ref, { status: "approved", reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp(), questionBankId: bankRef.id, reviewedQuestion: { text, options, answer, modelAnswer, explanation: bankQuestion.explanation, marks: bankQuestion.marks } });
      });
      await recordAdminActivity(uid,"approve","questionDraft",id,{questionBankId:bankRef.id,topic:original.topic||""});
      return { ok: true, status: "approved", questionBankId: bankRef.id };
    }
    case "setQuestionDraftStatus": {
      await requireAdmin(req);
      const ids = Array.isArray(d.ids) ? [...new Set(d.ids.map(x=>String(x||"").trim()).filter(Boolean))].slice(0,100) : [];
      const status = String(d.status || "");
      if (!ids.length || !["published"].includes(status)) fail("invalid-argument", "Draft IDs और valid status जरूरी हैं।");
      const batch = db.batch();
      for (const id of ids) {
        const ref = db.doc("aiQuestionDrafts/" + id);
        const snap = await ref.get();
        if (!snap.exists || snap.data().status !== "draft") fail("failed-precondition", "चुने गए Draft में से कोई Draft अब उपलब्ध नहीं है।");
        batch.update(ref, { status, publishedBy:uid, publishedAt:FieldValue.serverTimestamp() });
      }
      await batch.commit();
      await recordAdminActivity(uid,"publish","questionDraft",ids.join(","),{count:ids.length});
      return { ok:true, updated:ids.length };
    }
    case "deleteQuestionDraft": {
      await requireAdmin(req);
      const id = String(d.id || "").trim();
      if (!id) fail("invalid-argument", "Draft ID जरूरी है।");
      const ref = db.doc("aiQuestionDrafts/" + id), snap = await ref.get();
      if (!snap.exists || !["pending","draft","rejected"].includes(snap.data().status)) fail("not-found", "यह Draft हटाने योग्य नहीं मिला।");
      await ref.delete();
      await recordAdminActivity(uid,"delete","questionDraft",id);
      return { ok:true };
    }
    case "deleteQuestionBankQuestion": {
      await requireAdmin(req);
      const id = String(d.id || "").trim();
      if (!id) fail("invalid-argument", "Question ID जरूरी है।");
      const ref = db.doc("questionBank/" + id), snap = await ref.get();
      if (!snap.exists || snap.data().status !== "approved") fail("not-found", "Approved प्रश्न नहीं मिला।");
      await ref.delete();
      await recordAdminActivity(uid,"delete","questionBank",id,{topic:snap.data().topic||""});
      return { ok:true };
    }
    case "updateQuestionBankQuestion": {
      await requireAdmin(req);
      const id = String(d.id || "").trim();
      if (!id) fail("invalid-argument", "Question ID जरूरी है।");
      const ref = db.doc("questionBank/" + id), snap = await ref.get();
      if (!snap.exists || snap.data().status !== "approved") fail("not-found", "Approved प्रश्न नहीं मिला।");
      const original = snap.data(), edited = d.question && typeof d.question === "object" ? d.question : {};
      const text = String(edited.text ?? original.text).trim().slice(0,3000);
      const type = original.type === "subjective" ? "subjective" : "objective";
      const options = type === "objective" ? (Array.isArray(edited.options) ? edited.options : original.options).slice(0,4).map(x=>String(x||"").trim().slice(0,500)) : [];
      const answer = type === "objective" ? Number(edited.answer ?? original.answer) : null;
      const modelAnswer = type === "subjective" ? String(edited.modelAnswer ?? original.modelAnswer ?? "").trim().slice(0,5000) : "";
      if (!text || (type === "objective" && (options.length !== 4 || options.some(x=>!x) || !Number.isInteger(answer) || answer<0 || answer>3))) fail("invalid-argument", "प्रश्न, चारों विकल्प और सही उत्तर जाँचें।");
      if (type === "subjective" && !modelAnswer) fail("invalid-argument", "Subjective प्रश्न का Model Answer जरूरी है।");
      await ref.update({ text, options, answer, modelAnswer, topic: String(edited.topic ?? original.topic ?? "").trim().slice(0,160),
        explanation: String(edited.explanation ?? original.explanation ?? "").trim().slice(0,2000),
        marks: Math.min(20,Math.max(1,Number(edited.marks ?? original.marks)||1)), updatedBy: uid, updatedAt: FieldValue.serverTimestamp() });
      await recordAdminActivity(uid,"edit","questionBank",id,{topic:String(edited.topic??original.topic??"")});
      return { ok: true };
    }
    case "getCourseCatalog": {
      return { courses: [
        {id:"artificial-intelligence",title:"Artificial Intelligence Foundations",category:"Technology",level:"Beginner",duration:"8 weeks",description:"AI concepts, machine learning basics, responsible AI and practical examples.",skills:["AI basics","Machine learning","Responsible AI"]},
        {id:"python-programming",title:"Python Programming",category:"Technology",level:"Beginner",duration:"8 weeks",description:"Learn Python from variables and conditions to functions, files and small projects.",skills:["Python","Problem solving","Projects"]},
        {id:"html-css",title:"HTML & CSS Web Design",category:"Technology",level:"Beginner",duration:"6 weeks",description:"Build accessible web pages with semantic HTML, responsive layouts and CSS.",skills:["HTML","CSS","Responsive design"]},
        {id:"javascript",title:"JavaScript Essentials",category:"Technology",level:"Beginner",duration:"8 weeks",description:"Learn JavaScript fundamentals, DOM interaction, events and browser projects.",skills:["JavaScript","DOM","Web projects"]},
        {id:"law-awareness",title:"Law & Citizens’ Rights Awareness",category:"Law & Society",level:"Beginner",duration:"6 weeks",description:"Understand basic rights, public services, legal terminology and how to find official help. Educational awareness only, not legal advice.",skills:["Constitution basics","Rights awareness","Legal processes"]},
        {id:"spoken-english",title:"Spoken English",category:"Communication",level:"Beginner",duration:"6 weeks",description:"Build everyday speaking, vocabulary, grammar and confidence through guided text practice.",skills:["Speaking","Vocabulary","Grammar"]},
        {id:"digital-literacy",title:"Digital Literacy",category:"Technology",level:"Beginner",duration:"4 weeks",description:"Learn safe internet use, documents, email, digital privacy and online services.",skills:["Computer basics","Online safety","Productivity"]},
        {id:"computer-basics",title:"Computer Fundamentals",category:"Technology",level:"Beginner",duration:"4 weeks",description:"Understand hardware, software, operating systems, files and common computer tasks.",skills:["Computer basics","Files","Operating systems"]},
        {id:"communication-skills",title:"Communication & Interview Skills",category:"Career Skills",level:"Beginner",duration:"4 weeks",description:"Practise clear communication, introductions, listening and interview preparation.",skills:["Communication","Interview practice","Confidence"]}
      ] };
    }
    case "enrollCourse": {
      if (await roleOf(uid) !== "student") fail("permission-denied","Course enrollment केवल Student account के लिए है।");
      const courseId=String(d.courseId||"").trim();
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(courseId))fail("not-found","यह course उपलब्ध नहीं है।");
      const fullName=String(d.fullName||"").trim().replace(/\\s+/g," ").slice(0,100);
      const fatherName=String(d.fatherName||"").trim().replace(/\\s+/g," ").slice(0,100);
      const gender=["Male","Female","Prefer not to say","Other"].includes(d.gender)?d.gender:"Prefer not to say";
      const dateOfBirth=String(d.dateOfBirth||"").trim().slice(0,10);
      const isSchoolBatch=/^class-(?:[6-9]|1[0-2])$/.test(courseId);
      const schoolDetails=isSchoolBatch&&d.schoolDetails&&typeof d.schoolDetails==="object"?d.schoolDetails:{};
      const validBoards=["CBSE","Bihar Board","UP Board","Maharashtra Board","Other State Board"];
      const schoolBoard=isSchoolBatch&&validBoards.includes(schoolDetails.board)?schoolDetails.board:"";
      const schoolSubjects=isSchoolBatch&&Array.isArray(schoolDetails.subjects)?[...new Set(schoolDetails.subjects.map(x=>String(x).trim().slice(0,60)).filter(Boolean))].slice(0,12):[];
      if(isSchoolBatch&&(!schoolBoard||!schoolSubjects.length))fail("failed-precondition","School batch enrolment के लिए board और कम-से-कम एक subject चुनें।");
      if(fullName.length<2)fail("invalid-argument","Certificate पर आने वाला पूरा नाम भरें।");
      if(d.privacyConsent!==true)fail("failed-precondition","Course enrolment से पहले privacy notice और आवश्यक parent/guardian permission की पुष्टि करें।");
      if(dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth))fail("invalid-argument","Date of birth सही format में भरें।");
      const ref=db.doc("courseEnrollments/"+uid+"_"+courseId),snap=await ref.get();
      if(snap.exists){if(isSchoolBatch)await ensureSchoolCurriculum(courseId,uid);else await ensureAIAcademyCurriculum(courseId,uid);return {enrolled:true,alreadyEnrolled:true,enrollmentId:ref.id,profile:snap.data().profile};}
      await ref.create({uid,courseId,profile:{fullName,fatherName,gender,dateOfBirth,privacyConsent:true,...(isSchoolBatch?{className:"Class "+courseId.slice(6),board:schoolBoard,subjects:schoolSubjects}: {})},attempts:0,passed:false,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
      if(isSchoolBatch)await ensureSchoolCurriculum(courseId,uid);else await ensureAIAcademyCurriculum(courseId,uid);
      return {enrolled:true,enrollmentId:ref.id,profile:{fullName,fatherName,gender,dateOfBirth}};
    }
    case "seedStarterCurriculum": {
      await requireAdmin(req);
      const curriculum=[
        {courseId:"artificial-intelligence",lessons:[
          ["What Artificial Intelligence Means","AI is a field of computing focused on building systems that perform tasks associated with human intelligence, such as recognising patterns, understanding language and making predictions. AI is not magic and does not automatically understand the world like a person. A system learns patterns from examples or follows rules created by people.\n\nExamples include spam filtering, map route estimates, speech-to-text and recommendation systems. A chatbot generates likely responses from patterns in its training and instructions; it can still make mistakes.\n\nKey terms: data is information; an algorithm is a set of steps; a model is a system whose parameters capture patterns; inference is using a trained model to produce an output.\n\nRemember: AI output should be checked, especially for health, law, money and safety. Never share passwords or private identity details with an unknown AI service.\n\nPractice: Write down three AI features you have seen and explain what input each one receives and what output it produces."],
          ["Data, Algorithms and Machine Learning","A computer program follows instructions. An algorithm is a clear sequence of steps used to solve a problem. Machine learning is a way to build some programs by finding patterns in example data instead of writing every decision as a fixed rule.\n\nA typical supervised-learning workflow uses labelled examples. For instance, a dataset may contain emails labelled spam or not spam. The model learns patterns from a training set, is checked on validation data, and is finally evaluated on separate test data. Keeping test data separate helps reveal whether the model generalises to new examples.\n\nOverfitting happens when a model memorises training examples and performs poorly on new data. Biased or incomplete data can produce unfair results. More data does not automatically mean better data.\n\nPractice: Explain the difference between training data and test data. Give one example of how a biased dataset could cause an unfair prediction."],
          ["Neural Networks and Responsible AI","A neural network is a machine-learning model made of connected numerical units arranged in layers. During training, it adjusts internal weights to reduce the difference between predictions and target answers. Deep learning uses neural networks with multiple layers.\n\nA language model learns statistical relationships between pieces of text and generates a continuation based on its context. It may produce a confident but incorrect answer, so verification remains important.\n\nResponsible AI includes privacy, fairness, transparency, security, accessibility and human oversight. Use licensed and consented data, protect personal information, test for errors, and provide a way for people to question important decisions.\n\nPractice: List two benefits and two risks of using AI in education. Suggest one safeguard for each risk."]]},
        {courseId:"python-programming",lessons:[
          ["Your First Python Program","Python is a general-purpose programming language. A Python file usually ends in .py. The print() function displays information. Example: print(\"Hello, StudyMeld!\"). Text values are strings and are written inside quotes.\n\nA variable is a name that refers to a value. Example: learner = \"Aarav\" and score = 75. Python uses indentation to group statements, so keep indentation consistent. Comments begin with # and explain code to human readers.\n\nRun a program using Python from a terminal or a suitable editor. If Python is installed, save the example in hello.py and run python hello.py.\n\nPractice: Create variables for your course name and study hours, then print a sentence using them."],
          ["Values, Conditions and Loops","Python has common data types: str for text, int for whole numbers, float for decimal numbers and bool for True or False. Use type(value) to inspect a value. Convert input carefully: input() returns text, so use int(input(...)) when a whole number is expected.\n\nAn if statement chooses a path. Example: if score >= 75: print(\"Passed\") else: print(\"Keep practising\"). The comparison operators include ==, !=, >, <, >= and <=.\n\nA for loop repeats over a sequence. A while loop repeats while a condition remains true. Avoid loops whose condition never changes.\n\nPractice: Ask for a mark, convert it to an integer and print whether it is at least 75. Then use a loop to print numbers 1 to 5."],
          ["Functions, Collections and Debugging","A function groups reusable instructions. Define one with def, give it a clear name, and use return to send a result back. Example: def double(number): return number * 2. Parameters are inputs; the returned value is the output.\n\nA list stores an ordered collection and can be changed. A tuple is ordered but immutable. A dictionary stores key-value pairs. Use meaningful variable names and keep functions focused on one task.\n\nAn error message is a clue. Syntax errors mean the code cannot be parsed; runtime errors occur while it runs; logic errors produce the wrong result. Read the final line of a traceback and inspect the indicated line.\n\nPractice: Write a function that accepts a list of marks and returns the average. Test it with at least three values and an empty list case."]]},
        {courseId:"html-css",lessons:[
          ["How the Web Page Works","A web page is commonly built with HTML for structure, CSS for presentation and JavaScript for behaviour. HTML uses elements, usually made from an opening tag, content and a closing tag. A document starts with a doctype and contains html, head and body elements.\n\nUse semantic elements such as header, nav, main, section, article and footer to describe meaning. A page should have a clear title, headings in logical order and links whose text explains their destination.\n\nImages need useful alt text when they convey information; decorative images can use empty alt text. Form controls need labels. Good structure helps accessibility, search engines and maintainability.\n\nPractice: Create an HTML page with a title, one main heading, two sections, a paragraph, a link and an image with alt text."],
          ["CSS Selectors, Box Model and Layout","CSS rules contain a selector and declarations. A declaration has a property and value, such as color: navy. Selectors can target elements, classes and IDs. Prefer reusable classes for styling repeated components.\n\nThe box model includes content, padding, border and margin. Setting box-sizing: border-box makes declared width include padding and border, which is often easier to reason about. Use spacing consistently.\n\nFlexbox is useful for arranging items in one dimension; Grid is useful for rows and columns. Responsive design adapts layouts to different screen widths using flexible sizes and media queries.\n\nPractice: Make a two-column card layout with CSS Grid and change it to one column on narrow screens."],
          ["Responsive and Accessible Design","Responsive design means a page remains usable on phones, tablets and desktops. Use a viewport meta tag, flexible widths, readable text and touch-friendly controls. Avoid fixed widths that cause horizontal scrolling.\n\nColour contrast helps people read text. Do not communicate status using colour alone. Keyboard users should be able to reach links and controls in a logical order. Provide visible focus styles and meaningful button labels.\n\nTest at narrow widths, zoom the page, navigate with the keyboard and check that forms have labels. Images should not distort; use max-width: 100% when appropriate.\n\nPractice: Inspect a page at 360px width. Find one layout issue and fix it with a media query."]]},
        {courseId:"javascript",lessons:[
          ["JavaScript in the Browser","JavaScript adds behaviour to web pages. A script can be loaded with a script element. Modern projects often use const and let for variables. Use const when a binding will not be reassigned and let when it will. Avoid var in new code unless maintaining older code.\n\nValues include strings, numbers, booleans, arrays, objects and null. Use === for strict equality in most comparisons. A function can be declared with function syntax or an arrow function.\n\nThe browser Document Object Model (DOM) represents the page as objects. document.querySelector() finds an element using a CSS selector. Update text with textContent rather than inserting untrusted strings as HTML.\n\nPractice: Select a heading by ID and change its text when a button is clicked."],
          ["Events, Forms and Validation","An event is something that happens in the browser, such as a click, key press or form submission. addEventListener() connects an event to a handler. The event object contains information about what happened.\n\nA form submit handler can call preventDefault() to stop the browser's default navigation while the page validates or sends data. Read input values, check required fields and show clear error messages. Client-side validation improves usability but must never be the only security check; the server must validate again.\n\nDo not trust data from the browser. Escape user-provided text before placing it into HTML, and never expose private API keys in front-end JavaScript.\n\nPractice: Build a form that checks a name is at least two characters and shows a helpful message."],
          ["Async JavaScript and APIs","A Promise represents work that may finish later. async functions let you use await to write asynchronous code clearly. fetch() sends a network request and returns a response. Check response.ok before treating a request as successful, then parse JSON if the server returned JSON.\n\nHandle failures with try/catch and show users a useful message. Do not assume the network is always available. Keep secrets on a trusted server, not in browser code.\n\nAn API is a defined way for software systems to communicate. Send only the data needed for a task and validate all inputs on the server.\n\nPractice: Fetch JSON from a public test endpoint, display one field, and handle a failed request without breaking the page."]]},
        {courseId:"law-awareness",lessons:[
          ["Understanding the Indian Constitution","The Constitution of India is the supreme legal framework for the country. It sets out the structure of government, distributes powers, and describes rights, duties and guiding principles. The Preamble expresses constitutional values including justice, liberty, equality and fraternity.\n\nFundamental Rights are mainly in Part III. They include equality before law, certain freedoms, protection in respect of conviction, life and personal liberty, freedom of religion, cultural and educational rights, and constitutional remedies. Rights have lawful limits and their application depends on facts and current law.\n\nDirective Principles guide the State in making policy. Fundamental Duties describe responsibilities of citizens. These are different constitutional concepts and should not be confused.\n\nPractice: Find the Preamble on the official Legislative Department website and write down its key values in your own words."],
          ["Rights, Duties and Public Services","Rights help protect people from unlawful treatment and support dignity and equality. Citizens also have responsibilities, including respecting the Constitution, promoting harmony and protecting public property. A duty does not mean a person loses their legal rights.\n\nPublic services may include certificates, welfare schemes, education, health services and grievance systems. Use official government portals, check the department name and URL, read eligibility criteria, and keep application receipts. Never share OTPs or passwords with an unofficial agent.\n\nFor legal questions, facts and current rules matter. StudyMeld provides general educational awareness, not legal advice. For an individual case, contact a qualified lawyer or the appropriate official legal-aid service.\n\nPractice: Identify the official department responsible for one public service in your state and note its official website."],
          ["Finding Reliable Legal Information","Laws and procedures can change. Prefer primary sources: India Code for central Acts, the e-Gazette for official notifications, the Supreme Court and High Court websites for judgments, and official department portals for services. News articles and social posts can help you discover topics but should not replace primary sources.\n\nWhen reading a law, check the Act name, section, amendment status, commencement date and jurisdiction. A headline may simplify a judgment or omit important conditions. Do not rely on an isolated screenshot or an old PDF without checking whether it is current.\n\nIf you need help with a real legal issue, preserve relevant documents and seek advice from a qualified lawyer or official legal-aid provider.\n\nPractice: Find one Act on India Code and record its title, year and the date you accessed it."]]},
        {courseId:"spoken-english",lessons:[
          ["Building Everyday Sentences","A clear English sentence often follows subject + verb + object: I read books. The subject tells who or what the sentence is about; the verb expresses an action or state. Start with short, correct sentences before making them longer.\n\nUse am, is and are with the present form of be: I am a learner; she is a student; they are ready. Use a/an for a singular countable noun when it is not specific, and the for something specific.\n\nPractise speaking aloud at a comfortable pace. Focus on clear sounds and meaning, not on copying a particular accent. Mistakes are part of learning; correct one pattern at a time.\n\nPractice: Introduce yourself in five sentences: your name, studies, interests, a skill you are learning and one goal."],
          ["Questions, Tenses and Daily Conversation","Questions often begin with do, does, did, is, are, can or a question word. Examples: Where do you study? What are you learning? Can you explain this? Use do with I/you/we/they and does with he/she/it in simple present questions.\n\nThe simple present describes habits and facts. The present continuous describes an action happening now: I study every day; I am studying now. The simple past describes a completed past action: I practised yesterday.\n\nIn conversation, listen carefully, answer the actual question and ask for clarification when needed. Useful phrases include: Could you repeat that, please? I did not understand the last part. Let me think for a moment.\n\nPractice: Write six questions and answers about school, hobbies and your learning goals. Read them aloud."],
          ["Vocabulary and Speaking Confidence","Learn vocabulary in context rather than memorising isolated lists. Record a word, its meaning, one example sentence and a related word. Review a small set regularly. Use a learner dictionary to check pronunciation and common usage.\n\nA short talk has a beginning, two or three main points and a closing sentence. Use signposting phrases such as first, next, for example and finally. Pause between ideas so listeners can follow.\n\nConfidence grows through regular, low-pressure practice. Record a one-minute explanation, listen for clarity, and choose one thing to improve. Do not judge your progress by accent alone; understandable communication is the goal.\n\nPractice: Speak for one minute about a skill you want to learn. Include why it matters and how you will practise."]]},
        {courseId:"digital-literacy",lessons:[
          ["Using the Internet Safely","A web browser opens websites and web applications. A domain name identifies a website, while HTTPS encrypts the connection between your browser and the site. HTTPS does not automatically prove that a website is honest, so check the domain carefully.\n\nUse unique passwords and a trusted password manager. Turn on multi-factor authentication where available. Never share an OTP, recovery code or password with someone who contacts you unexpectedly. Be careful with links that create urgency or promise prizes.\n\nKeep your operating system, browser and apps updated. Download software from official sources. On a shared computer, sign out and avoid saving passwords.\n\nPractice: Review the address bar of three websites and identify the exact domain name. Do not enter personal information on unfamiliar sites."],
          ["Files, Email and Online Documents","Files store information. Common formats include PDF for documents, JPG or PNG for images, DOCX for editable documents and XLSX for spreadsheets. Use clear file names and folders so you can find work later. Keep a backup of important files.\n\nEmail messages usually contain a recipient, subject and body. Write a specific subject, use a polite greeting and check attachments before sending. Treat unexpected attachments with caution, especially executable files.\n\nCloud documents can be shared with different permissions such as viewer or editor. Give the minimum access needed and avoid public links for private information.\n\nPractice: Create a folder for one course, save a clearly named PDF in it, and draft a short email with a useful subject line."],
          ["Privacy, Scams and Digital Footprints","Personal information includes details that can identify or contact a person. Share only what is necessary and understand an app's permissions. A digital footprint is the information about activity that may remain online, including posts, comments and shared files.\n\nCommon scam warning signs include unexpected requests for money, OTPs or passwords; fake support numbers; pressure to act immediately; and links that imitate official websites. Verify through a known official contact channel rather than replying to the suspicious message.\n\nIf an account may be compromised, use the official recovery process, change the password from a trusted device and review active sessions. Report suspicious activity to the relevant platform or official cybercrime channel.\n\nPractice: Make a personal online-safety checklist with five actions you can follow every week."]]},
        {courseId:"computer-basics",lessons:[
          ["Computer Hardware and Software","A computer is an electronic system that accepts input, processes data, stores information and produces output. Common input devices include a keyboard and mouse; output devices include a monitor and printer.\n\nThe CPU executes instructions. RAM is fast working memory used while programs run; its contents are generally temporary. Storage such as an SSD keeps files when power is off. The operating system manages hardware, files, applications and user interaction.\n\nSoftware includes the operating system and applications. A browser, text editor and media player are examples of applications. Hardware and software work together; one cannot replace the other.\n\nPractice: Identify the CPU, RAM, storage, monitor and input devices on a computer you can safely observe."],
          ["Operating Systems, Files and Applications","An operating system manages resources and provides a way to use a computer. Examples include Windows, macOS and Linux. Applications run on top of the operating system to perform tasks.\n\nA file has a name and often an extension such as .pdf, .jpg or .docx. A folder organises files. Use descriptive names, avoid deleting unfamiliar system files and keep important work backed up.\n\nInstall applications from trusted official sources. Close programs properly, restart when updates require it and avoid opening unexpected attachments.\n\nPractice: Create a folder, add a text file and a copy of a safe sample image, rename both clearly and locate them using search."],
          ["Networks and Troubleshooting Basics","A network connects devices so they can exchange data. Wi-Fi is a wireless networking method. A router connects local devices to a network and often to the internet. A browser uses network connections to request web pages from servers.\n\nBasic troubleshooting starts with observing the problem and changing one thing at a time. Check power and cables, confirm Wi-Fi is connected, restart the affected app, and read any error message. Do not open hardware or change advanced settings unless you understand the risk.\n\nKeep software updated and use reputable security tools. If a device becomes unusually hot, smells unusual or has damaged cables, stop using it and ask a qualified adult or technician for help.\n\nPractice: Write a simple checklist for what you would check when a website does not load."]]},
        {courseId:"communication-skills",lessons:[
          ["Clear Communication and Active Listening","Communication is the exchange of information, ideas and feelings. Clear communication uses words the listener can understand, a suitable pace and an organised message. Consider the listener's knowledge and the purpose of the conversation.\n\nActive listening means paying attention, not interrupting, asking relevant questions and summarising what you heard. If something is unclear, ask politely rather than guessing.\n\nUse respectful language even when you disagree. Focus on the idea, provide a reason and avoid personal attacks. Written communication should be concise, organised and checked before sending.\n\nPractice: Listen to a short explanation from a trusted learning source and write a three-sentence summary without adding assumptions."],
          ["Presentations and Explaining Ideas","A short presentation can follow this structure: opening, purpose, two or three key points, example and conclusion. Tell the audience what they will learn. Use simple transitions such as first, next and finally.\n\nSlides should support the speaker rather than contain every word. Use readable text, meaningful images and clear labels. Explain charts and diagrams instead of assuming the audience understands them.\n\nPractise aloud, time the presentation and prepare for likely questions. If you do not know an answer, say so honestly and explain how you would check it.\n\nPractice: Prepare a two-minute presentation about one topic you have studied. Include one example and one concluding takeaway."],
          ["Interview Preparation and Professional Etiquette","An interview is a structured conversation to understand a person's skills, experience and approach. Read the role or programme description, identify relevant examples and prepare thoughtful questions.\n\nUse a simple answer structure: situation, task, action and result. Describe what you personally did and what you learned. Do not invent experience or claim skills you do not have. It is fine to explain that you are a beginner and describe how you are learning.\n\nBe punctual, listen to the full question, answer clearly and thank the interviewer. Online interviews also require checking the meeting link, audio and surroundings in advance.\n\nPractice: Answer the question “Tell me about yourself” in 45–60 seconds, including your current learning, one strength and one goal."]
        ]}
      ];
      let created=0,existing=0;
      for(const course of curriculum){
        for(let i=0;i<course.lessons.length;i++){
          const [title,body]=course.lessons[i],id="starter_"+course.courseId+"_"+(i+1),ref=db.collection("courseLessons").doc(id),snap=await ref.get();
          if(snap.exists){existing++;continue;}
          await ref.create({courseId:course.courseId,title,body,section:"Starter module",order:i+1,estimatedMinutes:12,materials:[],published:true,seeded:true,updatedBy:uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
          created++;
        }
      }
      const examBank={
        "artificial-intelligence":[
          ["Which statement best describes Artificial Intelligence?",["A system that performs tasks such as recognising patterns or understanding language","A computer screen","A type of internet cable","A file extension"],0,"AI systems perform tasks that normally require pattern recognition, prediction or language processing."],
          ["What is an algorithm?",["A computer brand","A clear sequence of steps to solve a problem","A random guess","A storage device"],1,"An algorithm is a defined sequence of steps."],
          ["In supervised learning, training examples usually contain:",["Only pictures","No information","Inputs and labels or target answers","Only passwords"],2,"Supervised learning uses labelled examples to learn relationships."],
          ["Why keep test data separate from training data?",["To make files smaller","To hide errors","To increase screen brightness","To estimate performance on unseen examples"],3,"Separate test data helps measure how well a model generalises."],
          ["What is overfitting?",["Memorising training patterns but performing poorly on new data","A model learning nothing","A computer overheating","A secure backup"],0,"Overfitting means the model fits training data too closely and generalises poorly."],
          ["A neural network is commonly organised as:",["Folders only","Connected units arranged in layers","A keyboard layout","A network cable"],1,"Neural networks contain connected numerical units, commonly arranged in layers."],
          ["A language model can sometimes:",["Guarantee every answer is correct","Replace every teacher and source","Generate confident but incorrect information","Read private passwords safely"],2,"Language models can hallucinate, so important information must be checked."],
          ["Which data practice is responsible?",["Collect everything without reason","Publish private data","Use unlicensed data without checking","Use data with appropriate rights and protect personal information"],3,"Responsible AI requires lawful, consented data use and privacy safeguards."],
          ["What is inference in machine learning?",["Using a trained model to produce an output","Deleting a dataset","Installing a monitor","Writing a password"],0,"Inference is applying a trained model to new input."],
          ["What should a learner do with a high-impact AI answer?",["Trust it automatically","Verify it with reliable sources and qualified people","Share passwords with it","Assume it is always unbiased"],1,"AI outputs need human verification, especially for important decisions."]
        ],
        "python-programming":[
          ["Which function displays output in Python?",["input()","type()","print()","range()"],2,"print() displays values."],
          ["Which is a valid Python string?",["'StudyMeld'","StudyMeld","[StudyMeld]","=StudyMeld"],0,"Strings are text values written inside quotes."],
          ["Which keyword defines a function?",["class","def","return","import"],1,"The def keyword starts a function definition."],
          ["What type does input() return by default?",["int","bool","float","str"],3,"input() returns text, which can be converted when needed."],
          ["Which operator checks equality?",["==","=","!=","**"],0,"== compares values; = assigns a value."],
          ["Which statement chooses between conditions?",["for","while","if","print"],2,"if runs a block when its condition is true."],
          ["Which loop is commonly used to iterate over a list?",["try","for","def","with"],1,"A for loop iterates over items in a sequence."],
          ["Which collection stores ordered items and can be changed?",["tuple","string","integer","list"],3,"Lists are ordered and mutable."],
          ["How do you access a dictionary value by key?",["data[key]","data.key() only","data( key )","key.data"],0,"Square brackets retrieve a dictionary value by key."],
          ["What is a common first debugging step?",["Delete the whole project","Ignore the error","Read the traceback and inspect the indicated line","Reinstall the operating system"],2,"Tracebacks help locate the line and type of failure."]
        ],
        "html-css":[
          ["What is HTML mainly used for?",["Page structure and meaning","Database backups","Network routing","Image compression"],0,"HTML describes the structure and meaning of web content."],
          ["Which element represents the main page content?",["<footer>","<main>","<title>","<meta>"],1,"The main element identifies the dominant content of a document."],
          ["Why should informative images have alt text?",["To change their file size","To add animation","To provide a text alternative","To hide the image"],2,"Alt text communicates image information to users who cannot see it."],
          ["A CSS rule contains:",["A selector and declarations","Only a paragraph","A database table","A browser password"],0,"CSS rules pair selectors with property-value declarations."],
          ["Which selector targets a class named card?",["#card","card()",".card","*card"],2,"A dot selects a class in CSS."],
          ["Which parts are in the CSS box model?",["CPU, RAM, SSD","Header, body, footer","Rows and columns only","Content, padding, border and margin"],3,"The box model describes content, padding, border and margin."],
          ["Flexbox is especially useful for:",["One-dimensional layout","Encrypting files","Storing passwords","Writing HTML tags"],0,"Flexbox arranges items along a row or column."],
          ["CSS Grid is designed for:",["Audio playback","Two-dimensional row and column layouts","Database authentication","Image alt text"],1,"Grid supports layouts with rows and columns."],
          ["What helps a page adapt to different screen widths?",["Only fixed pixel widths","Removing all text","Flexible layouts and media queries","Using images as buttons"],2,"Responsive design uses flexible sizing and breakpoints."],
          ["What should be associated with a form control?",["A random colour","An empty heading","A decorative icon only","A meaningful label"],3,"Labels make form controls easier to understand and access."]
        ],
        "javascript":[
          ["Which declaration cannot be reassigned?",["const","let","var","function"],0,"const prevents reassignment of the binding."],
          ["Which comparison is strict equality?",["=","===","==","!=="],1,"=== compares without automatic type coercion."],
          ["What does DOM stand for?",["Data Output Method","Digital Object Memory","Document Object Model","Document Order Map"],2,"The DOM represents a web document as objects."],
          ["What does querySelector() return?",["The first element matching a CSS selector","Every image file","A server password","A new browser tab"],0,"querySelector finds the first matching element."],
          ["Which method attaches an event handler?",["innerHTML","parseInt","JSON.stringify","addEventListener"],3,"addEventListener registers a handler for an event."],
          ["What does preventDefault() do in a form submit handler?",["Stops the default browser action","Deletes the form","Signs the user out","Encrypts the database"],0,"It prevents the default action, allowing custom handling."],
          ["After fetch(), what should code check?",["Only the URL colour","response.ok or the HTTP status","The screen size","The user's name"],1,"fetch may resolve even for HTTP errors, so check response.ok."],
          ["Why is server-side validation still needed?",["Browser validation is always disabled","It makes the page colourful","Client input can be changed or bypassed","It removes the need for authentication"],2,"Clients are untrusted; the server must validate requests."],
          ["What does await do inside an async function?",["Deletes a promise","Creates a CSS rule","Stops all browser networking","Waits for a promise to settle and gives its result"],3,"await makes asynchronous code easier to read."],
          ["Where should private API keys be stored?",["On a trusted server, not in public browser code","In a public HTML file","Inside a button label","In a public GitHub repository"],0,"Browser code is visible to users; private keys belong on a secure server."]
        ],
        "law-awareness":[
          ["What is the Constitution of India?",["A private company policy","The supreme legal framework of India","A school timetable","A local newspaper"],1,"The Constitution establishes India's legal and governmental framework."],
          ["Which values appear in the Preamble?",["Speed and profit only","Secrecy and privilege","Justice, liberty, equality and fraternity","Competition and advertising"],2,"These are among the values expressed in the Preamble."],
          ["Fundamental Rights are mainly contained in:",["Part III","Part V only","Part IX only","The schedules only"],0,"Part III of the Constitution contains Fundamental Rights."],
          ["Directive Principles are mainly in:",["Part I","Part II","Part III","Part IV"],3,"Part IV contains the Directive Principles of State Policy."],
          ["Fundamental Duties are described in:",["Part II","Part IVA","Part VI","Part X"],1,"Part IVA contains Fundamental Duties."],
          ["Which is a primary source for central Indian Acts?",["An anonymous social post","A forwarded screenshot","India Code","An unverified message"],2,"India Code is an official source for central legislation."],
          ["Why check the date and amendments of a law?",["Laws and procedures can change","Older screenshots are always current","Dates do not matter","Headlines are complete laws"],0,"Current status and commencement matter when reading legislation."],
          ["Does a general learning course provide legal advice for an individual case?",["Yes, automatically","Only from a quiz score","Always replaces a lawyer","No, seek a qualified lawyer for case-specific advice"],3,"Educational awareness is not a substitute for legal advice."],
          ["What should you do with an unexpected OTP request?",["Share it to verify identity","Never share it; verify through an official channel","Post it publicly","Send it to an unknown caller"],1,"OTP codes should not be shared with callers or messages."],
          ["Are Fundamental Rights without any lawful limits?",["Yes, in every situation","Only for adults","No, their scope and limits depend on constitutional and legal rules","They are optional"],2,"Rights are protected, but their application can involve lawful restrictions."]
        ],
        "spoken-english":[
          ["Which is a complete simple sentence?",["I read books.","Read books I.","Books read I am.","I books reading."],0,"Subject-verb-object is a common clear sentence pattern."],
          ["Choose the correct sentence:",["She are ready.","She is ready.","She am ready.","She be ready."],1,"Use is with she in the present tense of be."],
          ["Which question is correct?",["Where you does study?","Where does you study?","Where do you study?","Where studying you?"],2,"Use do with you in a simple present question."],
          ["Which sentence is present continuous?",["I study yesterday.","I studies now.","I studied now.","I am studying now."],3,"Present continuous uses am/is/are plus an -ing verb."],
          ["Which sentence describes a completed past action?",["I practised yesterday.","I practise tomorrow.","I am practise now.","I practising every day."],0,"Practised is the simple past form."],
          ["Which article fits: “I saw ___ elephant”?",["a","an","the always","no article"],1,"Use an before a vowel sound in this singular countable noun phrase."],
          ["What is a polite clarification phrase?",["Speak faster!","That is wrong.","Could you repeat that, please?","I refuse to listen."],2,"This phrase politely asks someone to repeat information."],
          ["Which phrase helps organise a presentation?",["Whatever","No idea","Anyway","First, next and finally"],3,"Signposting phrases help listeners follow the structure."],
          ["What is the main goal of pronunciation practice?",["Clear, understandable communication","Copying one accent perfectly","Speaking as fast as possible","Avoiding all conversation"],0,"Understandability matters more than imitating a particular accent."],
          ["What is a useful way to build speaking confidence?",["Never practise aloud","Regular low-pressure speaking practice","Memorise without understanding","Avoid feedback"],1,"Consistent practice and small improvements build confidence."]
        ],
        "digital-literacy":[
          ["What does HTTPS provide?",["A guarantee that a site is honest","A free certificate","An encrypted connection to the site","A virus scan"],2,"HTTPS encrypts the connection but does not prove the site is trustworthy."],
          ["What is a domain name?",["The address identifying a website","A keyboard shortcut","A file password","A type of printer"],0,"The domain identifies the website's internet address."],
          ["What does multi-factor authentication add?",["A larger screen","An additional verification factor","More advertisements","A public password"],1,"MFA adds another check beyond the password."],
          ["Should you share an OTP with an unexpected caller?",["Yes, if they sound official","Only at night","Post it online","No, never share it"],3,"An OTP is a security code and should remain private."],
          ["Why install software updates?",["They can fix security issues and bugs","They always delete files","They reveal passwords","They disable all apps"],0,"Updates often include security fixes and improvements."],
          ["Which format is commonly used for portable documents?",[".exe",".pdf",".mp3",".zip only"],1,"PDF is widely used for sharing documents."],
          ["What is a useful email subject line?",["Hello","Urgent!!!","Specific and related to the message","A blank line"],2,"A clear subject helps the recipient understand the message."],
          ["What does least-privilege sharing mean?",["Give everyone editor access","Make every file public","Share passwords with a group","Give only the access needed"],3,"Only the minimum necessary permissions should be granted."],
          ["What is a digital footprint?",["Information about activity that may remain online","A shoe measurement","A computer cable","A printer setting"],0,"Posts, comments and shared files can contribute to a digital footprint."],
          ["How should you verify a government service website?",["Trust any logo","Check the exact official domain and department","Follow a random message link","Share OTP with an agent"],1,"Verify the official domain and department before entering information."]
        ],
        "computer-basics":[
          ["What does the CPU do?",["Displays images only","Stores files permanently","Executes instructions","Connects Wi-Fi only"],2,"The CPU executes program instructions."],
          ["What is RAM mainly used for?",["Temporary working memory while programs run","Permanent archive only","Printing pages","Internet naming"],0,"RAM holds data and instructions currently in use."],
          ["Which storage usually keeps data when power is off?",["CPU cache only","SSD","Keyboard","Monitor"],1,"An SSD is non-volatile storage."],
          ["What is an operating system?",["A web page","A keyboard layout","A photo format","Software that manages hardware and applications"],3,"The OS manages system resources and provides user interaction."],
          ["Which is an input device?",["Keyboard","Monitor","Speaker","Projector"],0,"A keyboard sends input to a computer."],
          ["Which is an output device?",["Mouse","Monitor","Microphone","Scanner"],1,"A monitor displays output."],
          ["What does a file extension often indicate?",["The user's age","The computer brand","The file type or format","The internet speed"],2,"Extensions such as .pdf and .jpg indicate common file formats."],
          ["Why back up important files?",["To make the computer heavier","To slow down the system","To remove all folders","To recover information if the original is lost or damaged"],3,"Backups provide another copy if the original is unavailable."],
          ["What is Wi-Fi?",["A wireless networking technology","A type of CPU","A file extension","A word processor"],0,"Wi-Fi connects devices to a network wirelessly."],
          ["What is a sensible first troubleshooting step?",["Change many settings at once","Observe the error and check basic power or connection","Delete system files","Open the device casing"],1,"Start with simple checks and change one thing at a time."]
        ],
        "communication-skills":[
          ["What is active listening?",["Planning your reply while ignoring others","Interrupting often","Paying attention and checking understanding","Changing the subject"],2,"Active listening includes attention, questions and summarising."],
          ["A clear presentation usually includes:",["Opening, key points, example and conclusion","Only a long title","Unrelated facts","No conclusion"],0,"A simple structure helps the audience follow the message."],
          ["How should you disagree respectfully?",["Attack the person","Focus on the idea and give a reason","Shout louder","Ignore the question"],1,"Respectful disagreement addresses the idea rather than the person."],
          ["What should slides do?",["Contain every word spoken","Use tiny text","Replace the speaker","Support the explanation with readable information"],3,"Slides should support, not replace, the speaker."],
          ["What does STAR stand for in interview answers?",["Situation, Task, Action, Result","Stop, Talk, Ask, Repeat","Study, Test, Answer, Read","Start, Time, Aim, Review"],0,"STAR is a structure for explaining an example."],
          ["Should you invent experience in an interview?",["Yes, to impress","Only for easy questions","No, describe your real skills and learning honestly","Always claim expert level"],2,"Honest examples are more credible and safer."],
          ["What is good interview etiquette?",["Arrive very late","Listen fully and be punctual","Interrupt every answer","Ignore the role description"],1,"Punctuality and attentive listening show respect."],
          ["What should you do when a question is unclear?",["Guess wildly","Ignore it","End the interview","Ask politely for clarification"],3,"Clarifying helps you answer the actual question."],
          ["What makes written communication effective?",["Clear, concise and organised wording","Very long unrelated paragraphs","All capital letters","No subject line"],0,"Concise, organised writing is easier to understand."],
          ["What is a good response when you do not know an answer?",["Make up a fact","Blame the interviewer","Say honestly that you would check a reliable source","Change the subject"],2,"Honesty and a plan to verify are better than guessing."]
        ]
      };
      examBank["artificial-intelligence"].push(
        ["What is a model's training set used for?",["To learn patterns from examples","To publish passwords","To replace the test set","To store browser history"],0,"The training set provides examples from which model parameters are learned."],
        ["Which action supports fairness?",["Ignore errors for some groups","Evaluate performance across relevant groups","Hide model limitations","Collect unnecessary personal data"],1,"Fairness checks look for uneven performance and harmful outcomes."]
      );
      examBank["python-programming"].push(
        ["Which statement repeats while a condition is true?",["if","def","while","return"],2,"A while loop continues while its condition evaluates to true."],
        ["What does return do in a function?",["Prints the whole program","Creates a comment","Installs Python","Sends a result back to the caller"],3,"return passes a value from the function to its caller."]
      );
      examBank["html-css"].push(
        ["Which HTML element creates a hyperlink?",["<a>","<img>","<p>","<table>"],0,"The anchor element creates a link using its href attribute."],
        ["What is a media query used for?",["To play audio","To apply styles based on device or viewport conditions","To store data","To create a database"],1,"Media queries support responsive styling at different conditions."]
      );
      examBank["javascript"].push(
        ["Which property safely sets plain text on an element?",["innerHTML","outerHTML","textContent","styleText"],2,"textContent inserts text without parsing it as HTML."],
        ["What does JSON.parse() do?",["Converts an object to a URL","Deletes JSON","Creates a promise","Parses a JSON string into a JavaScript value"],3,"JSON.parse reads a valid JSON string into a JavaScript value."]
      );
      examBank["law-awareness"].push(
        ["Where are official Gazette notifications published?",["The e-Gazette","A random social feed","A private chat group","An advertisement"],0,"The e-Gazette is an official source for government notifications."],
        ["What should you do if a legal rule seems unclear?",["Rely on a forwarded message","Check current primary sources and consult a qualified lawyer if needed","Assume the oldest PDF is current","Guess the meaning"],1,"Current primary sources and qualified advice are safer than guesses."]
      );
      examBank["spoken-english"].push(
        ["Choose the correct past-tense sentence:",["I go yesterday.","I going yesterday.","I went yesterday.","I goes yesterday."],2,"Went is the simple past form of go."],
        ["Which response politely asks for time to think?",["Answer now!","I don't care.","Never mind.","Let me think for a moment, please."],3,"This phrase politely signals that you need a short moment."]
      );
      examBank["digital-literacy"].push(
        ["What should you do before opening an unexpected attachment?",["Verify the sender and whether the file is expected","Open it immediately","Forward it to everyone","Disable security tools"],0,"Unexpected attachments can be unsafe; verify them first."],
        ["What is a safe approach to cloud sharing?",["Make every document public","Grant only the permissions the recipient needs","Share your password","Use the same link for all private files"],1,"Least-privilege access reduces unnecessary exposure."]
      );
      examBank["computer-basics"].push(
        ["Which device captures sound as input?",["Monitor","Printer","Microphone","Speaker"],2,"A microphone captures audio input."],
        ["What is a sensible way to handle a damaged power cable?",["Keep using it","Repair it while plugged in","Hide the damage","Stop using it and ask a qualified adult or technician"],3,"Damaged electrical equipment should not be used."]
      );
      examBank["communication-skills"].push(
        ["What should you do if you do not know an interview answer?",["Be honest and explain how you would find out","Invent an answer","Blame someone else","Ignore the interviewer"],0,"Honesty and a verification plan are better than inventing facts."],
        ["Why summarise what someone said?",["To interrupt them","To check understanding","To change the topic","To avoid listening"],1,"A summary confirms that you understood the speaker."]
      );
      let examsCreated=0,examsExisting=0;
      for(const [courseId,items] of Object.entries(examBank)){
        const ref=db.collection("courseExams").doc(courseId),snap=await ref.get();
        if(snap.exists){examsExisting++;continue;}
        const questions=items.map(([text,options,answer,explanation])=>({text,options,answer,explanation}));
        await ref.create({courseId,title:"Starter Course Final Assessment",questions,status:"published",publishedBy:uid,publishedAt:FieldValue.serverTimestamp(),createdAt:FieldValue.serverTimestamp()});
        examsCreated++;
      }
      await recordAdminActivity(uid,"seed","courseCurriculum","starter",{created,existing});
      return {created,existing,total:created+existing,examsCreated,examsExisting};
    }
    case "seedAIAcademyCurriculum": {
      await requireAdmin(req);
      let created=0,existing=0,projectsCreated=0,assessmentsCreated=0;
      for(const batch of aiAcademyCurriculum){
        const snap=await db.collection("courseLessons").where("courseId","==",batch.id).get();
        const existingOrders=new Set(snap.docs.filter(doc=>doc.data().published===true).map(doc=>Number(doc.data().order)));
        for(const lesson of batch.lessons){
          if(existingOrders.has(lesson.order)){existing++;continue;}
          const ref=db.collection("courseLessons").doc();
          await ref.create({courseId:batch.id,title:lesson.title,body:lesson.body,section:lesson.section,order:lesson.order,estimatedMinutes:lesson.minutes,revisionNotes:lesson.revisionNotes||[],materials:[],published:true,source:"studymeld-ai-academy-v1",updatedBy:uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
          created++;
        }
        const projectRef=db.doc("courseProjects/"+batch.id),projectSnap=await projectRef.get();
        if(!projectSnap.exists){await projectRef.create({courseId:batch.id,...batch.project,status:"published",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});projectsCreated++;}
        const assessmentRef=db.doc("courseModuleAssessments/"+batch.id),assessmentSnap=await assessmentRef.get();
        if(!assessmentSnap.exists){await assessmentRef.create({courseId:batch.id,questions:batch.assessment,status:"published",createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});assessmentsCreated++;}
      }
      await recordAdminActivity(uid,"seed","aiAcademyCurriculum","v1",{created,existing,projectsCreated,assessmentsCreated});
      return {created,existing,total:created+existing,projectsCreated,assessmentsCreated,batches:aiAcademyCurriculum.length};
    }
    case "getCourseLessons": {
      const courseId=String(d.courseId||"").trim();
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(courseId))fail("not-found","Course नहीं मिला।");
      const enrollment=await db.doc("courseEnrollments/"+uid+"_"+courseId).get();
      if(!enrollment.exists)fail("failed-precondition","पहले course में enrol करें।");
      const isSchoolBatch=/^class-(?:[6-9]|1[0-2])$/.test(courseId);
      if(isSchoolBatch)await ensureSchoolCurriculum(courseId,uid);else await ensureAIAcademyCurriculum(courseId,uid);
      const selectedSubjects=new Set(Array.isArray(enrollment.data().profile?.subjects)?enrollment.data().profile.subjects:[]);
      const snap=await db.collection("courseLessons").where("courseId","==",courseId).get();
      const visibleDocs=snap.docs.filter(x=>x.data().published===true&&(!isSchoolBatch||!selectedSubjects.size||selectedSubjects.has(x.data().section))).sort((a,b)=>(Number(a.data().order)||0)-(Number(b.data().order)||0));
      const visibleIds=new Set(visibleDocs.map(x=>x.id));
      const lessons=[];
      for(const doc of visibleDocs){
        const item=doc.data(),materials=[];
        for(const file of (Array.isArray(item.materials)?item.materials:[])){
          let url="";
          if(file.storagePath){try{url=await signedStorageUrl(file.storagePath,1800)}catch(error){console.error("Course material signing failed:",error.message)}}
          else if(String(file.url||"").startsWith("https://"))url=String(file.url);
          materials.push({title:String(file.title||"Study material"),type:file.type==="image"?"image":"pdf",url});
        }
        lessons.push({id:doc.id,title:item.title,section:item.section||"Course lessons",order:item.order||0,body:item.body||"",revisionNotes:Array.isArray(item.revisionNotes)?item.revisionNotes:[],estimatedMinutes:item.estimatedMinutes||10,materials});
      }
      const progress=await db.collection("courseLessonProgress").where("uid","==",uid).get();
      const [projectSnap,assessmentSnap,examSnap]=await Promise.all([db.doc("courseProjects/"+courseId).get(),db.doc("courseModuleAssessments/"+courseId).get(),db.doc("courseExams/"+courseId).get()]);
      const project=projectSnap.exists&&projectSnap.data().status==="published"?projectSnap.data():null;
      const assessment=assessmentSnap.exists&&assessmentSnap.data().status==="published"?(assessmentSnap.data().questions||[]).filter(q=>!isSchoolBatch||!selectedSubjects.size||selectedSubjects.has(q.section)).map((q,index)=>({id:String(index),question:q.question,options:q.options})): [];
      const hasFinalExam=examSnap.exists&&examSnap.data().status==="published"&&(examSnap.data().questions||[]).length===50;
      return {lessons,completedLessonIds:progress.docs.filter(x=>x.data().courseId===courseId&&x.data().completed===true&&visibleIds.has(x.data().lessonId)).map(x=>x.data().lessonId),project,assessment,hasFinalExam};
    }
    case "getCourseCatalogAdmin": {
      await requireAdmin(req);
      const snap=await db.collection("courseCatalog").get();
      const courses=[];
      for(const doc of snap.docs){
        const item={id:doc.id,...doc.data()};
        if(item.coverStoragePath){try{item.coverUrl=await signedStorageUrl(item.coverStoragePath,900)}catch(error){console.error("Admin cover signing failed:",error.message)}}
        courses.push(item);
      }
      return {courses};
    }
    case "saveCourseCatalog": {
      await requireAdmin(req);
      const id=String(d.id||"").trim();
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(id))fail("invalid-argument","Unknown course or batch.");
      const title=String(d.title||"").trim().slice(0,100);
      const description=String(d.description||"").trim().slice(0,500);
      const category=String(d.category||"").trim().slice(0,60);
      const level=String(d.level||"Beginner").trim().slice(0,40);
      const duration=String(d.duration||"Self-paced").trim().slice(0,60);
      const skills=Array.isArray(d.skills)?d.skills.slice(0,8).map(x=>String(x).trim().slice(0,40)).filter(Boolean):[];
      const includes=Array.isArray(d.includes)?d.includes.slice(0,12).map(x=>String(x).trim().slice(0,120)).filter(Boolean):[];
      const startDate=String(d.startDate||"").trim().slice(0,10),endDate=String(d.endDate||"").trim().slice(0,10);
      const coverStoragePath=String(d.coverStoragePath||"").trim().slice(0,300);
      if(title.length<3||description.length<20||!category)fail("invalid-argument","Title, category and a clear description are required.");
      if(coverStoragePath&&!coverStoragePath.startsWith("course-covers/"))fail("invalid-argument","Invalid course cover storage path.");
      if((startDate&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(startDate))||(endDate&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(endDate)))fail("invalid-argument","Batch dates must use YYYY-MM-DD.");
      if(startDate&&endDate&&endDate<startDate)fail("invalid-argument","Batch end date cannot be before its start date.");
      const visible=d.visible!==false;
      await db.doc("courseCatalog/"+id).set({title,description,category,level,duration,skills,includes,startDate,endDate,coverStoragePath,visible,updatedBy:uid,updatedAt:FieldValue.serverTimestamp()},{merge:true});
      await recordAdminActivity(uid,"update","courseCatalog",id,{title,visible});
      return {saved:true,id};
    }
    case "publishCourseLesson": {
      await requireAdmin(req);
      const courseId=String(d.courseId||"").trim(),title=String(d.title||"").trim().slice(0,160),body=String(d.body||"").trim().slice(0,30000);
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(courseId)||title.length<3||body.length<30)fail("invalid-argument","Course, lesson title और कम-से-कम 30 characters का lesson text जरूरी है।");
      const materials=Array.isArray(d.materials)?d.materials.slice(0,8).map(x=>({title:String(x.title||"Study material").slice(0,120),type:x.type==="image"?"image":"pdf",storagePath:String(x.storagePath||"").slice(0,300),url:String(x.url||"").slice(0,1000)})):[];
      if(materials.some(x=>(x.storagePath&&!x.storagePath.startsWith("course-materials/"))||(!x.storagePath&&!x.url.startsWith("https://"))))fail("invalid-argument","हर PDF/image के लिए valid uploaded file या HTTPS URL जरूरी है।");
      const order=Math.max(1,Math.min(10000,Number(d.order)||1));
      const requestedId=String(d.id||"").trim();
      if(requestedId&&!/^[A-Za-z0-9_-]{10,100}$/.test(requestedId))fail("invalid-argument","Lesson ID format is not valid.");
      const ref=requestedId?db.collection("courseLessons").doc(requestedId):db.collection("courseLessons").doc();
      await ref.set({courseId,title,body,section:String(d.section||"Course lessons").slice(0,100),order,estimatedMinutes:Math.max(1,Math.min(240,Number(d.estimatedMinutes)||10)),materials,published:true,updatedBy:uid,updatedAt:FieldValue.serverTimestamp(),createdAt:FieldValue.serverTimestamp()},{merge:true});
      await recordAdminActivity(uid,"publish","courseLesson",ref.id,{courseId,title});
      return {id:ref.id,published:true};
    }
    case "updateCourseLessonProgress": {
      const courseId=String(d.courseId||"").trim(),lessonId=String(d.lessonId||"").trim(),completed=d.completed===true;
      const enrollment=await db.doc("courseEnrollments/"+uid+"_"+courseId).get();
      if(!enrollment.exists)fail("failed-precondition","पहले course में enrol करें।");
      const lesson=await db.doc("courseLessons/"+lessonId).get();
      if(!lesson.exists||lesson.data().courseId!==courseId||lesson.data().published!==true)fail("not-found","Published lesson नहीं मिला।");
      const isSchoolBatch=/^class-(?:[6-9]|1[0-2])$/.test(courseId);
      const selectedSubjects=new Set(Array.isArray(enrollment.data().profile?.subjects)?enrollment.data().profile.subjects:[]);
      if(isSchoolBatch&&selectedSubjects.size&&!selectedSubjects.has(lesson.data().section))fail("permission-denied","यह lesson आपके चुने हुए subjects में शामिल नहीं है।");
      if(completed){
        const [courseLessons,progressSnap]=await Promise.all([db.collection("courseLessons").where("courseId","==",courseId).get(),db.collection("courseLessonProgress").where("uid","==",uid).get()]);
        const ordered=courseLessons.docs.filter(x=>x.data().published===true&&(!isSchoolBatch||!selectedSubjects.size||selectedSubjects.has(x.data().section))).sort((a,b)=>(Number(a.data().order)||0)-(Number(b.data().order)||0));
        const currentIndex=ordered.findIndex(x=>x.id===lessonId);
        const completedIds=new Set(progressSnap.docs.filter(x=>x.data().courseId===courseId&&x.data().completed===true).map(x=>x.data().lessonId));
        if(currentIndex>0&&ordered.slice(0,currentIndex).some(x=>!completedIds.has(x.id)))fail("failed-precondition","Core lessons को तय क्रम में पूरा करें। पहले पिछला lesson complete करें।");
      }
      const ref=db.doc("courseLessonProgress/"+uid+"_"+courseId+"_"+lessonId);
      await ref.set({uid,courseId,lessonId,completed,updatedAt:FieldValue.serverTimestamp()},{merge:true});
      return {updated:true,completed};
    }
    case "submitCourseModuleAssessment": {
      const courseId=String(d.courseId||"").trim(),answers=Array.isArray(d.answers)?d.answers:[];
      const enrollment=await db.doc("courseEnrollments/"+uid+"_"+courseId).get();
      if(!enrollment.exists)fail("failed-precondition","पहले course में enrol करें।");
      const [lessonsSnap,progressSnap,assessmentSnap]=await Promise.all([
        db.collection("courseLessons").where("courseId","==",courseId).get(),
        db.collection("courseLessonProgress").where("uid","==",uid).get(),
        db.doc("courseModuleAssessments/"+courseId).get()
      ]);
      if(!assessmentSnap.exists||assessmentSnap.data().status!=="published")fail("failed-precondition","Module assessment अभी उपलब्ध नहीं है।");
      const isSchoolBatch=/^class-(?:[6-9]|1[0-2])$/.test(courseId);
      const selectedSubjects=new Set(Array.isArray(enrollment.data().profile?.subjects)?enrollment.data().profile.subjects:[]);
      const published=lessonsSnap.docs.filter(x=>x.data().published===true&&(!isSchoolBatch||!selectedSubjects.size||selectedSubjects.has(x.data().section)));
      const completed=new Set(progressSnap.docs.filter(x=>x.data().courseId===courseId&&x.data().completed===true).map(x=>x.data().lessonId));
      if(!published.length||published.some(x=>!completed.has(x.id)))fail("failed-precondition","Assessment से पहले सभी चुने हुए subjects के core lessons complete करें।");
      const questions=(assessmentSnap.data().questions||[]).filter(q=>!isSchoolBatch||!selectedSubjects.size||selectedSubjects.has(q.section));
      if(answers.length!==questions.length||answers.some(x=>!Number.isInteger(Number(x))||Number(x)<0||Number(x)>3))fail("invalid-argument","हर assessment question का valid answer चुनें।");
      const correct=questions.reduce((n,q,i)=>n+(Number(answers[i])===Number(q.answer)?1:0),0);
      const result={uid,courseId,correct,total:questions.length,percentage:Math.round(correct/questions.length*100),submittedAt:FieldValue.serverTimestamp()};
      await db.collection("courseModuleAssessmentAttempts").add(result);
      return {correct,total:questions.length,percentage:result.percentage,passed:result.percentage>=60,explanations:questions.map((q,i)=>({correct:Number(answers[i])===Number(q.answer),answer:q.answer,explanation:q.explanation}))};
    }
    case "getCourseExam": {
      const courseId=String(d.courseId||"").trim();
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(courseId))fail("not-found","Course नहीं मिला।");
      const enrollment=await db.doc("courseEnrollments/"+uid+"_"+courseId).get();
      if(!enrollment.exists)fail("failed-precondition","पहले course में enroll करें।");
      const exam=await db.doc("courseExams/"+courseId).get();
      if(!exam.exists||exam.data().status!=="published")fail("failed-precondition","इस course का final test अभी publish नहीं हुआ है।");
      const data=exam.data(),attempts=Number(enrollment.data().attempts||0);
      if((data.questions||[]).length!==50)fail("failed-precondition","इस course का 50-question final test अभी publish नहीं हुआ है।");
      let startedAt=enrollment.data().examStartedAt;
      if(Number(enrollment.data().examStartedAttempt||0)!==attempts+1||!startedAt){startedAt=Timestamp.now();await enrollment.ref.update({examStartedAt:startedAt,examStartedAttempt:attempts+1});}
      const startedDate=startedAt?.toDate?startedAt.toDate():new Date(startedAt);
      return {courseId,title:data.title||courseId,questions:(data.questions||[]).map((q,index)=>({id:String(index),text:q.text,options:q.options,difficulty:q.difficulty||"medium"})),attempts,remainingAttempts:Math.max(0,2-attempts),passed:!!enrollment.data().passed,durationMinutes:60,expiresAt:new Date(startedDate.getTime()+60*60*1000).toISOString()};
    }
    case "publishCourseExam": {
      await requireAdmin(req);
      const courseId=String(d.courseId||"").trim(),questions=Array.isArray(d.questions)?d.questions:[];
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(courseId)||questions.length!==50)fail("invalid-argument","हर course final test में ठीक 50 questions जरूरी हैं।");
      const clean=questions.map((q,i)=>({text:String(q.text||"").trim().slice(0,1500),options:Array.isArray(q.options)?q.options.slice(0,4).map(x=>String(x||"").trim().slice(0,300)):[],answer:Number(q.answer),explanation:String(q.explanation||"").trim().slice(0,1200),difficulty:["easy","medium","hard"].includes(q.difficulty)?q.difficulty:"medium"}));
      const difficultyCounts=clean.reduce((counts,q)=>(counts[q.difficulty]=(counts[q.difficulty]||0)+1,counts),{});
      if(clean.some(q=>!q.text||q.options.length!==4||q.options.some(x=>!x)||!Number.isInteger(q.answer)||q.answer<0||q.answer>3)||!["easy","medium","hard"].every(level=>difficultyCounts[level]>0))fail("invalid-argument","50 सवालों में चार options, सही answer और Easy, Medium, Hard तीनों स्तर जरूरी हैं।");
      await db.doc("courseExams/"+courseId).set({courseId,title:String(d.title||"Course Final Assessment").trim().slice(0,120),questions:clean,status:"published",publishedBy:uid,publishedAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
      await recordAdminActivity(uid,"publish","courseExam",courseId,{questionCount:clean.length});
      return {published:true,questionCount:clean.length};
    }
    case "submitCourseExam": {
      if(await roleOf(uid)!=="student")fail("permission-denied","केवल Student course test दे सकता है।");
      const courseId=String(d.courseId||"").trim(),answers=Array.isArray(d.answers)?d.answers:[];
      const allowed=new Set(["artificial-intelligence","python-programming","html-css","javascript","law-awareness","spoken-english","digital-literacy","computer-basics","communication-skills","prompt-engineering","ai-workflow-automation","ai-content-media","api-integration-agents","rag-systems","python-ai-data","fine-tuning-models","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops-deployment","class-6","class-7","class-8","class-9","class-10","class-11","class-12"]);
      if(!allowed.has(courseId))fail("not-found","Course नहीं मिला।");
      const enrollmentRef=db.doc("courseEnrollments/"+uid+"_"+courseId),examRef=db.doc("courseExams/"+courseId);
      const [enrollmentSnap,examSnap]=await Promise.all([enrollmentRef.get(),examRef.get()]);
      if(!enrollmentSnap.exists)fail("failed-precondition","पहले course में enroll करें।");
      if(!examSnap.exists||examSnap.data().status!=="published")fail("failed-precondition","Final test अभी उपलब्ध नहीं है।");
      const enrollment=enrollmentSnap.data(),exam=examSnap.data(),questions=exam.questions||[];
      if(questions.length!==50)fail("failed-precondition","Final test में ठीक 50 questions उपलब्ध नहीं हैं।");
      const startedAt=enrollment.examStartedAt?.toDate?enrollment.examStartedAt.toDate():null;
      if(Number(enrollment.examStartedAttempt||0)!==Number(enrollment.attempts||0)+1||!startedAt)fail("failed-precondition","Test timer शुरू नहीं हुआ। Test को दोबारा खोलें।");
      const timeExpired=Date.now()>startedAt.getTime()+60*60*1000+5000;
      if(timeExpired)answers.fill(-1);
      if(enrollment.passed)fail("already-exists","आप इस course में पहले ही pass हो चुके हैं।");
      if(Number(enrollment.attempts||0)>=2)fail("resource-exhausted","दोनों attempts पूरे हो चुके हैं।");
      if(answers.length!==questions.length||answers.some(x=>!Number.isInteger(Number(x))||Number(x)<-1||Number(x)>3))fail("invalid-argument","हर सवाल का valid option चुनें या समय समाप्त होने पर खाली छोड़ें।");
      const correct=questions.reduce((sum,q,i)=>sum+(Number(answers[i])===Number(q.answer)?1:0),0);
      const percentage=Math.round(correct/questions.length*10000)/100;
      const attempt=Number(enrollment.attempts||0)+1,passed=percentage>=75;
      const result={attempt,correct,total:questions.length,percentage,passed,completedAt:FieldValue.serverTimestamp()};
      let certificatePendingReview=false;
      await db.runTransaction(async tx=>{
        const latest=await tx.get(enrollmentRef);
        if(!latest.exists||latest.data().passed||Number(latest.data().attempts||0)>=2)fail("resource-exhausted","इस course के attempts पूरे हो चुके हैं।");
        const certRef=db.collection("courseCertificates").doc(uid+"_"+courseId);
        const certSnap=await tx.get(certRef);
        const latestAttempt=Number(latest.data().attempts||0)+1;
        result.attempt=latestAttempt;
        tx.update(enrollmentRef,{attempts:latestAttempt,passed,latestResult:result,updatedAt:FieldValue.serverTimestamp()});
        if(passed&&!certSnap.exists){
          const learnerProfile=latest.data().profile||{};
          tx.create(certRef,{courseId,studentName:learnerProfile.fullName||learnerProfile.displayName||"StudyMeld Learner",fatherName:learnerProfile.fatherName||"",score:percentage,uid,profile:learnerProfile,status:"pending_review",submittedAt:FieldValue.serverTimestamp(),attempt:latestAttempt,createdAt:FieldValue.serverTimestamp()});
          certificatePendingReview=true;
        }else if(passed&&certSnap.exists&&certSnap.data().status==="pending_review")certificatePendingReview=true;
      });
      return { ...result,certificate:null,certificatePendingReview };
    }
    case "getMyCourseEnrollments": {
      const enrollmentSnap=await db.collection("courseEnrollments").where("uid","==",uid).get();
      const progressSnap=await db.collection("courseLessonProgress").where("uid","==",uid).get();
      const enrollments=await Promise.all(enrollmentSnap.docs.map(async enrollmentDoc=>{
        const data=enrollmentDoc.data(),courseId=String(data.courseId||"");
        if(/^class-(?:[6-9]|1[0-2])$/.test(courseId))await ensureSchoolCurriculum(courseId,uid);else await ensureAIAcademyCurriculum(courseId,uid);
        const lessonSnap=await db.collection("courseLessons").where("courseId","==",courseId).get();
        const selectedSubjects=new Set(Array.isArray(data.profile?.subjects)?data.profile.subjects:[]);
        const isSchoolBatch=/^class-(?:[6-9]|1[0-2])$/.test(courseId);
        const published=lessonSnap.docs.filter(item=>item.data().published===true&&(!isSchoolBatch||!selectedSubjects.size||selectedSubjects.has(item.data().section)));
        const completed=new Set(progressSnap.docs.filter(item=>item.data().courseId===courseId&&item.data().completed===true).map(item=>item.data().lessonId));
        return {
          courseId,profile:data.profile||{},attempts:Number(data.attempts||0),passed:data.passed===true,
          createdAt:data.createdAt?.toDate?data.createdAt.toDate().toISOString():null,
          lessonCount:published.length,completedLessons:published.filter(item=>completed.has(item.id)).length
        };
      }));
      enrollments.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
      return {enrollments};
    }
    case "getMyCourseCertificates": {
      const snap=await db.collection("courseCertificates").where("uid","==",uid).get();
      return {certificates:snap.docs.map(x=>{const v=x.data();return {certificateId:v.certificateId||null,courseId:v.courseId,studentName:v.studentName,score:v.score,issuedAt:v.issuedAt?.toDate?v.issuedAt.toDate().toISOString():null,submittedAt:v.submittedAt?.toDate?v.submittedAt.toDate().toISOString():null,status:v.status};})};
    }
    case "listPendingCourseCertificates": {
      await requireAdmin(req);
      const snap=await db.collection("courseCertificates").where("status","==","pending_review").limit(100).get();
      const applications=(await Promise.all(snap.docs.map(async docSnap=>{
        const v=docSnap.data();let email="";
        try{email=(await auth.getUser(v.uid)).email||"";}catch{}
        return {id:docSnap.id,uid:v.uid,courseId:v.courseId,studentName:v.studentName,studentEmail:email,score:v.score,submittedAt:v.submittedAt?.toDate?v.submittedAt.toDate().toISOString():null,attempt:v.attempt};
      }))).sort((a,b)=>new Date(b.submittedAt||0)-new Date(a.submittedAt||0));
      return {applications};
    }
    case "approveCourseCertificate": {
      const actor=await requireAdmin(req);
      const applicationId=String(d.applicationId||"").trim();
      if(!applicationId||applicationId.length>220)fail("invalid-argument","Certificate application ID invalid है।");
      let issued=null;
      await db.runTransaction(async tx=>{
        const certRef=db.doc("courseCertificates/"+applicationId),certSnap=await tx.get(certRef);
        if(!certSnap.exists)fail("not-found","Certificate application नहीं मिला।");
        const pending=certSnap.data();
        if(pending.status!=="pending_review")fail("failed-precondition","यह application pending review में नहीं है।");
        const enrollmentRef=db.doc("courseEnrollments/"+pending.uid+"_"+pending.courseId),enrollmentSnap=await tx.get(enrollmentRef);
        const latest=enrollmentSnap.exists?enrollmentSnap.data():null;
        if(!latest||latest.passed!==true||Number(latest.latestResult?.percentage||0)<75||Number(latest.latestResult?.percentage||0)!==Number(pending.score)||Number(latest.latestResult?.attempt||0)!==Number(pending.attempt||0))fail("failed-precondition","Verified passing exam result उपलब्ध नहीं है या application से match नहीं करता।");
        const certificateId="SM-"+new Date().getFullYear()+"-"+crypto.randomBytes(6).toString("hex").toUpperCase();
        issued={certificateId,courseId:pending.courseId,studentName:pending.studentName,score:pending.score};
        tx.update(certRef,{...issued,status:"valid",approvedBy:actor,approvedAt:FieldValue.serverTimestamp(),issuedAt:FieldValue.serverTimestamp()});
      });
      await recordAdminActivity(uid,"approve","courseCertificate",applicationId,{certificateId:issued.certificateId,courseId:issued.courseId});
      return {approved:true,certificate:issued};
    }
    case "getMyMembership": {
      if (await roleOf(uid) !== "student") fail("permission-denied", "यह सुविधा केवल Student के लिए है।");
      const snap = await db.doc("memberships/" + uid).get();
      if (!snap.exists) return { active: false, status: "inactive", expiresAt: null, planId: "premium-5-months" };
      const data = snap.data();
      const expiry = data.expiresAt?.toDate ? data.expiresAt.toDate() : (data.expiresAt ? new Date(data.expiresAt) : null);
      const active = data.status === "active" && expiry && expiry.getTime() > Date.now();
      return { active: !!active, status: active ? "active" : "expired", expiresAt: expiry && !Number.isNaN(expiry.getTime()) ? expiry.toISOString() : null, planId: data.planId || "premium-5-months" };
    }
    case "listPremiumMemberships": {
      await requireAdmin(req);
      const snap = await db.collection("memberships").orderBy("createdAt", "desc").limit(100).get();
      const memberships = await Promise.all(snap.docs.map(async docSnap => {
        const data = docSnap.data();
        let displayName = "", email = "";
        try { const u = await auth.getUser(docSnap.id); displayName = u.displayName || ""; email = u.email || ""; } catch {}
        const expiry = data.expiresAt?.toDate ? data.expiresAt.toDate() : (data.expiresAt ? new Date(data.expiresAt) : null);
        const active = data.status === "active" && expiry && expiry.getTime() > Date.now();
        return { uid: docSnap.id, displayName, email, status: active ? "active" : (data.status || "inactive"), expiresAt: expiry && !Number.isNaN(expiry.getTime()) ? expiry.toISOString() : null };
      }));
      return { memberships };
    }
    default:
      fail("not-found", "Unknown API action.");
  }
}

app.get("/health", (_req, res) => res.json({
  ok: true,
  service: "StudyMeld API",
  integrations: {
    firebaseAdmin: true,
    supabaseStorage: process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY ? "configured" : "needs_server_key"
  }
}));
app.get("/health/storage", async (_req, res) => {
  try {
    await supabaseStorageRequest("/bucket/" + encodeURIComponent(storageBucket), { method: "GET" });
    return res.json({ ok: true, bucket: storageBucket, access: "private server-side" });
  } catch (error) {
    return res.status(503).json({
      ok: false,
      bucket: storageBucket,
      message: "Storage health check failed.",
      upstreamStatus: Number.isInteger(error.status) ? error.status : null,
      supabaseCode: error.supabaseCode || error.code || "unknown",
      detail: String(error.message || "Unknown Storage error").slice(0, 180)
    });
  }
});
app.get("/api/public/course-catalog", async (req,res) => {
  res.set("Cache-Control","public, max-age=60");
  const defaults=[
    {id:"artificial-intelligence",title:"Artificial Intelligence Foundations",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"AI concepts, machine learning basics, responsible AI and practical examples.",skills:["AI basics","Machine learning","Responsible AI"]},
    {id:"python-programming",title:"Python Programming",category:"Programming",level:"Beginner",duration:"Self-paced",description:"Learn Python from variables and conditions to functions, files and small projects.",skills:["Python","Problem solving","Projects"]},
    {id:"html-css",title:"HTML & CSS Web Design",category:"Programming",level:"Beginner",duration:"Self-paced",description:"Build accessible web pages with semantic HTML, responsive layouts and CSS.",skills:["HTML","CSS","Responsive design"]},
    {id:"javascript",title:"JavaScript Essentials",category:"Programming",level:"Beginner",duration:"Self-paced",description:"Learn JavaScript fundamentals, DOM interaction, events and browser projects.",skills:["JavaScript","DOM","Web projects"]},
    {id:"law-awareness",title:"Law & Citizens’ Rights Awareness",category:"Career & Exams",level:"Beginner",duration:"Self-paced",description:"Understand basic rights, public services, legal terminology and how to find official help. Educational awareness only, not legal advice.",skills:["Constitution basics","Rights awareness","Legal processes"]},
    {id:"spoken-english",title:"Spoken English",category:"Communication",level:"Beginner",duration:"Self-paced",description:"Build everyday speaking, vocabulary, grammar and confidence through guided text practice.",skills:["Speaking","Vocabulary","Grammar"]},
    {id:"digital-literacy",title:"Digital Literacy",category:"Technology",level:"Beginner",duration:"Self-paced",description:"Learn safe internet use, documents, email, digital privacy and online services.",skills:["Computer basics","Online safety","Productivity"]},
    {id:"computer-basics",title:"Computer Fundamentals",category:"Technology",level:"Beginner",duration:"Self-paced",description:"Understand hardware, software, operating systems, files and common computer tasks.",skills:["Computer basics","Files","Operating systems"]},
    {id:"communication-skills",title:"Communication & Interview Skills",category:"Communication",level:"Beginner",duration:"Self-paced",description:"Practise clear communication, introductions, listening and interview preparation.",skills:["Communication","Interview practice","Confidence"]},
    {id:"prompt-engineering",title:"Prompt Engineering",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Design better prompts and evaluate AI responses.",skills:["Prompt design","Context","Evaluation"]},
    {id:"ai-workflow-automation",title:"AI Workflow Automation",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Connect AI tools into reliable workflows and automations.",skills:["Workflows","Automation","Integrations"]},
    {id:"ai-content-media",title:"AI Content & Media Generation",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Learn responsible text, image and media generation workflows.",skills:["Content","Image generation","Creative tools"]},
    {id:"api-integration-agents",title:"API Integration: AI Agents & Chatbots",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Build useful AI assistants using APIs and tool integrations.",skills:["APIs","Agents","Chatbots"]},
    {id:"rag-systems",title:"RAG (Retrieval-Augmented Generation)",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Ground AI answers in trusted documents and knowledge sources.",skills:["Embeddings","Retrieval","Grounding"]},
    {id:"python-ai-data",title:"Python for AI & Data Handling",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Use Python to prepare, inspect and work with data for AI.",skills:["Python","Data handling","Libraries"]},
    {id:"fine-tuning-models",title:"Fine-Tuning Models",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Understand model adaptation, datasets and evaluation.",skills:["Datasets","Training","Evaluation"]},
    {id:"machine-learning",title:"Machine Learning",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Explore supervised learning, model evaluation and core ML ideas.",skills:["Algorithms","Features","Evaluation"]},
    {id:"deep-learning",title:"Deep Learning",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Learn neural networks and modern deep learning foundations.",skills:["Neural networks","Training","Models"]},
    {id:"natural-language-processing",title:"Natural Language Processing (NLP)",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Explore how computers process and understand human language.",skills:["Text processing","Language models","NLP"]},
    {id:"computer-vision",title:"Computer Vision",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Understand image data, visual recognition and computer vision systems.",skills:["Images","Recognition","Vision"]},
    {id:"data-science-analytics",title:"Data Science & Analytics",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Turn data into clear analysis, insights and visualisations.",skills:["Analysis","Visualisation","Statistics"]},
    {id:"ai-ethics-safety",title:"AI Ethics & Safety",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Study fairness, privacy, reliability and responsible AI use.",skills:["Fairness","Privacy","Safety"]},
    {id:"voice-audio-ai",title:"Voice & Audio AI",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Explore speech-to-text, text-to-speech and audio AI concepts.",skills:["Speech","Audio","Accessibility"]},
    {id:"vector-databases",title:"Vector Databases",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Understand vector search and tools such as Pinecone and ChromaDB.",skills:["Vectors","Similarity search","Databases"]},
    {id:"mlops-deployment",title:"MLOps: Model Deployment & Monitoring",category:"AI Academy",level:"Beginner",duration:"Self-paced",description:"Learn the foundations of deploying and monitoring ML systems.",skills:["Deployment","Monitoring","Reliability"]}
,
    {id:"class-6",title:"Class 6 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 6 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Mathematics","Science","English","Social Science","Hindi"]},
    {id:"class-7",title:"Class 7 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 7 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Mathematics","Science","English","Social Science","Hindi"]},
    {id:"class-8",title:"Class 8 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 8 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Mathematics","Science","English","Social Science","Hindi"]},
    {id:"class-9",title:"Class 9 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 9 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Mathematics","Science","English","Social Science","Hindi"]},
    {id:"class-10",title:"Class 10 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 10 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Mathematics","Science","English","Social Science","Hindi"]},
    {id:"class-11",title:"Class 11 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 11 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Physics","Chemistry","Mathematics","Biology","English","Commerce and Humanities options"]},
    {id:"class-12",title:"Class 12 Learning Batch",category:"School & Boards",level:"School",duration:"Academic year",description:"Class 12 learning batch with board-aware subjects, structured lessons, practice and progress tracking. Choose your board and medium during enrolment.",skills:["Physics","Chemistry","Mathematics","Biology","English","Commerce and Humanities options"]}
  ];
  try {
    const snap=await db.collection("courseCatalog").get();
    const overrides=new Map(snap.docs.map(doc=>[doc.id,doc.data()]));
    const courses=defaults.map(item=>{
      const saved=overrides.get(item.id)||{};
      return {...item,...saved,id:item.id,coverUrl:saved.coverStoragePath?null:(typeof saved.coverUrl==="string"&&saved.coverUrl.startsWith("https://")?saved.coverUrl:null)};
    }).filter(item=>item.visible!==false);
    for(const item of courses){const saved=overrides.get(item.id);if(saved?.coverStoragePath){try{item.coverUrl=await signedStorageUrl(saved.coverStoragePath,900)}catch(error){console.error("Course cover signing failed:",error.message)}}}
    const [lessonSnap,assessmentSnap,projectSnap,examSnap]=await Promise.all([
      db.collection("courseLessons").where("published","==",true).get(),
      db.collection("courseModuleAssessments").get(),
      db.collection("courseProjects").get(),
      db.collection("courseExams").get()
    ]);
    const lessonCounts=new Map();
    for(const doc of lessonSnap.docs){const courseId=doc.data().courseId;lessonCounts.set(courseId,(lessonCounts.get(courseId)||0)+1);}
    const assessmentIds=new Set(assessmentSnap.docs.filter(doc=>doc.data().status==="published").map(doc=>doc.id));
    const projectIds=new Set(projectSnap.docs.filter(doc=>doc.data().status==="published").map(doc=>doc.id));
    const finalExamIds=new Set(examSnap.docs.filter(doc=>doc.data().status==="published"&&(doc.data().questions||[]).length===50).map(doc=>doc.id));
    for(const item of courses){item.lessonCount=lessonCounts.get(item.id)||0;item.hasModuleAssessment=assessmentIds.has(item.id);item.hasProject=projectIds.has(item.id);item.hasFinalExam=finalExamIds.has(item.id);}
    return res.json({courses});
  } catch(error) {
    console.error("Public course catalogue error:",error);
    return res.status(500).json({message:"The course catalogue is temporarily unavailable."});
  }
});
app.get("/api/public/certificates/:certificateId", async (req,res) => {
  try {
    const certificateId=String(req.params.certificateId||"").trim().slice(0,80);
    if(!/^SM-\d{4}-[A-Z0-9]{8,20}$/.test(certificateId)) return res.status(400).json({valid:false,message:"Certificate ID format is not valid."});
    const snap=await db.collection("courseCertificates").where("certificateId","==",certificateId).limit(1).get();
    if(snap.empty) return res.status(404).json({valid:false,message:"Certificate not found."});
    const data=snap.docs[0].data();
    const issuedAt=data.issuedAt?.toDate?data.issuedAt.toDate().toISOString():null;
    return res.json({valid:data.status==="valid",certificate:{certificateId:data.certificateId,studentName:data.studentName,courseId:data.courseId,score:data.score,issuedAt,status:data.status}});
  } catch(error) {
    console.error("Certificate verification error:",error);
    return res.status(500).json({valid:false,message:"Verification is temporarily unavailable."});
  }
});
app.post("/api/content-upload/:id",
  express.raw({ type: "application/octet-stream", limit: "30mb" }),
  authenticate,
  async (req, res) => {
    try {
      const contentId = String(req.params.id || "");
      if (!/^[A-Za-z0-9_-]{10,100}$/.test(contentId)) fail("invalid-argument", "Content ID मान्य नहीं है।");
      await requireAdmin(req);
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) fail("invalid-argument", "खाली फ़ाइल upload नहीं हो सकती।");
      if (req.body.length > 30 * 1024 * 1024) fail("invalid-argument", "फ़ाइल 30 MB से छोटी होनी चाहिए।");
      let originalName = String(req.get("X-File-Name") || "StudyMeld-file");
      try { originalName = decodeURIComponent(originalName); } catch {}
      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "StudyMeld-file";
      const ext = safeName.toLowerCase().split(".").pop();
      const mimeByExt = {
        pdf: "application/pdf", doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ppt: "application/vnd.ms-powerpoint",
        pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp"
      };
      const allowed = new Set(Object.values(mimeByExt));
      const requestedMime = String(req.get("X-File-Type") || "").toLowerCase();
      const mime = !requestedMime || requestedMime === "application/octet-stream" ? mimeByExt[ext] : requestedMime;
      if (!allowed.has(mime)) fail("invalid-argument", "यह file type supported नहीं है।");
      if (contentId === "course-covers") {
        const imageTypes = new Set(["image/jpeg","image/png","image/webp"]);
        if (!imageTypes.has(mime)) fail("invalid-argument", "Course cover के लिए JPG, PNG या WEBP image जरूरी है।");
        const validSignature =
          (mime === "image/jpeg" && req.body.length >= 3 && req.body[0] === 0xff && req.body[1] === 0xd8 && req.body[2] === 0xff) ||
          (mime === "image/png" && req.body.length >= 8 && req.body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ||
          (mime === "image/webp" && req.body.length >= 12 && req.body.toString("ascii",0,4) === "RIFF" && req.body.toString("ascii",8,12) === "WEBP");
        if (!validSignature) fail("invalid-argument", "Image file content does not match its declared format.");
      }
      const objectPath = contentId + "/" + Date.now() + "-" + safeName;
      await supabaseStorageRequest("/object/" + encodeURIComponent(storageBucket) + "/" + storagePathUrl(objectPath), {
        method: "POST",
        headers: { "Content-Type": mime, "x-upsert": "false" },
        body: req.body
      });
      return res.json({ data: { storagePath: objectPath } });
    } catch (error) {
      const code = error.code || "internal";
      const status = code === "unauthenticated" ? 401 : code === "permission-denied" ? 403 : code === "invalid-argument" ? 400 : code === "failed-precondition" ? 503 : code === "not-found" ? 404 : 500;
      if (status >= 500 && status !== 503) console.error("Storage upload error:", error);
      return res.status(status).json({ error: { code, message: status >= 500 && status !== 503 ? "फ़ाइल upload नहीं हो सकी। कृपया बाद में कोशिश करें।" : error.message } });
    }
  }
);
app.post("/api/notice-upload/:id", express.raw({type:"application/octet-stream",limit:"50mb"}), authenticate, async(req,res)=>{
  try{
    const id=String(req.params.id||"");
    if(!/^[A-Za-z0-9_-]{10,100}$/.test(id))fail("invalid-argument","Notice ID मान्य नहीं है।");
    await requireTeacher(req);
    if(!Buffer.isBuffer(req.body)||!req.body.length)fail("invalid-argument","खाली media upload नहीं हो सकता।");
    if(req.body.length>20*1024*1024)fail("invalid-argument","Photo 20 MB से छोटी होनी चाहिए।");
    const mime=String(req.get("X-File-Type")||"").toLowerCase().split(";")[0];
    if(!new Set(["image/jpeg","image/png","image/webp","image/gif"]).has(mime))fail("invalid-argument","Notice में केवल JPG, PNG, WEBP या GIF photo स्वीकार है।");
    let name=String(req.get("X-File-Name")||"notice-media");try{name=decodeURIComponent(name)}catch{}
    const safe=name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"notice-media";
    const path="notices/"+id+"/"+Date.now()+"-"+safe;
    await supabaseStorageRequest("/object/"+encodeURIComponent(storageBucket)+"/"+storagePathUrl(path),{method:"POST",headers:{"Content-Type":mime,"x-upsert":"false"},body:req.body});
    return res.json({data:{storagePath:path,mediaType:mime.startsWith("video/")?"video":"image"}});
  }catch(error){
    const code=error.code||"internal",status=code==="unauthenticated"?401:code==="permission-denied"?403:code==="invalid-argument"?400:code==="failed-precondition"?503:500;
    if(status>=500&&status!==503)console.error("Notice media upload error:",error);
    return res.status(status).json({error:{code,message:status>=500&&status!==503?"Notice media upload नहीं हो सका।":error.message}});
  }
});
app.post("/api/:name", authenticate, async (req, res) => {
  if (["generateQuestionDraft","generatePracticeFromAnswer"].includes(req.params.name)) { req.setTimeout(180000); res.setTimeout(180000); }
  if (req.params.name === "generateAiNotes") { req.setTimeout(300000); res.setTimeout(300000); }
  if (req.params.name === "aiTutorChat") { req.setTimeout(110000); res.setTimeout(110000); }
  if (req.params.name === "adminGenerateMedia") { req.setTimeout(300000); res.setTimeout(300000); }
  try {
    const data = await run(req.params.name, req);
    return res.json({ data });
  } catch (error) {
    const known = new Set(["invalid-argument", "unauthenticated", "permission-denied", "not-found", "already-exists", "failed-precondition", "deadline-exceeded", "resource-exhausted", "unavailable"]);
    const code = known.has(error.code) ? error.code : "internal";
    if (code === "internal") console.error("API error:", error);
    return res.status(code === "unauthenticated" ? 401 : code === "permission-denied" ? 403 : code === "not-found" ? 404 : code === "invalid-argument" ? 400 : code === "already-exists" ? 409 : code === "deadline-exceeded" ? 408 : code === "unavailable" ? 503 : code === "resource-exhausted" ? 429 : 500)
      .json({ error: { code, message: code === "internal" ? "Server में समस्या आई। कृपया बाद में कोशिश करें।" : error.message } });
  }
});
app.use((error, _req, res, _next) => {
  console.error("Request error:", error.message);
  res.status(400).json({ error: { code: "invalid-request", message: "Request स्वीकार नहीं हुई।" } });
});

const port = Number(process.env.PORT || 10000);
app.listen(port, "0.0.0.0", () => console.log("StudyMeld API listening on", port));
