const express = require("express");
const cors = require("cors");
const { initializeApp, cert, getApps } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp, FieldPath } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const https = require("https");
const crypto = require("crypto");

const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!rawServiceAccount) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON environment variable is required.");
const serviceAccount = JSON.parse(rawServiceAccount);
if (!getApps().length) initializeApp({ credential: cert(serviceAccount) });

const db = getFirestore();
const auth = getAuth();
const app = express();
// Render terminates TLS at its proxy; trust only the nearest proxy for req.ip.
app.set("trust proxy", 1);
const allowedOrigins = new Set([
  "https://edufuture-1c3dd.web.app",
  "https://edufuture-1c3dd.firebaseapp.com",
  "http://localhost:5000",
  "http://127.0.0.1:5000"
]);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin) || (process.env.EXTRA_ALLOWED_ORIGIN && origin === process.env.EXTRA_ALLOWED_ORIGIN)) return callback(null, true);
    return callback(new Error("Origin is not allowed by EduFuture API."));
  },
  methods: ["GET", "POST", "DELETE", "OPTIONS"],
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
      messages: [{ role: "system", content: "You are EduFuture, a safe and accurate tutor for Indian school students in classes 6 to 12. Use age-appropriate language. Follow the requested output format exactly." }, { role: "user", content: prompt }],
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

async function checkAiTutorDailyQuota(uid, ipAddress, isGuest = false) {
  const day=new Date().toISOString().slice(0,10);
  const userLimit=isGuest?12:Math.max(1,Math.min(500,Number(process.env.AI_TUTOR_DAILY_USER_LIMIT)||30));
  const ipLimit=isGuest?12:Math.max(1,Math.min(2000,Number(process.env.AI_TUTOR_DAILY_IP_LIMIT)||60));
  const hash=value=>crypto.createHash("sha256").update(String(value||"unknown")).digest("hex");
  const userRef=db.doc("rateLimits/aiTutor_user_"+hash(uid));
  const ipRef=db.doc("rateLimits/aiTutor_"+(isGuest?"guest_ip_":"ip_")+hash(ipAddress));
  await db.runTransaction(async tx=>{
    const [userSnap,ipSnap]=await Promise.all([tx.get(userRef),tx.get(ipRef)]);
    const userCount=userSnap.exists&&userSnap.data().day===day?Number(userSnap.data().count||0):0;
    const ipCount=ipSnap.exists&&ipSnap.data().day===day?Number(ipSnap.data().count||0):0;
    if(userCount>=userLimit)fail("resource-exhausted","आज की AI Tutor सीमा पूरी हो गई है। कल फिर कोशिश करें।");
    if(ipCount>=ipLimit)fail("resource-exhausted",isGuest?"इस नेटवर्क से आज के 12 free Guest AI सवाल पूरे हो गए हैं। अगले सवाल के लिए Sign In करें या कल फिर कोशिश करें।":"इस नेटवर्क से आज की AI Tutor सीमा पूरी हो गई है। कल फिर कोशिश करें।");
  });
}
async function consumeAiTutorDailyQuota(uid, ipAddress, isGuest = false) {
  const day = new Date().toISOString().slice(0, 10);
  const userLimit = isGuest ? 12 : Math.max(1, Math.min(500, Number(process.env.AI_TUTOR_DAILY_USER_LIMIT) || 30));
  const ipLimit = isGuest ? 12 : Math.max(1, Math.min(2000, Number(process.env.AI_TUTOR_DAILY_IP_LIMIT) || 60));
  const hash = value => crypto.createHash("sha256").update(String(value || "unknown")).digest("hex");
  const userRef = db.doc("rateLimits/aiTutor_user_" + hash(uid));
  const ipRef = db.doc("rateLimits/aiTutor_" + (isGuest ? "guest_ip_" : "ip_") + hash(ipAddress));
  await db.runTransaction(async tx => {
    const [userSnap, ipSnap] = await Promise.all([tx.get(userRef), tx.get(ipRef)]);
    const userCount = userSnap.exists && userSnap.data().day === day ? Number(userSnap.data().count || 0) : 0;
    const ipCount = ipSnap.exists && ipSnap.data().day === day ? Number(ipSnap.data().count || 0) : 0;
    if (userCount >= userLimit) fail("resource-exhausted", "आज की AI Tutor सीमा पूरी हो गई है। कल फिर कोशिश करें।");
    if (ipCount >= ipLimit) fail("resource-exhausted", isGuest ? "इस नेटवर्क से आज के 12 free Guest AI सवाल पूरे हो गए हैं। अगले सवाल के लिए Sign In करें या कल फिर कोशिश करें।" : "इस नेटवर्क से आज की AI Tutor सीमा पूरी हो गई है। कल फिर कोशिश करें।");
    tx.set(userRef, { day, count: userCount + 1, updatedAt: FieldValue.serverTimestamp() });
    tx.set(ipRef, { day, count: ipCount + 1, updatedAt: FieldValue.serverTimestamp() });
  });
}

function requireRegisteredStudent(req){
  if(req.user?.firebase?.sign_in_provider==="anonymous")fail("permission-denied","Official Quiz, Question Reports और Ranking के लिए Sign In या account बनाना जरूरी है।");
}
async function requireAdmin(req, superOnly = false) {
  const role = String(await roleOf(req.user.uid) || "").trim().toLowerCase();
  const manager = ["admin", "superadmin", "headteacher"].includes(role);
  if (!manager || (superOnly && role !== "superadmin")) {
    fail("permission-denied", superOnly ? "यह सुविधा केवल Super Admin के लिए है।" : "केवल verified management उपयोग कर सकता है।");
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
    case "getAppearanceSettings": {
      const snap = await db.doc("roles/" + uid).get();
      return { appearance: snap.exists && snap.data().appearance && typeof snap.data().appearance === "object" ? snap.data().appearance : null };
    }
    case "saveAppearanceSettings": {
      const a = d.appearance && typeof d.appearance === "object" ? d.appearance : {};
      const modes = ["system","light","dark"], contrasts = ["system","off","on"];
      const presets = ["blue","emerald","slate","sand","midnight"], accents = ["blue","emerald","indigo","amber","rose"];
      const hex = value => /^#[0-9a-fA-F]{6}$/.test(String(value || "")) ? String(value) : null;
      const appearance = {
        mode: modes.includes(a.mode) ? a.mode : "system",
        contrast: contrasts.includes(a.contrast) ? a.contrast : "system",
        preset: presets.includes(a.preset) ? a.preset : "blue",
        accent: accents.includes(a.accent) ? a.accent : "blue",
        background: hex(a.background) || "#F4F8FD",
        foreground: hex(a.foreground) || "#1E293B",
        advanced: Boolean(a.advanced)
      };
      await db.doc("roles/" + uid).set({ appearance, appearanceUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return { ok: true, appearance };
    }
    case "saveStudentProfile": {
      const currentRole = await roleOf(uid);
      if (currentRole !== "student") fail("permission-denied", "केवल Student अपना profile पूरा कर सकता है।");
      const displayName = String(d.displayName || "").trim().replace(/\s+/g, " ").slice(0, 80);
      const className = String(d.className || "").trim().slice(0, 30);
      const board = ["CBSE","Bihar Board","UP Board","Maharashtra Board","Other State Board"].includes(d.board) ? d.board : "Other State Board";
      const medium = ["Hindi","English","Hinglish"].includes(d.medium) ? d.medium : "Hindi";
      const fatherName = String(d.fatherName || "").trim().replace(/\s+/g, " ").slice(0, 100);
      const parentMobile = String(d.parentMobile || "").replace(/\D/g, "").slice(0, 10);
      const city = String(d.city || "").trim().replace(/\s+/g, " ").slice(0, 100);
      const motherTongue = String(d.motherTongue || "").trim().replace(/\s+/g, " ").slice(0, 40);
      if (displayName.length < 2 || !className) fail("invalid-argument", "पूरा नाम और कक्षा भरना जरूरी है।");
      await auth.updateUser(uid, { displayName });
      await db.doc("roles/" + uid).set({
        role: "student", email: (req.user.email || "").toLowerCase(),
        displayName, className, board, medium, fatherName, parentMobile, city, motherTongue, profileCompleted: true,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
      return { ok: true, displayName, className };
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
    case "listTeachers": {
      await requireAdmin(req);
      const snap = await db.collection("teacherAssignments").limit(500).get();
      const teachers = await Promise.all(snap.docs.map(async item => {
        const uid=item.id, assignment=item.data()||{}, currentRole=await roleOf(uid);
        if(currentRole!=="teacher") return null;
        let account={};try{account=await auth.getUser(uid);}catch{}
        return {uid,email:account.email||"",displayName:account.displayName||"",subjects:Array.isArray(assignment.subjects)?assignment.subjects:[],classes:Array.isArray(assignment.classes)?assignment.classes:[]};
      }));
      return { teachers: teachers.filter(Boolean) };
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
      const linkedBatchSnap=await db.collection("batches").where("quizId","==",quizId).limit(1).get();
      const linkedBatch=linkedBatchSnap.empty?null:linkedBatchSnap.docs[0].data();
      const linkedBatchId=linkedBatchSnap.empty?null:linkedBatchSnap.docs[0].id;
      if(linkedBatch&&linkedBatchId)await requireBatchEnrollment(uid,linkedBatchId);
      const isScheduledBatch=linkedBatch?.batchMode==="scheduled-quiz";
      const batchStart=linkedBatch?.startAt?.toMillis?.()||0;
      const batchQuizStart=Number(linkedBatch?.quizStartAt||0),batchQuizClose=Number(linkedBatch?.quizCloseAt||0);
      if(linkedBatch?.published===false)fail("not-found","Batch उपलब्ध नहीं है।");
      if(isScheduledBatch&&(Date.now()<batchQuizStart||Date.now()>=batchQuizClose))fail("failed-precondition","Scheduled quiz अभी open नहीं है या 48-hour window बंद हो चुकी है।");
      if(linkedBatch&&!isScheduledBatch&&batchStart&&Date.now()<batchStart)fail("failed-precondition","यह Skill Batch अभी शुरू नहीं हुआ है।");
      const closesAtMs=isScheduledBatch?batchQuizClose:(linkedBatch?Number.POSITIVE_INFINITY:(quiz.closesAt?.toMillis?.()||(quiz.publishedAt?.toMillis?.()||0)+48*60*60*1000));
      const attemptRef = quizRef.collection("attempts").doc(uid);
      const batchResultRef=linkedBatch?db.collection("batchExamResults").doc(uid+"_"+linkedBatchId):null;
      let attemptData = null;
      await db.runTransaction(async tx => {
        const existing=await tx.get(attemptRef);
        const batchResult=batchResultRef?await tx.get(batchResultRef):null;
        const attemptsUsed=Number(batchResult?.exists?batchResult.data().attemptCount||0:0);
        const configuredAttempts=Number(linkedBatch?.maxAttempts||(isScheduledBatch?1:(linkedBatch?.certificateEligible?2:1)));
        const maxAttempts=linkedBatch?.certificateEligible===true&&!isScheduledBatch?Math.min(2,Math.max(1,configuredAttempts)):configuredAttempts;
        if(linkedBatch&&attemptsUsed>=maxAttempts)fail("resource-exhausted","इस batch के सभी "+maxAttempts+" exam attempts पूरे हो चुके हैं।");
        if(existing.exists&&existing.data().status==="started"&&Number(existing.data().expiresAt?.toMillis?.()||0)>Date.now()){
          attemptData=existing.data();return;
        }
        if(existing.exists&&!linkedBatch&&existing.data().status!=="started")fail("already-exists","आप यह Quiz पहले submit कर चुके हैं। Result निर्धारित समय पर खुलेगा।");
        if(!Number.isFinite(closesAtMs)&&!linkedBatch)fail("failed-precondition","यह Quiz उपलब्ध नहीं है।");
        if(closesAtMs!==Number.POSITIVE_INFINITY&&(!closesAtMs||Date.now()>=closesAtMs))fail("failed-precondition","यह Quiz उपलब्ध नहीं है। Attempt करने की अवधि समाप्त हो गई है।");
        const expiresAtMs=Math.min(Date.now()+quiz.duration*60000,closesAtMs);
        const expiresAt=Timestamp.fromMillis(expiresAtMs);
        attemptData={uid,status:"started",expiresAt,attemptNumber:linkedBatch?attemptsUsed+1:1,...(Number.isFinite(closesAtMs)?{closesAt:Timestamp.fromMillis(closesAtMs)}:{})};
        tx.set(attemptRef,{...attemptData,startedAt:FieldValue.serverTimestamp()},{merge:true});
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
      const linkedBatch = await db.collection("batches").where("quizId", "==", quizId).limit(1).get();
      if (!linkedBatch.empty) fail("failed-precondition", "यह batch final exam है। इसे batch exam flow से submit करें ताकि 2-attempt limit सुरक्षित रहे।");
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
        const record={title,board:String(item.board||board||"").slice(0,100),className:String(item.className||className||"").slice(0,30),subject:String(item.subject||subject||"General").slice(0,80),topic:String(item.topic||topic).slice(0,140),year,description:String(item.description||"Found by EduFuture AI. Verify the source before publishing.").slice(0,500),sourceUrl,sourceTitle:String(source.title||title).slice(0,240),status:"pending",createdBy:uid,createdAt:FieldValue.serverTimestamp()};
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
      const role=await roleOf(uid), manager=["admin","superadmin","headteacher"].includes(String(role||"").toLowerCase());
      const enrollmentSnap=manager?null:await db.collection("batchEnrollments").where("uid","==",uid).get();
      const enrolledIds=new Set((enrollmentSnap?.docs||[]).map(x=>String(x.data().batchId||"")));
      for (const item of snap.docs) {
        const value=item.data(), created=value.createdAt?.toMillis?.()||0;
        if (!created || created<cutoff) continue;
        if(value.target==="batch"&&!manager&&!enrolledIds.has(String(value.batchId||"")))continue;
        let mediaUrl="";
        if(value.mediaPath){try{mediaUrl=await signedStorageUrl(value.mediaPath,3600)}catch(e){console.error("Notice media signing failed:",e.message)}}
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
    case "getBatchEnrollmentCount": {
      await requireAdmin(req);
      const snap = await db.collection("batchEnrollments").select("uid").get();
      return { enrolledStudents: new Set(snap.docs.map(item => String(item.data().uid || "")).filter(Boolean)).size };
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
    case "removeTeacher": {
      await requireAdmin(req);
      const targetUid=String(d.uid||"").trim();
      if(!targetUid)fail("invalid-argument","Teacher UID required.");
      if(await roleOf(targetUid)!=="teacher")fail("failed-precondition","This account is not assigned as a Teacher.");
      await setRole(targetUid,"student",{removedBy:uid});
      await db.doc("teacherAssignments/"+targetUid).delete();
      return {success:true};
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
      const prompt=["You are EduFuture, a supportive school study planner for an Indian student.","Create a realistic 7-day personal study plan in simple Hindi.","Class: "+className,"Daily available study time: "+hours+" hours. Keep the plan within this time and include short breaks.","Target date: "+target,"Weak subjects and chapters: "+weak,"Goal: "+goal,"Include a day-wise timetable, focused practice, revision, rest and a weekly self-check. Avoid unhealthy schedules, pressure, guarantees of marks, or invented syllabus claims."].join("\n");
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
      const prompt=["You are EduFuture's adaptive one-to-one school tutor. Teach ONLY one micro-concept now; do not dump a full chapter.","Class: "+record.className,"Board: "+(record.board||"Other State Board"),"Subject: "+record.subject,"Topic: "+record.topic,"Diagnostic level: "+level,"Student score: "+correct+"/"+count,"Use simple Hindi with familiar Indian classroom examples. Keep the lesson concise and step-by-step. Include one simple text flow diagram using arrows, then one 3-option mini-test.","Return ONLY JSON: {\"level\":\"Beginner|Intermediate|Advanced\",\"conceptTitle\":\"...\",\"lesson\":\"...\",\"diagram\":\"A → B → C\",\"miniTest\":{\"question\":\"...\",\"options\":[\"...\",\"...\",\"...\"],\"answer\":0,\"explanation\":\"...\"}}"].join("\n");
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
    case "generatePrivatePracticeTest": {
      const currentRole = await roleOf(uid);
      if (!["student","admin","superadmin","headteacher"].includes(currentRole)) fail("permission-denied","Private Practice is available to registered students and administrators.");
      const className = String(d.className || "").trim().slice(0,24);
      const topic = String(d.topic || "").trim().slice(0,160);
      const count = Number(d.count);
      if (!/^Class (6|7|8|9|10|11|12)$/.test(className) || !topic || ![5,10,15].includes(count)) fail("invalid-argument","Choose Class 6–12, a topic and 5, 10 or 15 questions.");
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) fail("failed-precondition","AI question generation is not configured. The local practice bank can still be used.");
      const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
      const prompt = [
        "Create exactly " + count + " original, accurate, age-appropriate multiple-choice practice questions.",
        "Learner level: " + className + ". Topic: " + topic + ".",
        "Return only a JSON array. Each item must contain question (string), options (exactly four strings), answer (zero-based integer 0-3), and explanation (short, accurate explanation).",
        "Use clear professional English. Make every question directly relevant to the topic and appropriate to the class level. Avoid duplicate questions and trick wording."
      ].join("\\n");
      const body = JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{responseMimeType:"application/json",maxOutputTokens:8192}});
      let response;
      try { response = await geminiHttpsRequest(endpoint, body, 120000); }
      catch (error) { const e=new Error("AI practice generation is temporarily unavailable.");e.code=error.code==="ETIMEDOUT"?"deadline-exceeded":"unavailable";throw e; }
      let payload={};try{payload=response.raw?JSON.parse(response.raw):{};}catch{}
      if(!response.ok){const e=new Error(payload.error?.message||"AI practice generation failed.");e.code=response.status===429?"resource-exhausted":"unavailable";throw e;}
      const raw=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
      let questions;try{questions=JSON.parse(raw);}catch{fail("unavailable","AI returned an unreadable question set. Please retry.");}
      if(!Array.isArray(questions)||questions.length!==count)fail("unavailable","AI did not return the requested number of questions.");
      const clean=questions.map((q,i)=>{const options=Array.isArray(q.options)?q.options.slice(0,4).map(x=>String(x||"").trim().slice(0,300)):[];const answer=Number(q.answer);const question=String(q.question||q.text||"").trim().slice(0,1200);if(!question||options.length!==4||options.some(x=>!x)||!Number.isInteger(answer)||answer<0||answer>3)fail("unavailable","AI question "+(i+1)+" failed validation.");return {question,options,answer,explanation:String(q.explanation||"").trim().slice(0,1200)};});
      return {className,topic,questions:clean,source:"ai"};
    }
    case "aiTutorChat": {
      const currentRole = await roleOf(uid);
      if (!["student","admin","superadmin","headteacher"].includes(currentRole)) fail("permission-denied","AI Study Chat केवल Student और Admin के लिए उपलब्ध है।");
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) fail("failed-precondition","Gemini API Key Render में उपलब्ध नहीं है।");
      const profileSnap = await db.doc("roles/" + uid).get();
      const profile = profileSnap.exists ? profileSnap.data() : {};
      const student = currentRole === "student";
      const anonymousStudent=student&&req.user?.firebase?.sign_in_provider==="anonymous";
      const className = student ? (anonymousStudent?String(d.className||profile.className||"").trim():String(profile.className||"").trim()) : String(d.className || "").trim();
      const subject = String(d.subject || "सामान्य पढ़ाई").trim().slice(0,80);
      const topic = String(d.topic || ("कक्षा " + className + " का पाठ्यक्रम")).trim().slice(0,160);
      const question = String(d.question || "").trim().slice(0,3000);
      const image=d.image&&typeof d.image==="object"?d.image:null;
      if(image&&(!["image/jpeg","image/png","image/webp"].includes(String(image.mimeType))||!/^([A-Za-z0-9+/]+={0,2})$/.test(String(image.data||""))||Buffer.byteLength(String(image.data||""),"base64")>3*1024*1024))fail("invalid-argument","Image JPG, PNG या WebP हो और 3 MB से छोटी हो।");
      const history = Array.isArray(d.history) ? d.history.slice(-8).map(x => ({
        role: x.role === "model" ? "model" : "user",
        parts: [{ text: String(x.text || "").slice(0,1500) }]
      })).filter(x => x.parts[0].text) : [];
      if (student && !className) fail("failed-precondition","पहले Student Profile में अपनी कक्षा भरें।");
      if (!question) fail("invalid-argument","अपना पढ़ाई से जुड़ा सवाल लिखें।");
      const quotaIsGuest=req.user?.firebase?.sign_in_provider==="anonymous";
      await checkAiTutorDailyQuota(uid,req.ip,quotaIsGuest);
      const prompt = [
        "You are StudyMeld AI, a safe and accurate learning tutor for a school student in India.",
        "Answer school-learning and academic questions suitable for the declared class across school subjects. The student does not need to choose a subject or chapter.",
        "If the request is unrelated to studies, politely say you can only help with school learning and invite a study question.",
        "Automatically detect the latest user message language, dialect, script and conversational style, including Roman-script Hindi, Hinglish, Bhojpuri and Maithili. Mirror the language, dialect, script and tone the student actually used: Devanagari Hindi when they write Devanagari, Roman Hindi/Hinglish when they write Roman script, and natural Bhojpuri, Maithili or English when detected. Do not convert Roman-script messages into Devanagari unless asked. Switch immediately when the student changes language. Preserve accurate English technical terms and explain unfamiliar terms simply.",
        "Keep the answer clear and not unnecessarily long. Use short headings, numbered steps and one simple example. For maths, show the standard school-book formula first, then substitute values step by step. End with one short practice question.",
        "Do not invent textbook page numbers, board syllabus claims, citations or facts. If unsure, clearly say so.",
        "For mathematics, preserve exact mathematical notation. Write inline formulas as \\( ... \\) and display formulas as \\[ ... \\]. Use standard LaTeX commands such as \\frac{a}{b}, \\sqrt{x}, x^2, \\times, \div, \\le and \\ge; never replace formulas with vague words or malformed symbols.",
        "Do not ask for personal information. Avoid adult, dangerous or harmful content.",
        "Student class: " + className,
        "Latest student question: " + question
      ].join("\n");
      const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
      const userParts=[{text:prompt}];if(image)userParts.push({inlineData:{mimeType:image.mimeType,data:image.data}});
      const contents = [...history, { role:"user", parts:userParts }];
      const response = await geminiHttpsRequest(endpoint, JSON.stringify({
        contents, generationConfig:{maxOutputTokens:1400,temperature:0.35}
      }), 90000);
      let payload={};try{payload=JSON.parse(response.raw||"{}")}catch{}
      if(!response.ok){
        const error=new Error(payload.error?.message||"AI Tutor अभी जवाब नहीं दे पाया।");
        error.code=response.status===429?"resource-exhausted":[500,502,503,504].includes(response.status)?"unavailable":"failed-precondition";
        throw error;
      }
      const answer=String(payload.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"").trim();
      if(!answer)fail("unavailable","AI Tutor से खाली जवाब मिला। फिर कोशिश करें।");
      await consumeAiTutorDailyQuota(uid,req.ip,quotaIsGuest);
      return {answer,className,subject,topic};
    }
    case "adminGenerateMedia": {
      await requireAdmin(req);
      if(d.kind==="video")fail("failed-precondition","EduFuture में video upload या video generation उपलब्ध नहीं है।");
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
  service: "EduFuture API",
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
      let originalName = String(req.get("X-File-Name") || "EduFuture-file");
      try { originalName = decodeURIComponent(originalName); } catch {}
      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "EduFuture-file";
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

function launchBatches() {
  const boards = ["Bihar Board", "CBSE"];
  const classes = Array.from({ length: 7 }, (_, i) => "Class " + (i + 6));
  const skills = [
    "Full-Stack Web Development", "Mobile App Development", "AI & Machine Learning",
    "Prompt Engineering", "Data Analysis", "Cybersecurity", "UI/UX Designing",
    "Cloud Computing", "Digital Marketing", "SEO", "Content & Copywriting",
    "Video Editing", "Graphic Designing", "Social Media Management",
    "Podcasting & Audio Editing", "Sales & Negotiation", "Project Management",
    "Personal Finance & Investing", "E-Commerce & Dropshipping", "Advanced Excel"
  ];
  const base = { startDate: "2027-02-01", startAt: "2027-02-01T00:00:00.000Z", price: 0,
    medium: "Hindi", language: "Hindi", batchMode: "subject", adminCreated: true, published: true,
    createdAt: "2026-12-30T00:00:00.000Z" };
  const exam = boards.flatMap(board => classes.map(className => {
    const key = "launch-" + board.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + className.toLowerCase().replace(" ", "-");
    return { ...base, key, type: "school-board", track: "Exam Preparation", board, className,
      level: className, subject: "All Subjects", batchName: board + " · " + className,
      title: board + " · " + className, description: "Free structured school board preparation batch. Starts 1 February 2027.",
      certificateEligible: false, certificateStatus: "exam-prep-only" };
  }));
  const skill = skills.map((name, i) => ({ ...base, key: "launch-skill-" + String(i + 1).padStart(2, "0"),
    type: "skill-course", track: "Skill Course", subject: name, skill: name,
    level: "Basic → Intermediate → Advance Pro", batchName: name, title: name,
    description: "Free skill course from Basic to Intermediate and Advance Pro. Starts 1 February 2027.",
    certificateEligible: true, certificateStatus: "eligible",
    certificateCriteria: "Complete required lessons and practical work, pass the final exam with at least 75% within at most 2 attempts, then receive admin approval." }));
  return [...exam, ...skill];
}
async function ensureLaunchBatches() {
  const lockRef = db.doc("system/batchCatalogSeedV100");
  await db.runTransaction(async tx => {
    const lock = await tx.get(lockRef);
    if (lock.exists && lock.data().completed) return;
    const official = launchBatches();
    const refs = official.map(batch => db.collection("batches").doc(batch.key));
    const existing = await Promise.all(refs.map(ref => tx.get(ref)));
    let inserted = 0;
    official.forEach((batch, index) => {
      if (existing[index].exists) return;
      const { key, ...data } = batch;
      tx.set(refs[index], { ...data, key, createdAt: FieldValue.serverTimestamp(), seededBy: "system-v100" });
      inserted++;
    });
    tx.set(lockRef, { completed: true, count: official.length, inserted, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  });
}

function launchTeachingBlueprint(batch) {
  const title=String(batch.batchName||batch.title||batch.subject||batch.skill||"StudyMeld Course");
  const level=String(batch.className||batch.level||"Class 6–12");
  const subject=String(batch.subject||batch.skill||"General Learning");
  const school=batch.type==="school-board";
  const taskForSkill=(()=>{
    const rules=[
      [/full.stack|web development/i,"Build a responsive multi-page website, validate forms, and document the deployment steps."],
      [/mobile app/i,"Design and prototype a small mobile app with accessible navigation and a documented user flow."],
      [/machine learning|deep learning|ai & machine/i,"Prepare a small, privacy-safe dataset, train a baseline model, evaluate it, and explain its limitations."],
      [/prompt engineering/i,"Create a prompt library, test variants against a fixed rubric, and record failure cases."],
      [/data analysis/i,"Clean a sample dataset, calculate descriptive summaries, and present a chart with a written interpretation."],
      [/cybersecurity/i,"Complete a defensive security checklist for a toy/local environment and write a risk-remediation report."],
      [/ui.?ux/i,"Create a user journey, low-fidelity wireframe, and accessible high-fidelity prototype."],
      [/cloud computing/i,"Draw a cloud architecture for a sample app and explain identity, storage, availability and cost trade-offs."],
      [/digital marketing|seo/i,"Build a content brief, keyword-intent map and measurement plan using a fictional business."],
      [/content|copywriting/i,"Write and revise a short content set for a fictional brief, documenting audience, tone and fact checks."],
      [/video editing/i,"Create a short storyboard and edit a royalty-free sample clip with captions and a clear export checklist."],
      [/graphic design/i,"Produce a small visual identity board and accessible social graphic using original assets."],
      [/social media/i,"Prepare a one-week content calendar for a fictional organization and define safety/moderation rules."],
      [/podcast|audio/i,"Plan and edit a short original audio segment with an outline, clean transitions and transcript."],
      [/sales|negotiation/i,"Write an ethical discovery-question script and practice a scenario using transparent claims."],
      [/project management/i,"Create a project brief, work breakdown, timeline, risk log and retrospective."],
      [/finance|investing/i,"Build a fictional budget and compare risk, diversification and long-term financial concepts without personal investment recommendations."],
      [/e-commerce/i,"Design a fictional store journey, product information checklist and customer-support workflow."],
      [/excel/i,"Create a spreadsheet using formulas, data validation, filters and a clearly labelled summary dashboard."],
      [/python|rag|vector|fine.?tuning|natural language|computer vision|voice|mlops|ai agents/i,"Build a small educational prototype with synthetic/sample data, test it, document privacy and safety limits, and explain the result."]
    ];
    return rules.find(([re])=>re.test(subject))?.[1]||("Complete a guided "+subject+" mini-project using a safe sample scenario, document each step, and explain the result.");
  })();
  const quiz=(question,options,answer,explanation)=>({question,options,answer,explanation,marks:1,difficulty:"foundation"});
  const chapter=(chapterTitle,concept,diagramDescription,practiceTask,videoSearchQuery,question,options,answer,explanation)=>({
    title:chapterTitle,concept,diagramDescription,practiceTask,videoSearchQuery,
    teacherVoiceGuide:"Explain one idea at a time in the learner's selected language. Keep English technical terms accurate, pause for a check-in question, and invite a learner question without changing the shared core lesson.",
    quiz:[quiz(title+": "+question,options,answer,explanation)]
  });
  const modules=school?[
    {title:"Mathematics & Geometry Visual Reasoning",chapters:[
      chapter("Number and pattern models","Use age-appropriate number representations, patterns, worked examples and step-by-step reasoning for "+level+".","Number line, place-value blocks, ratio bars and labelled geometry figures.","Solve two class-level examples and explain why each step is valid.",""+batch.board+" "+level+" mathematics visual lesson number patterns geometry","Which approach best supports a new mathematical idea?",["A labelled model followed by a worked example","Guessing without checking","Skipping the definitions","Memorising an unrelated answer"],0,"A visual model and worked example connect the idea to its steps."),
      chapter("Geometry and measurement diagrams","Explore shapes, measurements, properties and diagrams at the learner's class level. Use only the definitions and results in the approved board syllabus.","Labelled 2D/3D shapes, angle marks, parallel lines and measurement units.","Draw one labelled figure, list its known values and solve a matching practice question.",""+batch.board+" "+level+" geometry measurement diagrams explained","What should a clear geometry diagram include?",["Labels and the given measurements","Decorative marks only","Unrelated values","No labels"],0,"Labels and given measurements make the reasoning verifiable.")
    ]},
    {title:"Science: Physics, Chemistry & Biology",chapters:[
      chapter("Physics machines and circuits","Explain a class-appropriate physical system using a labelled machine, force diagram or simple circuit. Keep any practical activity supervised and non-hazardous.","A labelled simple circuit with cell, switch, lamp and connecting wires; show conventional current direction only where appropriate.","Label the components in a provided circuit diagram and describe the role of each part. Do not build or connect mains-powered circuits.",""+batch.board+" "+level+" physics simple machines electric circuit diagram lesson","What is the purpose of a circuit diagram?",["To show components and their connections clearly","To replace all measurements with guesses","To hide the circuit path","To show unrelated objects"],0,"A circuit diagram communicates components and their connections."),
      chapter("Chemistry reactions and biology diagrams","Introduce reaction symbols and conservation ideas at textbook level, alongside labelled biology diagrams. No unsupervised chemical mixing or laboratory procedure is included.","Balanced textbook reaction equation, particle model, and labelled cell/organ-system diagram appropriate to the class.","Identify reactants and products in a provided textbook equation, then label a supplied biology diagram.",""+batch.board+" "+level+" chemistry reaction equation biology labelled diagram","In a chemical equation, what do the arrow and sides represent?",["Reactants change into products","The page number and chapter title","Only the temperature","A list of laboratory tools"],0,"The left side lists reactants and the right side lists products.")
    ]},
    {title:"Guided Revision & Exam Readiness",chapters:[
      chapter("AI voice walkthrough and concept check","Review the approved chapter concepts with a narrated step-by-step explanation and a unique check-in question after each concept.","Concept map linking definition, diagram, worked example and common misconception.","Write a short explanation of one concept and answer the mid-lesson check-in.",""+batch.board+" "+level+" chapter revision voice walkthrough","When should a learner ask a mid-lesson question?",["As soon as a concept is unclear","Only after the whole course ends","Never","Only after guessing"],0,"Asking at the point of confusion helps clarify the current concept."),
      chapter("Mixed practice and mistake analysis","Use a short, class-appropriate practice set, then explain the reasoning behind corrections.","A simple revision cycle: recall → solve → check → correct.","Complete the teacher-provided practice set and write one correction for each mistake.",""+batch.board+" "+level+" exam practice worked solutions","What is the most useful next step after finding a mistake?",["Understand the reason and correct the method","Hide the mistake","Repeat the same guess","Skip the topic"],0,"Understanding the reason helps prevent the same error.")
    ]}
  ]:[
    {title:"Foundation, Tools & Core Concepts",chapters:[
      chapter(subject+" foundations","Introduce the purpose, key vocabulary, common tools and core workflow for "+subject+". Level: "+level+".","Concept map: goal → core terms → tools → simple example.","Create a glossary of five terms and explain one example in your own words.",""+subject+" beginner foundations and tools tutorial","What should a learner establish before a practical project?",["The goal, key terms and required tools","A final result without a plan","A random tool list","An untested assumption"],0,"A clear goal and shared vocabulary make the project understandable."),
      chapter("Guided workflow and safe practice","Demonstrate the basic workflow with a small, reversible sample task. Explain quality, privacy and safety checks.","Workflow diagram: brief → prepare → build → test → reflect.","Follow the guided sample task and record the result, one issue and one improvement.",""+subject+" beginner step by step guided project","Why should a learner test a small sample first?",["To find issues early and reduce avoidable errors","To avoid understanding the task","To publish unfinished work","To skip feedback"],0,"A small test reveals problems before they affect a larger project.")
    ]},
    {title:"Practical Projects & Applied Learning",chapters:[
      chapter(subject+" hands-on project","Apply the concepts in a small, clearly scoped project. Use synthetic or public sample data and avoid sharing private information.","Project map: requirements → implementation → validation → evidence.",""+taskForSkill,""+subject+" practical project beginner tutorial","What makes practical evidence useful?",["A clear result with steps and explanation","Only a screenshot without context","An unsupported claim","A copied answer with no understanding"],0,"Useful evidence shows what was done and why."),
      chapter("Troubleshooting and improvement","Identify common failure modes, compare alternatives and improve the project using a simple checklist.","Issue → cause → test → correction → retest.","Document two test cases, one limitation and one improvement.",""+subject+" troubleshooting and project improvement","What should happen after a change is made?",["Retest the result against the requirement","Assume it works","Delete the evidence","Skip validation"],0,"Retesting checks that the change solved the issue.")
    ]},
    {title:"Portfolio, Review & Next Steps",chapters:[
      chapter("Portfolio and explanation","Prepare a concise portfolio entry explaining the brief, process, tools, result and limitations.","Portfolio outline: problem → process → outcome → reflection.","Prepare a one-page project summary and a short concept explanation.",""+subject+" portfolio project presentation","What should a portfolio explanation include?",["The problem, process, result and limitations","Only a claim of success","Private credentials","Unverified statistics"],0,"A credible portfolio explains both the work and its limits."),
      chapter("Concept viva and reflection practice","Practise explaining key decisions and responding to follow-up questions. This is preparation only; official assessment requires admin review.","Question → explanation → follow-up → reflection.","Record a written answer to three concept questions and reflect on one improvement.",""+subject+" concept viva interview practice","What does a concept viva check?",["Whether the learner can explain ideas and decisions","Only typing speed","Only attendance","A memorised title"],0,"A concept viva checks understanding and reasoning.")
    ]}
  ];
  return {version:"v102",contentStatus:"admin-review-required",reviewNote:"Starter blueprint generated for launch. Admin must verify exact board syllabus, lesson media and subject-specific assessment before treating it as a curated course.",modules};
}
async function ensureLaunchBatchBlueprints() {
  const lockRef=db.doc("system/batchBlueprintSeedV102");
  await db.runTransaction(async tx=>{
    const lock=await tx.get(lockRef);if(lock.exists&&lock.data().completed)return;
    const official=launchBatches(),refs=official.map(batch=>db.collection("batches").doc(batch.key));
    const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
    let updated=0;
    official.forEach((batch,index)=>{
      const snap=snapshots[index];if(!snap.exists)return;
      const data=snap.data()||{};
      if(data.syllabus&&Array.isArray(data.syllabus.modules)&&data.syllabus.modules.length)return;
      tx.set(refs[index],{syllabus:launchTeachingBlueprint(batch),blueprintVersion:"v102",blueprintUpdatedAt:FieldValue.serverTimestamp()},{merge:true});
      updated++;
    });
    tx.set(lockRef,{completed:true,expected:official.length,updated,updatedAt:FieldValue.serverTimestamp()},{merge:true});
  });
}

function batchSafeId(value) {
  const id = String(value || "").trim();
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(id)) fail("invalid-argument", "Batch ID मान्य नहीं है।");
  return id;
}
function defaultBatchThumbnail(batch = {}) {
  const board = String(batch.board || "").toLowerCase(), school = batch.type === "school-board" || /bihar|cbse/.test(board), bihar = /bihar/.test(board);
  const title = String(batch.subject || batch.skill || batch.batchName || batch.title || "StudyMeld").slice(0, 34);
  const themes = [
    [/web|coding|program|developer/i,"#071b4b","#087e8b","</>","WEB DEVELOPMENT"],
    [/mobile|app/i,"#16245d","#0b9b9a","▣","MOBILE APP"],
    [/ai|machine|ml|prompt/i,"#25105d","#087e9b","·","AI & INTELLIGENCE"],
    [/data|excel|finance/i,"#063d50","#0b9b75","▥","DATA & ANALYTICS"],
    [/cyber|security/i,"#101d43","#087e87","⬡","CYBER SECURITY"],
    [/ui|ux|graphic|design/i,"#541c75","#d34b83","◈","CREATIVE DESIGN"],
    [/cloud/i,"#104078","#08a2aa","C","CLOUD"],
    [/market|seo|social|sales|e-commerce|commerce/i,"#6b2454","#db713b","↗","DIGITAL GROWTH"],
    [/video|editing|podcast|copy|content/i,"#602b26","#bc4e66","▶","MEDIA STUDIO"],
    [/project|management/i,"#17475c","#4c9a78","◇","PROJECT MANAGEMENT"]
  ];
  const theme = school ? {a:bihar?"#064e3b":"#082f68",b:bihar?"#b58a26":"#087e83",icon:bihar?"·":"∑",tag:bihar?"BIHAR BOARD":"CBSE BOARD"} : (themes.find(x=>x[0].test(title)) ? {a:themes.find(x=>x[0].test(title))[1],b:themes.find(x=>x[0].test(title))[2],icon:themes.find(x=>x[0].test(title))[3],tag:themes.find(x=>x[0].test(title))[4]} : {a:"#25105d",b:"#087e9b",icon:"·",tag:"SKILL COURSE"});
  const safe = value => String(value).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const sub = school ? String(batch.className || batch.level || "Class 6–12") + " • " + (bihar?"BSEB":"CBSE") : "BASIC → ADVANCE PRO";
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+theme.a+'"/><stop offset="1" stop-color="'+theme.b+'"/></linearGradient><radialGradient id="gl"><stop stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="960" height="540" rx="28" fill="url(#g)"/><circle cx="760" cy="230" r="260" fill="url(#gl)"/><g fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"><circle cx="770" cy="250" r="170"/><circle cx="770" cy="250" r="125"/><path d="M590 250H950M770 70V430M645 125L895 375M895 125L645 375"/></g><rect x="48" y="42" width="230" height="42" rx="21" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".28"/><text x="70" y="70" fill="#fff" font-size="18" font-weight="800" letter-spacing="2">STUDYMELD AI</text><text x="52" y="185" fill="#fff" font-size="48" font-weight="900">'+safe(title)+'</text><text x="54" y="230" fill="#d9fff6" font-size="23" font-weight="700">'+safe(sub)+'</text><g transform="translate(770 250)"><circle r="100" fill="#fff" fill-opacity=".13" stroke="#fff" stroke-opacity=".65" stroke-width="4"/><circle r="78" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2"/><text text-anchor="middle" y="25" font-size="82" font-weight="900" fill="#fff">'+safe(theme.icon)+'</text></g><rect x="52" y="365" width="285" height="58" rx="14" fill="#f8d46a"/><text x="72" y="402" fill="#142d39" font-size="20" font-weight="900">'+safe(theme.tag)+'</text><rect x="52" y="452" width="856" height="2" fill="#fff" opacity=".3"/><text x="54" y="493" fill="#fff" font-size="19" font-weight="800">LAUNCH • 1 FEB 2027</text><text x="906" y="493" text-anchor="end" fill="#fff" font-size="16" font-weight="700">LEARN • BUILD • GROW</text></svg>';
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}
function publicBatch(docSnap) {
  const data = docSnap.data(), custom = String(data.thumbnail || data.thumbnailUrl || "").trim();
  const thumbnail = custom || defaultBatchThumbnail({ ...data, key: docSnap.id });
  const { quizQuestions, privateAnswers, syllabus: storedSyllabus, ...publicData } = data;
  // Generated v102 blueprints remain admin-only until an authorized reviewer approves them.
  const syllabus = storedSyllabus?.contentStatus === "admin-review-required" ? null : (storedSyllabus && Array.isArray(storedSyllabus.modules) ? {
    ...storedSyllabus,
    modules: data.syllabus.modules.map(module => ({
      ...module,
      chapters: (Array.isArray(module.chapters) ? module.chapters : []).map(chapter => ({
        ...chapter,
        quiz: (Array.isArray(chapter.quiz) ? chapter.quiz : []).map(question => {
          const { answer, correctAnswer, ...safeQuestion } = question || {};
          return safeQuestion;
        })
      }))
    }))
  } : storedSyllabus);
  return { ...publicData, syllabus, thumbnail, thumbnailUrl: thumbnail, startAt: data.startAt?.toDate ? data.startAt.toDate().toISOString() : (data.startAt || null), key: docSnap.id };
}
function cleanBatch(input, uid) {
  const key = batchSafeId(input.key || input.id);
  const title = String(input.batchName || input.title || "").trim().slice(0, 160);
  if (!title) fail("invalid-argument", "Batch title जरूरी है।");
  const price = Number(input.price || 0);
  if (!Number.isFinite(price) || price < 0 || price > 10000000) fail("invalid-argument", "Price मान्य नहीं है।");
  const startDate = String(input.startDate || "").slice(0, 10);
  const startAt = input.startAt ? new Date(input.startAt) : null;
  const quizStartAt = input.quizStartAt == null || input.quizStartAt === "" ? null : Number(input.quizStartAt);
  if (startAt && Number.isNaN(startAt.getTime())) fail("invalid-argument", "Start date/time मान्य नहीं है।");
  if (quizStartAt !== null && !Number.isFinite(quizStartAt)) fail("invalid-argument", "Quiz schedule मान्य नहीं है।");
  const thumbnail = String(input.thumbnail || input.thumbnailUrl || "").trim();
  if (thumbnail && !/^(https:\/\/|data:image\/(webp|jpeg|png);base64,)/i.test(thumbnail)) fail("invalid-argument", "Thumbnail must be a valid HTTPS image or compressed image data.");
  if (thumbnail.length > 850000) fail("invalid-argument", "Thumbnail image is too large; please compress it and try again.");
  const syllabus = input.syllabus && typeof input.syllabus === "object" ? input.syllabus : null;
  if (syllabus && JSON.stringify(syllabus).length > 500000) fail("invalid-argument", "Syllabus बहुत बड़ा है।");
  return {
    key, batchName: title, title, type: input.type === "school-board" ? "school-board" : "skill-course",
    track: String(input.track || "").slice(0, 80), board: String(input.board || "").slice(0, 80),
    className: String(input.className || "").slice(0, 40), level: String(input.level || "").slice(0, 80),
    subject: String(input.subject || "").slice(0, 120), skill: String(input.skill || "").slice(0, 120),
    batchMode: ["scheduled-quiz","quiz"].includes(String(input.batchMode || "").toLowerCase()) ? "scheduled-quiz" : "subject",
    quizStartAt, quizCloseAt: quizStartAt === null ? null : Number(input.quizCloseAt || quizStartAt + 48 * 60 * 60 * 1000),
    quizResultsAt: quizStartAt === null ? null : Number(input.quizResultsAt || input.quizCloseAt || quizStartAt + 48 * 60 * 60 * 1000),
    quizDuration: Math.max(1, Math.min(600, Number(input.quizDuration) || 30)),
    maxAttempts: ["scheduled-quiz","quiz"].includes(String(input.batchMode || "").toLowerCase()) ? 1 : (input.type !== "school-board" && input.certificateEligible === true ? 2 : 1),
    quizId: String(input.quizId || "").slice(0, 140), startDate,
    startAt: startAt ? Timestamp.fromDate(startAt) : null,
    thumbnail: String(input.thumbnail || input.thumbnailUrl || "").slice(0, 850000),
    thumbnailUrl: String(input.thumbnail || input.thumbnailUrl || "").slice(0, 850000),
    description: String(input.description || "").slice(0, 5000), price,
    medium: String(input.medium || input.language || "Hindi").slice(0, 30),
    language: String(input.language || input.medium || "Hindi").slice(0, 30),
    certificateEligible: input.type !== "school-board" && !["scheduled-quiz","quiz"].includes(String(input.batchMode || "").toLowerCase()) && input.certificateEligible === true,
    certificateCriteria: String(input.certificateCriteria || "").slice(0, 3000),
    certificateTemplate: input.certificateEligible === true && input.type !== "school-board" ? (() => { const t=input.certificateTemplate&&typeof input.certificateTemplate==="object"?input.certificateTemplate:{};const image=String(t.imageUrl||t.dataUrl||"").trim(),storagePath=String(t.storagePath||"").trim();if(image&&!/^(https:\/\/|data:image\/(webp|jpeg|png|svg\+xml);base64,)/i.test(image))fail("invalid-argument","Certificate template must be a valid HTTPS or image data URL.");if(image.length>850000)fail("invalid-argument","Certificate template image is too large.");if(storagePath&&!/^[A-Za-z0-9_-]{10,100}\/[A-Za-z0-9._-]{1,140}$/.test(storagePath))fail("invalid-argument","Certificate template storage path is invalid.");return image||storagePath?{name:String(t.name||"Batch Certificate Template").slice(0,160),...(image?{imageUrl:image}:{}),...(storagePath?{storagePath}:{})}:null;})() : null,
    certificateStatus: input.certificateEligible === true && input.type !== "school-board" ? "eligible" : "exam-prep-only",
    syllabus, status: ["open","scheduled","paused"].includes(String(input.status||""))?String(input.status):"open",
    adminCreated: true, published: input.published !== false && input.status !== "paused",
    updatedBy: uid, updatedAt: FieldValue.serverTimestamp()
  };
}
async function requireBatchEnrollment(uid, batchId) {
  const ref = db.collection("batchEnrollments").doc(uid + "_" + batchId);
  const snap = await ref.get();
  if (!snap.exists) fail("permission-denied", "इस batch में enrollment जरूरी है।");
  return { ref, data: snap.data() };
}


function batchChapterRows(batch){
 const modules=Array.isArray(batch?.syllabus?.modules)?batch.syllabus.modules:[];
 return modules.flatMap((module,mi)=>(Array.isArray(module.chapters)?module.chapters:[]).map((chapter,ci)=>({id:"m"+mi+"c"+ci,moduleTitle:String(module.title||"Module "+(mi+1)),chapter})));
}
function requireBatchStarted(batch){
 const raw=batch?.startAt||batch?.startDate||"";
 const start=raw?.toDate?raw.toDate().getTime():new Date(raw).getTime();
 if(Number.isFinite(start)&&start>Date.now()){
  const date=new Date(start).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kolkata"});
  fail("failed-precondition","यह Study Batch "+date+" को खुलेगा।");
 }
}
function batchProgressSummary(batch,progress={}){
 const chapters=batchChapterRows(batch),done=new Set(Array.isArray(progress.completedLessonIds)?progress.completedLessonIds:[]);
 return {lessonCount:chapters.length,completedLessonCount:chapters.filter(x=>done.has(x.id)).length,completedLessonIds:[...done],allLessonsComplete:chapters.length>0&&chapters.every(x=>done.has(x.id)),practicalStatus:progress.practicalSubmission?.status||"not_submitted",vivaStatus:progress.vivaSubmission?.status||"not_submitted",practicalSubmitted:Boolean(progress.practicalSubmission?.text),vivaSubmitted:Boolean(progress.vivaSubmission?.text)};
}
app.get("/api/batches/:batchId/progress", authenticate, async (req,res)=>{
 try{
  requireRegisteredStudent(req);const uid=req.user.uid,batchId=batchSafeId(req.params.batchId);
  await requireBatchEnrollment(uid,batchId);
  const batchSnap=await db.collection("batches").doc(batchId).get();if(!batchSnap.exists)fail("not-found","Batch नहीं मिला।");
  requireBatchStarted(batchSnap.data());
  const progressSnap=await db.collection("batchLearningProgress").doc(uid+"_"+batchId).get(),progress=progressSnap.exists?progressSnap.data():{};
  return res.json({data:{progress:batchProgressSummary(batchSnap.data(),progress)}});
 }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:400;return res.status(status).json({error:{code,message:error.message}});}
});
app.post("/api/batches/progress/lesson", authenticate, async (req,res)=>{
 try{
  requireRegisteredStudent(req);const uid=req.user.uid,d=req.body?.data||req.body||{},batchId=batchSafeId(d.batchId);
  await requireBatchEnrollment(uid,batchId);
  const batchSnap=await db.collection("batches").doc(batchId).get();if(!batchSnap.exists||batchSnap.data().published!==true)fail("not-found","Batch उपलब्ध नहीं है。");
  requireBatchStarted(batchSnap.data());
  const batch=batchSnap.data(),chapters=batchChapterRows(batch),chapter=chapters.find(x=>x.id===String(d.chapterId||""));
  if(!chapter)fail("invalid-argument","यह lesson इस batch के syllabus में नहीं है।");
  const practiceText=String(d.practiceText||"").trim();if(practiceText.length<20)fail("invalid-argument","Practice response कम-से-कम 20 characters का होना चाहिए।");
  const quiz=Array.isArray(chapter.chapter.quiz)?chapter.chapter.quiz:[],answers=d.answers&&typeof d.answers==="object"?d.answers:{};
  if(!quiz.length)fail("failed-precondition","इस lesson का quick-check quiz उपलब्ध नहीं है।");
  if(quiz.some((q,i)=>answers[i]===undefined||Number(answers[i])!==Number(q.answer)))fail("failed-precondition","Quick check में सभी उत्तर सही होने चाहिए। Lesson दोहराकर फिर submit करें।");
  const ref=db.collection("batchLearningProgress").doc(uid+"_"+batchId);
  let summary;
  await db.runTransaction(async tx=>{
   const snap=await tx.get(ref),old=snap.exists?snap.data():{},ids=new Set(Array.isArray(old.completedLessonIds)?old.completedLessonIds:[]);
   ids.add(chapter.id);const next={...old,uid,batchId,completedLessonIds:[...ids],lessonRecords:{...(old.lessonRecords||{}),[chapter.id]:{completed:true,practiceLength:practiceText.length,quizCorrect:quiz.length,quizTotal:quiz.length,completedAt:new Date().toISOString()}},updatedAt:FieldValue.serverTimestamp()};
   tx.set(ref,next,{merge:true});summary=batchProgressSummary(batch,next);
  });
  return res.json({data:{progress:summary}});
 }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:code==="invalid-argument"?400:code==="failed-precondition"?412:500;return res.status(status).json({error:{code,message:error.message}});}
});
app.post("/api/batches/progress/practical", authenticate, async (req,res)=>{
 try{
  requireRegisteredStudent(req);const uid=req.user.uid,d=req.body?.data||req.body||{},batchId=batchSafeId(d.batchId);
  await requireBatchEnrollment(uid,batchId);const batchSnap=await db.collection("batches").doc(batchId).get();
  if(!batchSnap.exists||batchSnap.data().certificateEligible!==true||batchSnap.data().type==="school-board")fail("failed-precondition","Practical assessment केवल certificate-enabled skill batches के लिए है।");
  requireBatchStarted(batchSnap.data());
  const text=String(d.submission||"").trim();if(text.length<80)fail("invalid-argument","Practical submission में कम-से-कम 80 characters लिखें।");
  const ref=db.collection("batchLearningProgress").doc(uid+"_"+batchId);
  await ref.set({uid,batchId,practicalSubmission:{text:text.slice(0,12000),status:"submitted",submittedAt:FieldValue.serverTimestamp()},updatedAt:FieldValue.serverTimestamp()},{merge:true});
  return res.json({data:{status:"submitted",message:"Practical work admin review के लिए भेज दिया गया।"}});
 }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:code==="invalid-argument"?400:code==="failed-precondition"?412:500;return res.status(status).json({error:{code,message:error.message}});}
});
app.post("/api/batches/progress/viva", authenticate, async (req,res)=>{
 try{
  requireRegisteredStudent(req);const uid=req.user.uid,d=req.body?.data||req.body||{},batchId=batchSafeId(d.batchId);
  await requireBatchEnrollment(uid,batchId);const batchSnap=await db.collection("batches").doc(batchId).get();
  if(!batchSnap.exists||batchSnap.data().certificateEligible!==true||batchSnap.data().type==="school-board")fail("failed-precondition","Concept viva केवल certificate-enabled skill batches के लिए है।");
  requireBatchStarted(batchSnap.data());
  const text=String(d.answer||"").trim();if(text.length<80)fail("invalid-argument","Concept viva answer में कम-से-कम 80 characters लिखें।");
  const prompt=String(d.prompt||"Explain the main concepts, one practical application, and one limitation of this skill.").slice(0,500);
  const ref=db.collection("batchLearningProgress").doc(uid+"_"+batchId);
  await ref.set({uid,batchId,vivaSubmission:{prompt,answer:text.slice(0,12000),status:"submitted",submittedAt:FieldValue.serverTimestamp()},updatedAt:FieldValue.serverTimestamp()},{merge:true});
  return res.json({data:{status:"submitted",message:"Concept viva answer admin review के लिए भेज दिया गया।"}});
 }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:code==="invalid-argument"?400:code==="failed-precondition"?412:500;return res.status(status).json({error:{code,message:error.message}});}
});
app.post("/api/admin/certificate-requests/:requestId/assessment", authenticate, async (req,res)=>{
 try{
  const uid=await requireAdmin(req),id=String(req.params.requestId||"");if(!/^[A-Za-z0-9_-]{1,250}$/.test(id))fail("invalid-argument","Request ID मान्य नहीं है।");
  const requestSnap=await db.collection("certificateRequests").doc(id).get();if(!requestSnap.exists)fail("not-found","Certificate request नहीं मिला。");
  const request=requestSnap.data();
  if(["approved","declined"].includes(request.status))fail("failed-precondition","Issued or closed certificate requests cannot be reassessed.");
  const progressRef=db.collection("batchLearningProgress").doc(request.uid+"_"+request.batchId),progressSnap=await progressRef.get();
  if(!progressSnap.exists)fail("failed-precondition","Learner progress अभी उपलब्ध नहीं है।");
  const d=req.body?.data||req.body||{},updates={reviewedBy:uid,reviewedAt:FieldValue.serverTimestamp()};
  for(const key of ["practicalStatus","vivaStatus"]){
   const value=d[key];if(value===undefined)continue;if(!["passed","needs_revision"].includes(value))fail("invalid-argument",key+" decision मान्य नहीं है。");
   const submission=key==="practicalStatus"?progressSnap.data().practicalSubmission:progressSnap.data().vivaSubmission;
   if(!submission?.text)fail("failed-precondition",key==="practicalStatus"?"Practical submission अभी जमा नहीं हुआ।":"Concept viva answer अभी जमा नहीं हुआ।");
   updates[key==="practicalStatus"?"practicalSubmission":"vivaSubmission"]={...submission,status:value,reviewedBy:uid,reviewedAt:FieldValue.serverTimestamp()};
  }
  if(!updates.practicalSubmission&&!updates.vivaSubmission)fail("invalid-argument","कम-से-कम एक assessment decision जरूरी है।");
  await progressRef.set(updates,{merge:true});
  return res.json({data:{ok:true,practicalStatus:updates.practicalSubmission?.status||progressSnap.data().practicalSubmission?.status||"not_submitted",vivaStatus:updates.vivaSubmission?.status||progressSnap.data().vivaSubmission?.status||"not_submitted"}});
 }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:code==="invalid-argument"?400:code==="failed-precondition"?412:500;return res.status(status).json({error:{code,message:error.message}});}
});

app.get("/api/batches", async (_req, res) => {
  try {
    await ensureLaunchBatches();
    await ensureLaunchBatchBlueprints();
    const snap = await db.collection("batches").where("published", "==", true).get();
    const batches = snap.docs.map(publicBatch).sort((a, b) =>
      String(a.startDate || "").localeCompare(String(b.startDate || "")) ||
      String(a.batchName || a.title || "").localeCompare(String(b.batchName || b.title || "")));
    return res.json({ data: { batches } });
  } catch (error) {
    console.error("Public batch catalog error:", error);
    return res.status(503).json({ error: { code: "unavailable", message: "Batch catalog अभी उपलब्ध नहीं है।" } });
  }
});
app.get("/api/admin/batch-roster", authenticate, async (req,res) => {
  try {
    await requireAdmin(req);
    const [batchSnap,enrollmentSnap] = await Promise.all([db.collection("batches").get(),db.collection("batchEnrollments").get()]);
    const enrollments = enrollmentSnap.docs.map(docSnap => {
      const row=docSnap.data(), enrolledAt=row.enrolledAt?.toDate?.()?.toISOString?.() || null;
      return { uid:String(row.uid||""), batchId:String(row.batchId||""), studentName:String(row.studentName||"Student").slice(0,100), city:String(row.city||"").slice(0,100), status:String(row.status||"active"), enrolledAt };
    });
    const batches = batchSnap.docs.map(docSnap => {
      const data=docSnap.data(), id=docSnap.id, students=enrollments.filter(row=>row.batchId===id&&row.status!=="withdrawn");
      return { id, batchName:String(data.batchName||data.title||data.skill||"Untitled Batch").slice(0,160), board:String(data.board||data.type||"").slice(0,80), className:String(data.className||data.level||"").slice(0,40), published:data.published===true, enrolledCount:students.length, students };
    }).sort((a,b)=>a.batchName.localeCompare(b.batchName));
    return res.json({data:{batches,totalEnrollments:enrollments.length}});
  } catch(error) { const code=error.code||"internal",status=code==="permission-denied"?403:500;return res.status(status).json({error:{code,message:error.message}}); }
});
app.post("/api/admin/announcements", authenticate, async (req,res) => {
  try {
    const uid=await requireAdmin(req), d=req.body?.data||req.body||{}, title=String(d.title||"").trim().slice(0,140), body=String(d.body||"").trim().slice(0,4000), batchId=d.batchId?batchSafeId(d.batchId):"";
    if(title.length<3||body.length<5)fail("invalid-argument","Add an announcement title and message.");
    let batchName="";
    if(batchId){const batchSnap=await db.collection("batches").doc(batchId).get();if(!batchSnap.exists)fail("not-found","Selected batch was not found.");batchName=String(batchSnap.data().batchName||batchSnap.data().title||"").slice(0,160);}
    const ref=await db.collection("notices").add({title,body,target:batchId?"batch":"all",batchId:batchId||null,batchName,createdBy:uid,createdAt:FieldValue.serverTimestamp(),status:"published"});
    await recordAdminActivity(uid,"broadcast-announcement","announcement",ref.id,{title,target:batchId?"batch":"all",batchId});
    return res.json({data:{ok:true,id:ref.id,target:batchId?"batch":"all",batchName}});
  } catch(error) { const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:code==="invalid-argument"?400:500;return res.status(status).json({error:{code,message:error.message}}); }
});
app.get("/api/admin/batches/:batchId",authenticate,async(req,res)=>{
  try{
    await requireAdmin(req);
    const id=batchSafeId(req.params.batchId),snap=await db.collection("batches").doc(id).get();
    if(!snap.exists)fail("not-found","Batch नहीं मिला।");
    const batch={...snap.data(),key:id};
    if(batch.certificateTemplate?.storagePath){try{batch.certificateTemplate={...batch.certificateTemplate,previewUrl:await signedStorageUrl(batch.certificateTemplate.storagePath,1800)};}catch(error){console.warn("Batch certificate preview signing failed:",error.message);}}
    return res.json({data:{batch}});
  }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:code==="not-found"?404:code==="invalid-argument"?400:500;return res.status(status).json({error:{code,message:error.message}});}
});
app.post("/api/admin/batches/:batchId/syllabus-approval", authenticate, async (req, res) => {
  try {
    const uid = req.user.uid;
    if (!["admin", "superadmin"].includes(String(await roleOf(uid) || "").toLowerCase())) fail("permission-denied", "केवल Admin या Super Admin syllabus approve कर सकता है।");
    const batchId = batchSafeId(req.params.batchId);
    const ref = db.collection("batches").doc(batchId), snap = await ref.get();
    if (!snap.exists) fail("not-found", "Batch नहीं मिला।");
    const syllabus = snap.data().syllabus;
    if (!syllabus || !Array.isArray(syllabus.modules) || !syllabus.modules.length) fail("failed-precondition", "Review के लिए syllabus उपलब्ध नहीं है।");
    if (syllabus.contentStatus !== "admin-review-required") fail("failed-precondition", "यह syllabus pending admin review में नहीं है।");
    await ref.update({
      "syllabus.contentStatus": "approved",
      "syllabus.reviewedBy": uid,
      "syllabus.reviewedAt": FieldValue.serverTimestamp()
    });
    await recordAdminActivity(uid, "approve-syllabus", "batch", batchId, { title: snap.data().batchName || snap.data().title || "" });
    return res.json({ data: { ok: true, batchId, contentStatus: "approved" } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : code === "not-found" ? 404 : code === "failed-precondition" ? 412 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.post("/api/admin/batches", authenticate, async (req, res) => {
  try {
    const uid = await requireAdmin(req);
    const input = req.body?.data && typeof req.body.data === "object" ? req.body.data : req.body || {};
    const batch = cleanBatch(input, uid);
    if(batch.batchMode==="scheduled-quiz"&&(!Number.isFinite(batch.quizStartAt)||batch.quizStartAt<=0))fail("invalid-argument","Quiz date और start time जरूरी हैं।");
    batch.status=["open","scheduled","paused"].includes(String(input.status||""))?String(input.status):"open";
    const ref = db.collection("batches").doc(batch.key);
    const previous = await ref.get();
    const generatedQuestions = Array.isArray(input.quizQuestions) ? input.quizQuestions : [];
    const needsFinalQuiz=batch.batchMode==="scheduled-quiz"||batch.certificateEligible===true;
    if(needsFinalQuiz&&!generatedQuestions.length&&!batch.quizId)fail("failed-precondition","इस batch के लिए generated final MCQ paper जरूरी है।");
    if (generatedQuestions.length && needsFinalQuiz) {
      if (generatedQuestions.length < 5 || generatedQuestions.length > 200) fail("invalid-argument", "Final MCQ paper में 5 से 200 questions जरूरी हैं।");
      const quizRef = db.collection("quizzes").doc();
      let totalMarks = 0;
      generatedQuestions.forEach((q,i)=>{const opts=Array.isArray(q.options)?q.options:[];if(!String(q.question||q.text||"").trim()||opts.length!==4||!Number.isInteger(Number(q.answer))||Number(q.answer)<0||Number(q.answer)>3)fail("invalid-argument","Generated MCQ "+(i+1)+" की question, four options या answer जाँचें।");totalMarks+=Number(q.marks||1);});
      const scheduled=batch.batchMode==="scheduled-quiz",startMs=scheduled?Number(batch.quizStartAt):Date.now(),closeMs=scheduled?Number(batch.quizCloseAt):null;
      const quizData={title:batch.batchName,subject:batch.subject||batch.skill||"General",topic:batch.subject||batch.skill||"",className:batch.className||"General",duration:batch.quizDuration,questionCount:generatedQuestions.length,totalMarks,quizType:"objective",status:"published",batchOnly:true,batchId:batch.key,createdBy:uid,createdAt:FieldValue.serverTimestamp(),publishedAt:Timestamp.fromMillis(startMs),...(scheduled?{closesAt:Timestamp.fromMillis(closeMs),resultsAt:Timestamp.fromMillis(closeMs)}:{})};
      await quizRef.set(quizData);
      const writer=db.bulkWriter();
      generatedQuestions.forEach((q,i)=>{const text=String(q.question||q.text||"").trim(),options=q.options.map(x=>String(x).trim()),answer=Number(q.answer),marks=Number(q.marks||1);if(!Number.isFinite(marks)||marks<=0||marks>100)fail("invalid-argument","MCQ marks must be between 1 and 100.");writer.set(quizRef.collection("publicQuestions").doc(String(i)),{text,type:"objective",options,marks,index:i,topic:String(q.topic||batch.subject||batch.skill||"General"),difficulty:["easy","medium","hard"].includes(q.difficulty)?q.difficulty:"medium"});writer.set(quizRef.collection("privateAnswers").doc(String(i)),{answer,explanation:String(q.explanation||"").slice(0,2000),marks,type:"objective"});});
      await writer.close();
      const oldQuizId=String(previous.exists?previous.data().quizId||"":"");
      if(oldQuizId&&oldQuizId!==quizRef.id){await db.collection("quizzes").doc(oldQuizId).set({status:"archived",archivedAt:FieldValue.serverTimestamp()},{merge:true});}
      batch.quizId=quizRef.id;
    }
    // Public catalog responses intentionally omit pending blueprints; preserve the server copy on routine edits.
    if (previous.exists) {
      const existingSyllabus = previous.data().syllabus || null;
      const emptyPlaceholder = batch.syllabus && Array.isArray(batch.syllabus.modules) && batch.syllabus.modules.length === 0;
      if (!batch.syllabus || (emptyPlaceholder && existingSyllabus?.contentStatus === "admin-review-required")) {
        batch.syllabus = existingSyllabus;
      }
    }
    await ref.set({ ...batch, ...(previous.exists ? {} : { createdBy: uid, createdAt: FieldValue.serverTimestamp() }) }, { merge: true });
    await recordAdminActivity(uid, previous.exists ? "update" : "create", "batch", batch.key, { title: batch.batchName || batch.title });
    return res.json({ data: { batch: { ...batch, key: batch.key, startAt: batch.startAt?.toDate ? batch.startAt.toDate().toISOString() : null } } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : code === "invalid-argument" ? 400 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.delete("/api/admin/batches/:batchId", authenticate, async (req, res) => {
  try {
    const uid = await requireAdmin(req), id = batchSafeId(req.params.batchId);
    await db.collection("batches").doc(id).delete();
    await recordAdminActivity(uid, "delete", "batch", id);
    return res.json({ data: { ok: true, batchId: id } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : code === "invalid-argument" ? 400 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.get("/api/batches/my-enrollments", authenticate, async (req, res) => {
  try {
    requireRegisteredStudent(req);
    const snap = await db.collection("batchEnrollments").where("uid", "==", req.user.uid).get();
    return res.json({ data: { enrollments: snap.docs.map(x => ({ ...x.data(), key: x.data().batchId })) } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.post("/api/batches/enroll", authenticate, async (req, res) => {
  try {
    const uid = req.user.uid;
    requireRegisteredStudent(req);
    const d = req.body?.data || req.body || {}, batchId = batchSafeId(d.batchId);
    const batchSnap = await db.collection("batches").doc(batchId).get();
    if (!batchSnap.exists || batchSnap.data().published !== true) fail("not-found", "यह batch अब उपलब्ध नहीं है।");
    const studentName = String(d.studentName || req.user.name || "").trim().replace(/\s+/g," ").slice(0, 100);
    const fatherName = String(d.fatherName || "").trim().replace(/\s+/g," ").slice(0, 100);
    const parentMobile = String(d.parentMobile || "").replace(/\D/g, "");
    const city = String(d.city || "").trim().replace(/\s+/g," ").slice(0, 100);
    if (studentName.length < 2) fail("invalid-argument", "Student name जरूरी है।");
    if (fatherName.length < 2) fail("invalid-argument", "Father's name जरूरी है।");
    if (!/^\d{10}$/.test(parentMobile)) fail("invalid-argument", "Parent mobile number ठीक 10 digits का होना चाहिए।");
    if (city.length < 2) fail("invalid-argument", "City / District जरूरी है।");
    const enrollment = {
      uid, batchId, batchTitle: String(batchSnap.data().batchName || batchSnap.data().title || "").slice(0, 160),
      studentName, fatherName, parentMobile, city,
      enrolledAt: FieldValue.serverTimestamp(), status: "active"
    };
    const ref = db.collection("batchEnrollments").doc(uid + "_" + batchId);
    await ref.set(enrollment, { merge: true });
    return res.json({ data: { enrollment: { ...enrollment, enrolledAt: new Date().toISOString() } } });
  } catch (error) {
    const code = error.code || "internal", status = code === "unauthenticated" ? 401 : code === "permission-denied" ? 403 : code === "not-found" ? 404 : code === "invalid-argument" ? 400 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.get("/api/batches/my-exam-results", authenticate, async (req,res)=>{
  try{
    requireRegisteredStudent(req);
    const snap=await db.collection("batchExamResults").where("uid","==",req.user.uid).get();
    const results=await Promise.all(snap.docs.map(async x=>{const d=x.data(),batchSnap=await db.collection("batches").doc(String(d.batchId||"")).get(),batch=batchSnap.exists?batchSnap.data():{},releaseAt=Number(batch.quizResultsAt||batch.quizCloseAt||0),locked=["scheduled-quiz","quiz"].includes(batch.batchMode)&&(!releaseAt||Date.now()<releaseAt);return locked?{batchId:d.batchId,attemptCount:Number(d.attemptCount||0),maxAttempts:Number(d.maxAttempts||0),feedbackReleased:false,releaseAt}:{batchId:d.batchId,attemptCount:Number(d.attemptCount||0),maxAttempts:Number(d.maxAttempts||0),score:Number(d.bestScore??d.score??0),totalMarks:Number(d.bestTotalMarks??d.totalMarks??0),percentage:Number(d.bestPercentage??d.percentage??0),mistakes:Array.isArray(d.mistakes)?d.mistakes:[],feedbackReleased:true,lastAttemptAt:d.lastAttemptAt?.toDate?.().toISOString?.()||null};}));
    return res.json({data:{results}});
  }catch(error){const code=error.code||"internal",status=code==="permission-denied"?403:500;return res.status(status).json({error:{code,message:error.message}});}
});
app.post("/api/batches/submit-exam", authenticate, async (req, res) => {
  try {
    const uid = req.user.uid;
    requireRegisteredStudent(req);
    const d = req.body?.data || req.body || {}, batchId = batchSafeId(d.batchId);
    const { data: enrollment } = await requireBatchEnrollment(uid, batchId);
    const batchSnap = await db.collection("batches").doc(batchId).get();
    if (!batchSnap.exists || batchSnap.data().published !== true) fail("not-found", "Batch उपलब्ध नहीं है।");
    const batch = batchSnap.data();
    if (batch.batchMode !== "scheduled-quiz") requireBatchStarted(batch);
    if (batch.batchMode === "scheduled-quiz" && (Date.now() < Number(batch.quizStartAt || 0) || Date.now() > Number(batch.quizCloseAt || 0))) fail("failed-precondition", "यह scheduled exam अभी खुला नहीं है या इसकी 48-hour window बंद हो चुकी है।");
    const quizId = String(batch.quizId || "").trim();
    if (!quizId) fail("failed-precondition", "इस batch के साथ published final exam link नहीं है।");
    if (d.quizId && String(d.quizId) !== quizId) fail("permission-denied", "यह Quiz इस batch का configured final exam नहीं है।");
    const quizRef = db.collection("quizzes").doc(quizId), quizSnap = await quizRef.get();
    if (!quizSnap.exists || quizSnap.data().status !== "published") fail("not-found", "Published final exam नहीं मिला।");
    const quizAttemptRef=quizRef.collection("attempts").doc(uid),quizAttemptSnap=await quizAttemptRef.get();
    if(!quizAttemptSnap.exists||quizAttemptSnap.data().status!=="started")fail("failed-precondition","पहले scheduled batch exam start करें।");
    const attemptExpiry=quizAttemptSnap.data().expiresAt?.toMillis?.()||0;
    if(!attemptExpiry||Date.now()>attemptExpiry)fail("deadline-exceeded","Exam की timer अवधि समाप्त हो गई है।");
    const answerMap = d.answers && typeof d.answers === "object" ? d.answers : {};
    const questionsSnap = await quizRef.collection("privateAnswers").get();
    const publicQuestionsSnap = await quizRef.collection("publicQuestions").get();
    const publicById = new Map(publicQuestionsSnap.docs.map(x=>[x.id,x.data()]));
    const questionDocs = questionsSnap.docs.sort((a, b) => Number(a.id) - Number(b.id));
    if (!questionDocs.length) fail("failed-precondition", "Exam answer key उपलब्ध नहीं है।");
    let totalMarks = 0, earnedMarks = 0;
    const mistakes = [];
    questionDocs.forEach((qDoc, i) => {
      const q = qDoc.data(), pub=publicById.get(qDoc.id)||{}, marks = Number(q.marks || 1);
      totalMarks += marks;
      const supplied = answerMap[qDoc.id] ?? answerMap[i];
      if (q.type !== "objective") fail("failed-precondition", "Batch final exam में केवल server-graded objective questions supported हैं।");
      const correct = supplied !== undefined && supplied !== null && supplied !== "" && Number.isInteger(Number(supplied)) && Number(supplied) === Number(q.answer);
      if (correct) earnedMarks += marks;
      else mistakes.push({ questionIndex: Number(qDoc.id), question:String(pub.text||"").slice(0,2000), options:Array.isArray(pub.options)?pub.options:[], selectedAnswer: supplied ?? null, correctAnswer: q.answer, explanation:String(q.explanation||"").slice(0,2000), topic: String(pub.topic || "").slice(0, 160), marks });
    });
    if (Object.keys(answerMap).length > questionDocs.length) fail("invalid-argument", "Answer payload मान्य नहीं है।");
    const percentage = totalMarks ? Math.round(earnedMarks / totalMarks * 10000) / 100 : 0;
    const resultRef = db.collection("batchExamResults").doc(uid + "_" + batchId);
    let attemptCount = 0, bestScore = 0, bestTotalMarks = 0, bestPercentage = 0, bestAttemptNumber = 0;
    await db.runTransaction(async tx => {
      const prior = await tx.get(resultRef);
      const quizAttempt=await tx.get(quizAttemptRef);
      if(!quizAttempt.exists||quizAttempt.data().status!=="started")fail("failed-precondition","यह exam attempt पहले ही submit या बंद हो चुका है।");
      const old = prior.exists ? prior.data() : {};
      const configuredAttempts = Number(batch.maxAttempts || (batch.batchMode === "scheduled-quiz" ? 1 : (batch.certificateEligible === true ? 2 : 1)));
      const maxAttempts = batch.certificateEligible === true && batch.batchMode !== "scheduled-quiz" ? Math.min(2, Math.max(1, configuredAttempts)) : configuredAttempts;
      const attempts = Number(old.attemptCount || 0);
      if (attempts >= maxAttempts) fail("resource-exhausted", maxAttempts === 1 ? "इस scheduled leaderboard quiz में केवल 1 attempt allowed है। आपका attempt पहले ही submit हो चुका है।" : "आपके दोनों certificate exam attempts पूरे हो चुके हैं।");
      if(Number(quizAttempt.data().attemptNumber||1)!==attempts+1)fail("failed-precondition","यह exam attempt अब current नहीं है।");
      attemptCount = attempts + 1;
      const previousBest = Number(old.bestPercentage || 0);
      const isBest = !prior.exists || percentage > previousBest;
      bestPercentage = Math.max(previousBest, percentage);
      bestScore = isBest ? earnedMarks : Number(old.bestScore ?? old.score ?? earnedMarks);
      bestTotalMarks = isBest ? totalMarks : Number(old.bestTotalMarks ?? old.totalMarks ?? totalMarks);
      bestAttemptNumber = isBest ? attemptCount : Number(old.bestAttemptNumber || attempts || 1);
      tx.set(resultRef, {
        uid, batchId, batchTitle: String(batch.batchName || batch.title || "").slice(0, 160),
        studentName: String(enrollment.studentName || req.user.name || "Student").slice(0, 100),
        fatherName: String(enrollment.fatherName || "").slice(0, 100),
        quizId, maxAttempts, attemptCount, score: earnedMarks, totalMarks, percentage,
        bestScore, bestTotalMarks, bestPercentage, bestAttemptNumber,
        mistakes, lastAttemptAt: FieldValue.serverTimestamp(),
        attempts: [...(Array.isArray(old.attempts) ? old.attempts : []), { attempt: attempts + 1, score: earnedMarks, totalMarks, percentage, submittedAt: new Date().toISOString() }]
      }, { merge: true });
      tx.set(quizAttemptRef,{status:"submitted",submittedAt:FieldValue.serverTimestamp(),score:earnedMarks,totalMarks,percentage},{merge:true});
    });
    let certificateRequestId = null;
    if (batch.batchMode !== "scheduled-quiz" && batch.type !== "school-board" && batch.certificateEligible === true && attemptCount <= 2 && bestPercentage >= 75) {
      certificateRequestId = uid + "_" + batchId;
      const requestRef = db.collection("certificateRequests").doc(certificateRequestId);
      const existingRequest = await requestRef.get();
      if (!existingRequest.exists || !["approved", "declined"].includes(existingRequest.data().status)) {
        await requestRef.set({
          uid, batchId, batchTitle: String(batch.batchName || batch.title || "").slice(0, 160),
          studentName: String(enrollment.studentName || req.user.name || "Student").slice(0, 100),
          fatherName: String(enrollment.fatherName || "").slice(0, 100),
          score: bestScore, totalMarks: bestTotalMarks, percentage: bestPercentage,
          attempt: bestAttemptNumber + "/2", attemptCount: bestAttemptNumber,
          certificateTemplate: batch.certificateTemplate || null,
          status: "pending", approvalState: "pending_admin_approval", updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
      }
    }
    const responseMaxAttempts = batch.batchMode === "scheduled-quiz" ? 1 : batch.certificateEligible === true ? Math.min(2, Math.max(1, Number(batch.maxAttempts || 2))) : Math.max(1, Number(batch.maxAttempts || 1));
    const attemptsRemaining = Math.max(0, responseMaxAttempts - attemptCount);
    const scheduledResultsAt = Number(batch.quizResultsAt || batch.quizCloseAt || 0);
    const feedbackReleased = attemptsRemaining === 0
      && (!["scheduled-quiz","quiz"].includes(batch.batchMode) || (scheduledResultsAt > 0 && Date.now() >= scheduledResultsAt));
    if(batch.batchMode==="scheduled-quiz"||batch.batchMode==="quiz"){
      if(!feedbackReleased)return res.json({data:{submitted:true,attemptNumber:1,feedbackReleased:false,releaseAt:scheduledResultsAt}});
      return res.json({data:{submitted:true,attemptNumber:1,feedbackReleased:true,releaseAt:scheduledResultsAt,score:earnedMarks,totalMarks,percentage,bestScore,bestPercentage,bestTotalMarks,bestAttemptNumber,mistakes}});
    }
    return res.json({ data: { attemptCount, maxAttempts: responseMaxAttempts, attemptsRemaining, score: earnedMarks, totalMarks, percentage, bestPercentage, bestScore, bestTotalMarks, bestAttemptNumber, ...(feedbackReleased ? { mistakes } : {}), feedbackReleased, certificateRequestId } });
  } catch (error) {
    const code = error.code || "internal", status = code === "unauthenticated" ? 401 : code === "permission-denied" ? 403 : code === "not-found" ? 404 : code === "invalid-argument" ? 400 : code === "failed-precondition" ? 412 : code === "resource-exhausted" ? 429 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.get("/api/batches/my-certificates", authenticate, async (req, res) => {
  try {
    requireRegisteredStudent(req);
    const snap = await db.collection("issuedCertificates").where("uid", "==", req.user.uid).get();
    const certificates = await Promise.all(snap.docs.map(async docSnap => {
      const item = docSnap.data();
      let templateUrl = item.template?.imageUrl || "";
      if (!templateUrl && item.template?.storagePath) {
        try { templateUrl = await signedStorageUrl(item.template.storagePath, 3600); } catch (error) { console.warn("Certificate template signing failed:", error.message); }
      }
      return { id: docSnap.id, ...item, templateUrl };
    }));
    return res.json({ data: { certificates } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.get("/api/batches/:batchId/leaderboard", authenticate, async (req, res) => {
  try {
    requireRegisteredStudent(req);
    const batchId = batchSafeId(req.params.batchId);
    const viewerUid = req.user.uid;
    await requireBatchEnrollment(viewerUid, batchId);
    const batchSnap=await db.collection("batches").doc(batchId).get();
    if(!batchSnap.exists)fail("not-found","Batch नहीं मिला।");
    const batch=batchSnap.data(),releaseAt=Number(batch.quizResultsAt||batch.quizCloseAt||0);
    if(batch.batchMode==="scheduled-quiz"&&(!releaseAt||Date.now()<releaseAt))return res.status(423).json({error:{code:"failed-precondition",message:"Leaderboard, marks और mistake analysis 48-hour quiz window पूरी होने के बाद एक साथ जारी होंगे।",releaseAt}});
    const snap = await db.collection("batchExamResults").where("batchId", "==", batchId).get();
    const all=snap.docs.map(docSnap=>({id:docSnap.id,...docSnap.data()}));
    const rows = all.map(x => ({ studentName: x.studentName || "Student", score: Number(x.bestScore ?? x.score ?? 0),
      percentage: Number(x.bestPercentage ?? x.percentage ?? 0), attemptCount: Number(x.attemptCount || 0), isMe: Boolean(viewerUid && viewerUid === x.uid) }))
      .sort((a, b) => b.percentage - a.percentage || b.score - a.score || a.studentName.localeCompare(b.studentName))
      .slice(0, 100).map((x, i) => ({ ...x, rank: i + 1 }));
    const mine=viewerUid?all.find(x=>x.uid===viewerUid):null;
    const mineMaxAttempts = Number(mine?.maxAttempts || batch.maxAttempts || 1);
    const mineAttemptsComplete = Boolean(mine && Number(mine.attemptCount || 0) >= mineMaxAttempts);
    const scheduledAnalysisReleased = batch.batchMode !== "scheduled-quiz" || (releaseAt > 0 && Date.now() >= releaseAt);
    const revealMyAnalysis = Boolean(mine && mineAttemptsComplete && scheduledAnalysisReleased);
    return res.json({ data: { batchId, rows, resultsReleased: true, myAnalysis: revealMyAnalysis?{score:mine.bestScore??mine.score,totalMarks:mine.bestTotalMarks??mine.totalMarks,percentage:mine.bestPercentage??mine.percentage,mistakes:mine.mistakes||[],attemptCount:mine.attemptCount,maxAttempts:mineMaxAttempts}:null } });
  } catch (error) {
    const code = error.code || "invalid-argument";
    const status = code === "unauthenticated" ? 401 : code === "permission-denied" ? 403 : code === "not-found" ? 404 : 400;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.get("/api/admin/certificate-requests", authenticate, async (req, res) => {
  try {
    await requireAdmin(req);
    const snap = await db.collection("certificateRequests").get();
    const requests = await Promise.all(snap.docs.map(async x => {
      const item={id:x.id,...x.data()},[batchSnap,progressSnap,resultSnap]=await Promise.all([
        db.collection("batches").doc(item.batchId).get(),
        db.collection("batchLearningProgress").doc(item.uid+"_"+item.batchId).get(),
        db.collection("batchExamResults").doc(item.uid+"_"+item.batchId).get()
      ]);
      const batch=batchSnap.exists?batchSnap.data():{},progress=progressSnap.exists?progressSnap.data():{},exam=resultSnap.exists?resultSnap.data():{};
      return {...item,progress:batchProgressSummary(batch,progress),exam:{attemptCount:Number(exam.attemptCount||0),maxAttempts:Number(exam.maxAttempts||batch.maxAttempts||2),bestPercentage:Number(exam.bestPercentage??exam.percentage??0)},submissions:{practical:progress.practicalSubmission?.text||"",viva:progress.vivaSubmission?.answer||""}};
    })).then(rows=>rows.sort((a,b)=>String(b.updatedAt?.toDate?.()||"").localeCompare(String(a.updatedAt?.toDate?.()||""))));
    const template = await db.doc("system/certificateTemplate").get();
    return res.json({ data: { requests, template: template.exists ? template.data() : null } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.post("/api/admin/certificate-template", authenticate, async (req, res) => {
  try {
    const uid = await requireAdmin(req), d = req.body?.data || req.body || {};
    const template = { name: String(d.name || "").slice(0, 160), imageUrl: String(d.imageUrl || "").slice(0, 2000),
      storagePath: String(d.storagePath || "").slice(0, 500), updatedBy: uid, updatedAt: FieldValue.serverTimestamp() };
    if (!template.name || (!template.imageUrl && !template.storagePath)) fail("invalid-argument", "Certificate template metadata जरूरी है।");
    await db.doc("system/certificateTemplate").set(template, { merge: true });
    return res.json({ data: { ok: true, template: { ...template, updatedAt: new Date().toISOString() } } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : code === "invalid-argument" ? 400 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
  }
});
app.post("/api/admin/certificate-requests/:requestId/decision", authenticate, async (req, res) => {
  try {
    const uid = await requireAdmin(req), id = String(req.params.requestId || "");
    if (!/^[A-Za-z0-9_-]{1,250}$/.test(id)) fail("invalid-argument", "Request ID मान्य नहीं है।");
    const decision = String(req.body?.data?.decision || req.body?.decision || "");
    if (!["approved", "declined"].includes(decision)) fail("invalid-argument", "Decision approved या declined होना चाहिए।");
    const ref = db.collection("certificateRequests").doc(id), snap = await ref.get();
    if (!snap.exists) fail("not-found", "Certificate request नहीं मिला।");
    const request = snap.data();
    if(decision==="approved"){
      const [batchSnap,progressSnap,resultSnap]=await Promise.all([
        db.collection("batches").doc(request.batchId).get(),
        db.collection("batchLearningProgress").doc(request.uid+"_"+request.batchId).get(),
        db.collection("batchExamResults").doc(request.uid+"_"+request.batchId).get()
      ]);
      if(!batchSnap.exists)fail("failed-precondition","Certificate batch अब उपलब्ध नहीं है।");
      const batch=batchSnap.data(),progress=progressSnap.exists?progressSnap.data():{},exam=resultSnap.exists?resultSnap.data():{};
      if(batch.type==="school-board"||batch.certificateEligible!==true)fail("failed-precondition","इस batch में skill certificate enabled नहीं है।");
      const summary=batchProgressSummary(batch,progress);
      if(!summary.allLessonsComplete)fail("failed-precondition","Certificate approval से पहले सभी syllabus lessons server पर complete होने चाहिए ("+summary.completedLessonCount+"/"+summary.lessonCount+")।");
      if(progress.practicalSubmission?.status!=="passed")fail("failed-precondition","Practical work को Admin द्वारा Passed mark करना जरूरी है।");
      if(progress.vivaSubmission?.status!=="passed")fail("failed-precondition","Concept viva को Admin द्वारा Passed mark करना जरूरी है।");
      const attempts=Number(exam.attemptCount||0),maximum=Number(batch.maxAttempts||2),percentage=Number(exam.bestPercentage??exam.percentage??0);
      if(attempts<1||attempts>2||attempts>maximum)fail("failed-precondition","Final exam attempts की सीमा अधिकतम 2 है; valid submitted result जरूरी है।");
      if(percentage<75)fail("failed-precondition","Certificate के लिए best final-exam score कम-से-कम 75% होना चाहिए।");
    }
    if (["approved", "declined"].includes(request.status)) {
      if (request.status === decision) return res.json({ data: { ok: true, status: request.status, verificationId: request.verificationId || null } });
      fail("failed-precondition", "यह certificate request पहले ही review हो चुका है।");
    }
    const [templateSnap,batchTemplateSnap] = await Promise.all([
      db.doc("system/certificateTemplate").get(),
      db.collection("batches").doc(request.batchId).get()
    ]);
    const chosenTemplate=request.certificateTemplate||(batchTemplateSnap.exists?batchTemplateSnap.data().certificateTemplate:null)||(templateSnap.exists?templateSnap.data():null);
    if (decision === "approved" && !chosenTemplate) fail("failed-precondition", "इस batch के लिए Certificate Template upload करें।");
    let verificationId = request.verificationId || null;
    if (decision === "approved" && !verificationId) verificationId = "SM-" + new Date().getFullYear() + "-" + require("crypto").randomBytes(4).toString("hex").toUpperCase();
    const issued = { status: decision, reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp(),
      ...(decision === "approved" ? { verificationId, certificateTemplate: chosenTemplate, issuedAt: FieldValue.serverTimestamp() } : {}) };
    await ref.set(issued, { merge: true });
    if (decision === "approved") await db.collection("issuedCertificates").doc(verificationId).set({
      verificationId, uid: request.uid, batchId: request.batchId, batchTitle: request.batchTitle,
      studentName: request.studentName, fatherName: request.fatherName || "", percentage: request.percentage,
      template: chosenTemplate, status: "issued", issuedAt: FieldValue.serverTimestamp(), issuedBy: uid
    });
    await recordAdminActivity(uid, decision, "certificate", id, { verificationId });
    return res.json({ data: { ok: true, status: decision, verificationId } });
  } catch (error) {
    const code = error.code || "internal", status = code === "permission-denied" ? 403 : code === "not-found" ? 404 : code === "invalid-argument" ? 400 : code === "failed-precondition" ? 412 : 500;
    return res.status(status).json({ error: { code, message: error.message } });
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
    return res.status(code === "unauthenticated" ? 401 : code === "permission-denied" ? 403 : code === "not-found" ? 404 : code === "invalid-argument" ? 400 : code === "failed-precondition" ? 412 : code === "already-exists" ? 409 : code === "deadline-exceeded" ? 408 : code === "unavailable" ? 503 : code === "resource-exhausted" ? 429 : 500)
      .json({ error: { code, message: code === "internal" ? "Server में समस्या आई। कृपया बाद में कोशिश करें।" : error.message } });
  }
});
app.use((error, _req, res, _next) => {
  console.error("Request error:", error.message);
  res.status(400).json({ error: { code: "invalid-request", message: "Request स्वीकार नहीं हुई।" } });
});

const port = Number(process.env.PORT || 10000);
if (require.main === module) {
  app.listen(port, "0.0.0.0", () => console.log("EduFuture API listening on", port));
}

module.exports = { app, db, auth, consumeAiTutorDailyQuota };
