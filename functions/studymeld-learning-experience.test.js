"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const server=read("functions/server.js");
const courses=read("public/courses.html");
const contentAdmin=read("public/course-content-admin.html");
const batchAdmin=read("public/batch-admin.html");
const examAdmin=read("public/course-admin.html");
const builder=read("public/course-builder-admin.html");

test("custom catalog courses are selectable in all course administration tools",()=>{
  assert.match(contentAdmin,/getCourseCatalogAdmin/);
  assert.match(batchAdmin,/getCourseCatalogAdmin/);
  assert.match(examAdmin,/getCourseCatalogAdmin/);
  assert.match(contentAdmin,/select\.append\(option\)/);
  assert.match(batchAdmin,/select\.append\(option\)/);
  assert.match(examAdmin,/select\.append\(option\)/);
});

test("Admin role can generate and publish custom courses with backend authorization",()=>{
  const generate=server.slice(server.indexOf('case "generateCourseDraft"'),server.indexOf('case "publishGeneratedCourse"'));
  const publish=server.slice(server.indexOf('case "publishGeneratedCourse"'),server.indexOf('case "getMyMembership"'));
  assert.match(generate,/await requireAdmin\(req\)/);
  assert.match(publish,/await requireAdmin\(req\)/);
  assert.doesNotMatch(generate,/requireAdmin\(req,true\)/);
  assert.doesNotMatch(publish,/requireAdmin\(req,true\)/);
  assert.match(builder,/Admin permissions are checked securely by the server/);
});

test("enrollment captures language and learning format preferences without collecting unnecessary identity details",()=>{
  assert.match(courses,/id="learningLanguage"/);
  assert.match(courses,/id="learningMode"/);
  assert.match(courses,/learningLanguage:\$\("learningLanguage"\)\.value/);
  assert.match(courses,/learningMode:\$\("learningMode"\)\.value/);
  assert.match(server,/learningLanguage=\["Hindi","Hinglish","English","Hindi \+ English"\]/);
  assert.match(server,/learningMode=\["mixed","text","video","audio"\]/);
  assert.match(server,/profile:\{fullName,fatherName,gender,dateOfBirth,learningLanguage,learningMode,privacyConsent:true/);
});

test("course catalogue, learning overview and lesson pages provide clear return navigation",()=>{
  assert.match(courses,/id="backCatalog"/);
  assert.match(courses,/id="backCatalogFromCourse"/);
  assert.match(courses,/id="backLessons"/);
  assert.match(courses,/id="backCatalogFromLesson"/);
  assert.match(courses,/textContent="← Course catalogue"/);
});

test("course catalogue filters are built from available course categories",()=>{
  assert.match(courses,/function renderFilters\(\)/);
  assert.match(courses,/courses\.map\(c=>c\.category\)/);
  assert.match(courses,/id="courseCount"/);
});
