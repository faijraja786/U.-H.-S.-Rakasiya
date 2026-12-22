"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const app=read("public/app.js");
const server=read("functions/server.js");
const classes=read("public/classes.html");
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
  assert.match(classes,/learn\.html\?class=/);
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
