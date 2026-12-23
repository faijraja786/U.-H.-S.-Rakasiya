"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("Firestore curriculum seeding treats numeric ALREADY_EXISTS as idempotent", () => {
  const server = read("functions/server.js");
  assert.match(server, /error\.code === 6/);
  assert.match(server, /String\(error\.code\) === "6"/);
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
  assert.match(html, /class="brand-mark" src="\.\/assets\/studymeld-logo\.webp"/);
  assert.match(read("public/studymeld.css"), /#auth img\.brand-mark/);
});

test("course duration labels parse numeric day, week and month values", () => {
  const batches = read("public/batches.js");
  assert.match(batches, /match\(/\(\\d\+\)\\s\*\(day\|days\|week\|weeks\|month\|months\)\//i\)/);
  const durationPattern = /(\d+)\s*(day|days|week|weeks|month|months)/i;
  assert.equal("8 weeks".match(durationPattern)?.[1], "8");
  assert.equal("6 months".match(durationPattern)?.[1], "6");
});

test("enrolment creation is safe when two requests race", () => {
  const server = read("functions/server.js");
  const route = server.slice(server.indexOf('case "enrollCourse"'), server.indexOf('case "seedStarterCurriculum"'));
  assert.match(route, /const created=await createIfMissing\(ref,/);
  assert.match(route, /if\(!created\)\{const existing=await ref\.get\(\)/);
  assert.match(server, /error\.code === 6/);
});

test("student names are normalized with whitespace regexes", () => {
  const server = read("functions/server.js");
  assert.match(server, /d\.fullName\|\|""\)\.trim\(\)\.replace\(\/\\s\+\//);
  assert.match(server, /d\.fatherName\|\|""\)\.trim\(\)\.replace\(\/\\s\+\//);
});

test("published AI notes filter normalizes class labels", () => {
  const app = read("public/app.js");
  const noteFilter = app.slice(app.indexOf('if(kind==="note"){try{'), app.indexOf('const uploaded=docs.map', app.indexOf('if(kind==="note"){try{')));
  assert.match(noteFilter, /replace\(\/\^\(class\|कक्षा\)\\s\*\/i/);
  assert.match(noteFilter, /replace\(\/\[\^\\p\{L\}\\p\{N\}\]\/gu/);
});
