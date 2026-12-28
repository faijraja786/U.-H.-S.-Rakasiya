"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const server=read("functions/server.js");
const coach=read("public/jack-spoken.js");
const editor=read("public/course-content-admin.html");
const app=read("public/app.js");
const admin=read("public/admin.html");
const examAdmin=read("public/course-admin.html");
const contentAdmin=read("public/course-content-admin.html");

test("Spoken English Coach is a Level 0/A1 Track B student-only experience",()=>{
  const start=server.indexOf('case "jack-spoken"');
  const end=server.indexOf('case "save-spoken-progress"',start);
  const route=server.slice(start,end);
  assert.match(route,/roleOf\(uid\)!=="student"/);
  assert.match(route,/absolute beginner A1 \/ Level 0/);
  assert.match(route,/Track is permanently Track B: Skill Certification/);
  assert.match(route,/two short Hindi summary lines/);
  assert.match(route,/Repeat after me/);
  assert.match(route,/micro-drills/);
  assert.match(route,/Devanagari pronunciation hints/);
  assert.match(route,/basic_spoken_english/);
  assert.match(coach,/1 · Teacher Video/);
  assert.match(coach,/Level 0 \/ A1/);
  assert.match(coach,/Video Anchor/);
  assert.match(coach,/कौन-सा हिस्सा देखा/);
  assert.match(coach,/3 Micro-Drills पूरे किए/);
  assert.match(coach,/score_pct:score===null\?null:Number\(score\)/);
  assert.match(coach,/needs_admin_approval:!!pending/);
});

test("Admin can attach or update a teacher video on an existing published lesson",()=>{
  const getStart=server.indexOf('case "getCourseLessonsAdmin"');
  const getEnd=server.indexOf('case "publishCourseLesson"',getStart);
  const getRoute=server.slice(getStart,getEnd);
  const publishStart=server.indexOf('case "publishCourseLesson"');
  const publishEnd=server.indexOf('case "updateCourseLessonProgress"',publishStart);
  const publish=server.slice(publishStart,publishEnd);
  assert.match(getRoute,/requireAdmin\(req\)/);
  assert.match(getRoute,/videoUrl:String\(v\.videoUrl\|\|""\)/);
  assert.match(publish,/new URL\(videoUrl\)/);
  assert.match(publish,/parsed\.protocol!=="https:"/);
  assert.match(publish,/videoUrl,materials/);
  assert.match(publish,/requestedId\?db\.collection\("courseLessons"\)\.doc\(requestedId\)/);
  assert.match(editor,/id="videoUrl"/);
  assert.match(editor,/id="existingLesson"/);
  assert.match(editor,/editingLessonId\|\|undefined/);
  assert.match(editor,/getCourseLessonsAdmin/);
});

test("Student spoken progress is server-side and tied to an enrolled Spoken English lesson",()=>{
  const start=server.indexOf('case "save-spoken-progress"');
  const end=server.indexOf('case "generate-notes"',start);
  const routes=server.slice(start,end);
  assert.match(routes,/roleOf\(uid\)!=="student"/);
  assert.match(routes,/courseEnrollments\/"\+uid\+"_spoken-english/);
  assert.match(routes,/lesson\.data\(\)\.courseId!=="spoken-english"/);
  assert.match(routes,/videoWatched:true/);
  assert.match(routes,/speakingDrillsDone/);
  assert.match(routes,/case "get-spoken-progress"/);
});

test("Skill Certification final test remains 50 MCQ, 60 minutes, 75%, Admin-approved only",()=>{
  const start=server.indexOf('case "getCourseExam"');
  const end=server.indexOf('case "publishCourseExam"',start);
  const getExam=server.slice(start,end);
  const submitStart=server.indexOf('case "submitCourseExam"');
  const submitEnd=server.indexOf('case "getMyCourseEnrollments"',submitStart);
  const submit=server.slice(submitStart,submitEnd);
  const approveStart=server.indexOf('case "approveCourseCertificate"');
  const approveEnd=server.indexOf('case "getMyMembership"',approveStart);
  const approve=server.slice(approveStart,approveEnd);
  assert.match(getExam,/requireSkillLessonsComplete\(uid,courseId\)/);
  assert.match(getExam,/questions\|\|\[\]\)\.length!==50/);
  assert.match(getExam,/durationMinutes:60/);
  assert.match(getExam,/60\*60\*1000/);
  assert.match(submit,/questions\.length!==50/);
  assert.match(submit,/percentage>=75/);
  assert.match(submit,/status:"pending_review"/);
  assert.match(submit,/certificateEligible=!isBoardPrepCourse\(courseId\)/);
  assert.match(approve,/requireAdmin\(req\)/);
  assert.match(approve,/status:"valid"/);
});

test("Admin and Student workspaces no longer expose each other's navigation",()=>{
  assert.match(app,/if\(role==="admin"\)tabs=\[/);
  assert.match(app,/if\(role==="teacher"\)tabs=\[/);
  assert.match(app,/const allowedPageIds=role==="student"\?studentPageIds/);
  assert.match(app,/if\(!allowedPageIds\.has\(tab\)\)tab="home"/);
  assert.doesNotMatch(app,/if\(role==="student"&&!\(\(studentProfile\.learningPaths\|\|\[\]\)\.includes\("spoken-english"\)\)\)tabs=/);
  assert.doesNotMatch(admin,/Student Course Hub/);
  assert.doesNotMatch(admin,/href="\.\/batches\.html"/);
  assert.doesNotMatch(examAdmin,/href="\.\/courses\.html"/);
  assert.doesNotMatch(contentAdmin,/href="\.\/courses\.html"/);
  assert.doesNotMatch(contentAdmin,/href="\.\/batches\.html"/);
});
