"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const app=read("public/app.js");
const server=read("functions/server.js");
const classes=read("public/classes.html");
const courses=read("public/courses.html");
const batchAdmin=read("public/batch-admin.html");
const lessonAdmin=read("public/course-content-admin.html");
const examAdmin=read("public/course-admin.html");
const batches=read("public/batches.js");
const batchesPage=read("public/batches.html");
const dashboardCss=read("public/studymeld-polish.css");
const aiUi=read("public/ai-learning.js");

test("student login opens a compact dashboard with independent school and skill routes",()=>{
  const start=app.indexOf("async function homePage()");
  const end=app.indexOf("async function quizPage()",start);
  const home=app.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.match(home,/if\(role==="student"\)/);
  assert.match(home,/href="\.\/batches\.html"/);
  assert.match(home,/data-open-classes|classes\.html/);
  assert.match(home,/sm-dashboard-tool-grid/);
  assert.doesNotMatch(home,/Learning at a glance|Latest Quiz Rank/);
});

test("school class selector offers every class from 6 through 12",()=>{
  assert.match(classes,/for\(let n=6;n<=12;n\+\+\)/);
  assert.match(classes,/courses\.html\?enrol=class-/);
  const inline=classes.split("<script>")[1]?.split("</script>")[0];
  assert.ok(inline);
  assert.doesNotThrow(()=>new vm.Script(inline));
  assert.match(courses,/schoolDetails/);
  assert.match(batchAdmin,/value="class-12"/);
  assert.match(lessonAdmin,/value="class-6"/);
  assert.match(examAdmin,/value="class-11"/);
});

test("skill catalogue supports search, categories, and separate course enrolment",()=>{
  assert.match(batchesPage,/data-goal="school"/);
  assert.match(batchesPage,/data-goal="technology"/);
  assert.match(batches,/course-catalog/);
  assert.match(batches,/courses\.html\?enrol=/);
});

test("AI Tutor accepts skill-only learners and keeps school class validation for school learners",()=>{
  const start=server.indexOf('case "aiTutorChat"');
  const end=server.indexOf('case "adminGenerateMedia"',start);
  const chat=server.slice(start,end);
  assert.match(chat,/learningPaths\.includes\("school"\)/);
  assert.match(chat,/schoolLearner && !className/);
  assert.match(aiUi,/id="tutorTrack"/);
  assert.match(aiUi,/track:\$\("tutorTrack"\)\.value/);
  assert.match(aiUi,/if\(isStudent&&schoolLearner&&!classValue&&!guestMode\)/);
  assert.match(aiUi,/return extracted\.slice\(0,6500\)/);
  assert.doesNotMatch(aiUi,/slice\(0,1900\)/);
  assert.match(aiUi,/b>StudyMeld AI/);
  assert.match(chat,/Skill learning/);
  assert.match(chat,/process\.env\.GEMINI_MODEL \|\| "gemini-2\.5-flash"/);
  assert.doesNotMatch(chat,/gemini-3\.5-flash-lite/);
});

test("3D scene has a light fallback and safe positive stacking layers",()=>{
  assert.match(dashboardCss,/\.ef-3d-stage\{[^}]*background:radial-gradient/);
  assert.match(dashboardCss,/\.ef-3d-stage>\.ef-3d-glow\{z-index:0/);
  assert.match(dashboardCss,/\.ef-3d-stage>\.ef-3d-laptop[^}]*z-index:2/);
});

test("legacy school name is not rendered in the AI learning workspace",()=>{
  assert.doesNotMatch(aiUi,/U\.H\.S\.?\s*RAKASIYA/i);
});

test("lesson revision PDF includes all notes and renders Hindi through a Unicode-safe print path",()=>{
  const page=read("public/courses.html");
  assert.match(page,/const notes=Array\.isArray\(l\.revisionNotes\)/);
  assert.doesNotMatch(page,/slice\(0,8\)/);
  assert.match(page,/Nirmala UI/);
  assert.match(page,/window\.print\(\)/);
  assert.match(page,/Save lesson revision PDF/);
});

test("Class 6–12 are real independent catalogue, lesson and exam batches",()=>{
  const ids=["class-6","class-7","class-8","class-9","class-10","class-11","class-12"];
  for(const id of ids)assert.match(server,new RegExp('id:"'+id+'"'));
  assert.match(server,/schoolDetails/);
  assert.match(server,/schoolSubjects/);
  assert.match(server,/isSchoolBatch/);
});
