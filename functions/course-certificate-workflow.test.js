"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const server=fs.readFileSync(path.join(__dirname,"server.js"),"utf8");
const studentPage=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
const adminPage=fs.readFileSync(path.join(__dirname,"../public/certificate-approval-admin.html"),"utf8");
const examPage=fs.readFileSync(path.join(__dirname,"../public/courses.html"),"utf8");

test("Skill Certification passes create a pending Admin application; Board Prep never gets certificates",()=>{
  assert.match(server,/case "submitCourseExam"/);
  assert.match(server,/status:"pending_review"/);
  assert.match(server,/certificateEligible=!isBoardPrepCourse\(courseId\)/);
  assert.match(server,/if\(passed&&certificateEligible&&!certSnap\.exists\)/);
  assert.match(server,/certificatePendingReview=true/);
  assert.match(server,/if\(isBoardPrepCourse\(pending\.courseId\)\)/);
  assert.match(server,/if\(isBoardPrepCourse\(data\.courseId\)\)/);
  assert.match(server,/if\(isBoardPrepCourse\(v\.courseId\)\)continue/);
  assert.match(server,/async function requireSkillLessonsComplete\(uid, courseId\)/);
  assert.equal((server.match(/await requireSkillLessonsComplete\(uid,courseId\)/g)||[]).length,2);
  assert.match(server,/certificateIssued/);
  assert.match(server,/certificatePendingReview/);
  assert.doesNotMatch(server,/tx\.create\(certRef,\{\.\.\.certificate,uid,profile:latest\.data\(\)\.profile,issuedAt:FieldValue\.serverTimestamp\(\),status:"valid"\}\)/);
});

test("only an Admin can approve and approval verifies the passing result",()=>{
  const start=server.indexOf('case "approveCourseCertificate"');
  const end=server.indexOf('case "getMyMembership"',start);
  const action=server.slice(start,end);
  assert.match(action,/requireAdmin\(req\)/);
  assert.match(action,/status!=="pending_review"/);
  assert.match(action,/latest\.passed!==true/);
  assert.match(action,/latestResult\?\.percentage\|\|0\)<75/);
  assert.match(action,/status:"valid"/);
  assert.match(action,/approvedBy:actor/);
});

test("students see pending status and Admin has a one-click approval action",()=>{
  assert.match(studentPage,/Pending Admin approval/);
  assert.match(adminPage,/listPendingCourseCertificates/);
  assert.match(adminPage,/approveCourseCertificate/);
  assert.match(adminPage,/Approve & issue certificate/);
  assert.match(examPage,/sent to the StudyMeld Certification Office for Admin approval/);
  assert.match(examPage,/This is the Board Prep learning track\. It does not award certificates/);
});

test("course details do not promise Skill Certificates to Board Prep students",()=>{
  assert.match(examPage,/Board Prep: this course builds school knowledge and progress; it does not issue a Skill Certificate/);
  assert.match(examPage,/Skills Track: complete 100% of lessons, get Practical and Concept Viva approved, then pass 50 MCQs/);
  assert.match(examPage,/Certificate is issued only after Admin approval/);
});
