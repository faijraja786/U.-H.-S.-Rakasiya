"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const { isAlreadyExistsError } = require("./firestore-helpers");

test("Firestore curriculum seeding treats numeric ALREADY_EXISTS as idempotent", () => {
  const server = read("functions/server.js");
  assert.match(server, /require\("\.\/firestore-helpers"\)/);
  assert.equal(isAlreadyExistsError({ code: 6 }), true);
  assert.equal(isAlreadyExistsError({ code: "6 ALREADY_EXISTS" }), true);
  assert.match(server, /await ensureCourseCurriculum\(courseId,uid\)/);
});

test("course enrollment is restricted by the backend to student accounts", () => {
  const server = read("functions/server.js");
  const route = server.slice(server.indexOf('case "enrollCourse"'), server.indexOf('case "seedStarterCurriculum"'));
  assert.match(route, /roleOf\(uid\) !== "student"/);
  assert.match(route, /if\(snap\.exists\).*alreadyEnrolled/s);
});

test("course page verifies role and existing enrolment before opening learning", () => {
  const page = read("public/courses.html");
  assert.match(page, /api\("ensureStudentRole"\)/);
  assert.match(page, /currentRole!=="student"/);
  assert.match(page, /api\("getMyCourseEnrollments"\)/);
  assert.match(page, /we have not started a duplicate enrolment/i);
});

test("staff dashboard navigation does not expose student course enrolment tools", () => {
  const app = read("public/app.js");
  const adminTabs = app.slice(app.indexOf('if(role==="admin")tabs='), app.indexOf('if(role==="superadmin")tabs='));
  assert.doesNotMatch(adminTabs, /\["courses","Courses"\]/);
  assert.match(app, /home:role==="superadmin"\?superHomePage:role==="admin"\?adminHomePage:homePage/);
  assert.match(app, /Manage learning, not student enrolment/);
  const batches = read("public/batches.js");
  assert.match(batches, /state\.role==="student"\|\|state\.role==="guest"/);
  assert.match(batches, /Open management workspace/);
});

test("login branding uses the committed StudyMeld logo asset directly", () => {
  const html = read("public/index.html");
  assert.match(html, /class="brand-mark" src="\\.\\/studymeld-icon\\.svg\\?v=18"/);
  assert.match(read("public/studymeld.css"), /#auth img\.brand-mark/);
});


test("public StudyMeld landing page uses a demo instead of fabricated learner progress", () => {
  const html = read("public/index.html");
  assert.match(html, /id="demoAnswer"/);
  assert.doesNotMatch(html, /GOOD MORNING, LEARNER|Weekly learning goal/);
  assert.match(html, /CBSE, ICSE and State Board/);
  assert.match(html, /English or Hindi Medium/);
  assert.match(html, /id="spokenEnglish"/);
  assert.match(html, /LEARNING YOU CAN TRUST/);
  assert.doesNotMatch(html, /Refund Policy|\.\/refund\.html/);
});
test("StudyMeld deep links use path routes and protected dashboard access", () => {
  const app = read("public/app.js");
  const config = JSON.parse(read("firebase.json"));
  assert.match(app, /function routeUrlForTab/);
  assert.match(app, /return "\/dashboard"/);
  assert.match(app, /return "\/lab"/);
  assert.match(app, /path==="\/dashboard"\|\|path\.startsWith\("\/dashboard\/"\)/);
  assert.ok(config.hosting.rewrites.some(x => x.source === "/login"));
  assert.ok(config.hosting.rewrites.some(x => x.source === "/class/**"));
  assert.ok(config.hosting.rewrites.some(x => x.source === "/spoken-english"));
});
test("new Firestore profile and doubt collections are owner-scoped", () => {
  const rules = read("firestore.rules");
  assert.match(rules, /match \/users\/\{uid\}/);
  assert.match(rules, /match \/quiz_attempts\/\{attemptId\}/);
  assert.match(rules, /match \/ai_doubts\/\{doubtId\}/);
  assert.match(rules, /request\.resource\.data\.status == 'started'/);
  assert.doesNotMatch(rules, /'uid', 'quizId', 'answers', 'score', 'total'/);
});

test("course duration labels parse numeric day, week and month values", () => {
  const batches = read("public/batches.js");
  const slash = String.fromCharCode(92);
  assert.ok(batches.includes("match(/(" + slash + "d+)" + slash + "s*(day|days|week|weeks|month|months)/i)"));
  const durationPattern = new RegExp("(" + slash + "d+)" + slash + "s*(day|days|week|weeks|month|months)", "i");
  assert.equal("8 weeks".match(durationPattern)?.[1], "8");
  assert.equal("6 months".match(durationPattern)?.[1], "6");
});

test("enrolment creation is safe when two requests race", () => {
  const server = read("functions/server.js");
  const route = server.slice(server.indexOf('case "enrollCourse"'), server.indexOf('case "seedStarterCurriculum"'));
  assert.ok(route.includes("const created=await createIfMissing(ref,"));
  assert.ok(route.includes("if(!created){const existing=await ref.get()"));
  assert.ok(server.includes('require("./firestore-helpers")'));
});

test("student names are normalized with whitespace regexes", () => {
  const server = read("functions/server.js");
  const slash = String.fromCharCode(92);
  assert.ok(server.includes('String(d.fullName||"").trim().replace(/' + slash + 's+/g," ")'));
  assert.ok(server.includes('String(d.fatherName||"").trim().replace(/' + slash + 's+/g," ")'));
});

test("published AI notes filter normalizes class labels", () => {
  const app = read("public/app.js");
  const start = app.indexOf('if(kind==="note"){try{');
  const noteFilter = app.slice(start, app.indexOf("const uploaded=docs.map", start));
  const slash = String.fromCharCode(92);
  assert.ok(noteFilter.includes("replace(/^(class|कक्षा)" + slash + "s*/i," + '""' + ")"));
  assert.ok(noteFilter.includes("replace(/[^" + slash + "p{L}" + slash + "p{N}]/gu," + '""' + ")"));
});


test("course catalogue loads the shared StudyMeld theme after all page-specific styles",()=>{
  const page=read("public/courses.html");
  const shared=page.lastIndexOf("studymeld-sky-blue-theme.css");
  const pageSpecific=Math.max(page.lastIndexOf("studymeld-polish.css"),page.lastIndexOf("studymeld-global-accents.css"));
  assert.ok(shared>pageSpecific,"shared theme must load after catalogue-specific and accent styles");
});

test("AI Tutor enforces Board Prep and Skill Certification tracks and multimodal inputs", () => {
  const server = read("functions/server.js");
  const frontend = read("public/learn-ai.js");
  const page = read("public/learn.html");
  const route = server.slice(server.indexOf('case "aiTutorChat"'), server.indexOf('case "adminGenerateMedia"'));
  assert.match(frontend, /tool, language: normalizedLanguage, depth: normalizedDepth, history: mappedHistory/);
  assert.match(frontend, /normalizedLanguage = language === "en" \|\| language === "English" \? "English"/);
  assert.match(frontend, /normalizedDepth = depth === "exam" \? "exam" : depth === "quick" \? "quick" : "normal"/);
  assert.match(frontend, /data.document = attachment/);
  assert.match(frontend, /track, subject: "General study"/);
  assert.match(route, /const requestedTrack = \["board_prep","skill_cert"\]/);
  assert.match(route, /TRACK A — BOARD PREP/);
  assert.match(route, /TRACK B — SKILL CERTIFICATION/);
  assert.match(route, /concept_gap, formula_sign, reading_trap, unit_miss, keyword_miss, time_pressure/);
  assert.match(route, /यह Verified PYQ नहीं, बल्कि बोर्ड-पैटर्न अभ्यास प्रश्न है।/);
  assert.match(route, /38\/50/);
  assert.match(route, /Admin approval/);
  assert.match(route, /application\/pdf/);
  assert.match(route, /document\.mimeType/);
  assert.match(route, /userParts.push\(\{inlineData:\{mimeType:document.mimeType,data:document.data\}\}\)/);
  assert.match(route, /JSON\.stringify\(trackState\)/);
  assert.match(page, /id="track"/);
  assert.match(page, /id="attachment"/);
  assert.doesNotMatch(page, /Your learning data stays in this browser/);
  assert.match(page, /attachments are sent to the AI service for processing/);
  assert.match(route, /Create exactly 5 topic-specific multiple-choice questions/);
  assert.match(route, /Create structured revision notes/);
  assert.match(route, /No demo answer was substituted|AI Tutor से खाली जवाब मिला/);
});
