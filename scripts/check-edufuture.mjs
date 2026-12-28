import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];
const pass = message => console.log("✓ " + message);
const fail = message => failures.push(message);

const app = read("public/app.js");
const server = read("functions/server.js");
const css = read("public/edufuture-next.css");
const sw = read("public/sw.js");
const homepage = read("public/index.html");
const courses = read("public/courses.html");
const learn = read("public/learn.html");
const learnAI = read("public/learn-ai.js");
const aiLearning = read("public/ai-learning.js");

const clientCalls = [...new Set([...app.matchAll(/\bcall\(\s*["']([^"']+)["']/g)].map(match => match[1]))];
const serverCases = new Set([...server.matchAll(/\bcase\s+["']([^"']+)["']\s*:/g)].map(match => match[1]));
const missing = clientCalls.filter(name => !serverCases.has(name));
if (missing.length) fail("Client API calls missing backend handlers: " + missing.join(", "));
else pass(clientCalls.length + " core frontend API calls have backend handlers.");

if (!server.includes('app.post("/api/:name", authenticate')) fail("Authenticated dynamic API route is missing.");
else pass("Backend API dispatcher requires Firebase authentication.");

if (homepage.includes("\\n      location.href")) fail("Homepage class navigation contains a literal escaped newline and cannot execute.");
else pass("Homepage class navigation inline script has no literal escaped newline.");

if (!homepage.includes('href="./edufuture-3d.css') || homepage.includes("edufuture-brand.js")) fail("Homepage 3D scene stylesheet or safe scene mounting is missing.");
else pass("Homepage uses the styled 3D study scene without replacing its markup.");

if (!app.includes("Choose Your Learning Path") || !app.includes("learningPaths") || !server.includes("learningPaths")) fail("Student learning-path onboarding is not connected to profile storage.");
else pass("Student learning choices are collected and persisted by the backend.");

if (!courses.includes("Sign in to enrol") || !courses.includes('get("enrol")') || !app.includes("sm_pending_course_id")) fail("Course enrolment does not preserve its sign-in-first return flow.");
else pass("Course enrolment signs in first and resumes the selected course.");

if (!app.includes('tab="home";') || !app.includes('const studentPageIds=new Set(studentTabs.map(x=>x[0]));') || !app.includes('if(!allowedPageIds.has(tab))tab="home";') || !app.includes('["jack","Spoken English (Jack)"]')) fail("Student sign-in default or role-based Spoken English route access is missing.");
else pass("Students land on their dashboard; Spoken English is in the Student workspace and role-based route access is enforced.");

if (!server.includes("EXTRA_ALLOWED_ORIGINS")) fail("Backend CORS does not support configured additional hosting origins.");
else pass("Backend CORS supports the Firebase site and explicitly configured additional origins.");

if (!server.includes('case "aiTutorChat":')) fail("AI Tutor backend action is missing.");
else pass("AI Tutor backend action is present.");

if (!learn.includes('src="./learn-ai.js') || !learnAI.includes("askClass6to12StepTutor") || !learnAI.includes("learningTutor") || !aiLearning.includes("askClass6to12StepTutor") || !aiLearning.includes("learningTutor") || !server.includes('case "askClass6to12StepTutor":') || !server.includes('case "learningTutor":')) fail("Learning Space is not wired to the authenticated board and skills tutor APIs.");
else pass("Learning Space AI Tutor calls the authenticated backend.");

if (!/history:messages(?:\.slice\(chatStart\))?\.slice\(-13,-1\)/.test(learn) || learn.includes('answer=mock(topic,tool,$("#language").value,$("#depth").value)')) fail("Learning Space study tools are not routed through live AI.");
else pass("Learning Space study tools use the live AI backend instead of mock answers.");

if (!learnAI.includes("signInAnonymously") || !learnAI.includes("Authorization") || !learnAI.includes("__efLearnAuthPromise") || learn.includes("function mock(topic")) fail("Learning Space auth persistence or live tutor wiring is missing.");
else pass("Learning Space supports Firebase guest auth and bearer-token API calls.");

if (!sw.includes('"./learn-ai.js?v=20"')) fail("Service worker does not precache the versioned Learning Space AI client.");
else pass("Service worker precaches the versioned Learning Space AI client.");
if (!homepage.includes('id="sm3dHero"') || !homepage.includes("studymeld-3d.js?v=20") || !sw.includes("studymeld-static-v20") || !sw.includes("studymeld-lab-3d.js?v=20")) fail("Three.js experience or v20 cache assets are missing.");
else pass("Three.js experience and v20 service-worker cache are wired.");

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith(".html")) htmlFiles.push(full);
  }
}
walk(path.join(root, "public"));
const missingStyles = htmlFiles.filter(file => { const html = fs.readFileSync(file, "utf8"); return !html.includes("studymeld.css") && !html.includes("edufuture-next.css"); });
if (missingStyles.length) fail("Unified design stylesheet missing from: " + missingStyles.map(file => path.relative(root, file)).join(", "));
else pass("Unified design stylesheet is linked from all " + htmlFiles.length + " HTML pages.");

if (!sw.includes('"./studymeld.css"')) fail("Service worker does not precache the StudyMeld design stylesheet.");
else pass("Service worker precaches the unified design stylesheet.");

const opens = (css.match(/{/g) || []).length;
const closes = (css.match(/}/g) || []).length;
if (opens !== closes) fail("Design CSS brace mismatch: " + opens + " opening / " + closes + " closing.");
else pass("Design CSS braces are balanced (" + opens + ").");

const rules = read("firestore.rules");
if (!rules.includes("allow read, write: if false;")) fail("Firestore rules do not include the deny-by-default fallback.");
else pass("Firestore rules retain deny-by-default fallback.");

if (failures.length) {
  console.error("\nEduFuture integrity checks failed:");
  for (const failure of failures) console.error("✗ " + failure);
  process.exitCode = 1;
} else {
  console.log("\nEduFuture static integration checks passed.");
}
