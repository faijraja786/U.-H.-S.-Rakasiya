"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("StudyMeld homepage mounts a real Three.js hero with a low-memory fallback",()=>{
 const html=read("public/index.html"),js=read("public/studymeld-3d.js"),css=read("public/studymeld-3d.css");
 assert.match(html,/id="sm3dHero"/);assert.match(html,/studymeld-3d\.js\?v=20/);
 assert.match(js,/three\.module\.js/);assert.match(js,/WebGLRenderer/);assert.match(js,/sm3d-fallback/);assert.match(js,/pointerdown/);assert.match(js,/deviceMemory/);
 assert.match(css,/perspective\(1000px\)/);
});

test("Learning Lab exposes solar, atom, geometry, molecule and wave models",()=>{
 const lab=read("public/learning-lab.js"),module=read("public/studymeld-lab-3d.js"),css=read("public/studymeld-lab-3d.css");
 assert.match(lab,/studymeld-lab-3d\.js/);
 for(const model of ["solar","atom","geometry","molecule"])assert.ok(module.includes('data-model="'+model+'"'),model);
 for(const feature of ["quantum","co2","transverse","longitudinal","Surface area","Volume"])assert.ok(module.includes(feature),feature);
 assert.match(module,/pointerdown/);assert.match(css,/sm3d-stage/);
});

test("course entry waits for Firebase auth and uses real tutor backend actions",()=>{
 const page=read("public/learn.html"),client=read("public/learn-ai.js"),courseTutor=read("public/ai-learning.js"),server=read("functions/server.js");
 assert.match(page,/authLoadingOverlay/);assert.match(page,/sessionIdentity/);assert.doesNotMatch(page,/function mock\(topic/);
 assert.match(client,/onAuthStateChanged/);assert.match(client,/__efLearnAuthPromise/);assert.match(client,/Authorization/);
 assert.match(client,/askClass6to12StepTutor/);assert.match(client,/learningTutor/);
 assert.match(courseTutor,/askClass6to12StepTutor/);assert.match(courseTutor,/learningTutor/);assert.doesNotMatch(courseTutor,/api\("aiTutorChat"/);
 assert.match(server,/case "learningTutor":/);assert.match(server,/case "askClass6to12StepTutor":/);
});

test("study library restores Firebase auth before revealing the workspace",()=>{
 const page=read("public/study.html"),session=read("public/session-state.js");
 assert.match(page,/data-auth-state="loading"/);assert.match(page,/session-state\.js\?v=20/);
 assert.match(session,/onAuthStateChanged/);assert.match(session,/getDoc\(doc\(db,"roles"/);
});

test("the profile selector and server accept exactly the 18 skills tracks plus school",()=>{
 const app=read("public/app.js"),server=read("functions/server.js");
 const ids=["spoken-english","prompt-engineering","ai-workflow-automation","ai-content-media","ai-agents-chatbots","rag","python-ai-data","fine-tuning","machine-learning","deep-learning","natural-language-processing","computer-vision","data-science-analytics","ai-ethics-safety","voice-audio-ai","vector-databases","mlops","web-development"];
 for(const id of ids){assert.ok(app.includes('["'+id+'"'),id);assert.ok(server.includes('"'+id+'"'),id);}
 for(const board of ["Bihar Board","CBSE","UP Board","Jharkhand Board","ICSE","Maharashtra Board"])assert.ok(server.includes('"'+board+'"'),board);
});

test("Board Prep never issues Skills certificates; skill exams enforce all gates",()=>{
 const handlers=read("functions/skills-and-director-handlers.js");
 assert.match(handlers,/Class 6–12 Board Preparation कोर्सेस में सर्टिफिकेट उपलब्ध नहीं है/);
 assert.match(handlers,/if \(isBoardPrepCourse\(courseId\)\)/);
 assert.match(handlers,/pracSnap\.data\(\)\.status !== "approved"/);
 assert.match(handlers,/pracSnap[\s\S]*vivaSnap/);
 assert.match(handlers,/elapsedSeconds > 3620/);
 assert.match(handlers,/bank\.length < 50/);
 assert.match(handlers,/score >= 38/);
 assert.match(handlers,/pending_admin_approval/);
});

test("generated skills courses must have 8–10 modules and 3–5 lessons per module",()=>{
 const server=read("functions/server.js"),director=read("functions/skills-and-director-handlers.js");
 assert.match(server,/8-10 modules with 3-5 lessons per module/);
 assert.match(server,/moduleLessonCounts\.some\(count=>count<3\|\|count>5\)/);
 assert.match(server,/moduleCounts\.size<8\|\|moduleCounts\.size>10/);
 assert.match(server,/lessons\.length<24\|\|lessons\.length>50/);
 assert.match(director,/draftModules.length < 8/);
});


test("course cards disclose curriculum depth and keep Board Prep certificate-ineligible",()=>{
 const batches=read("public/batches.js"),courses=read("public/courses.html"),server=read("functions/server.js");
 assert.match(batches,/BOARD PREP · NO CERTIFICATE/);
 assert.match(batches,/CURRICULUM EXPANSION IN PROGRESS/);
 assert.match(courses,/Board Prep: this course builds school knowledge and progress; it does not issue a Skill Certificate/);
 assert.match(courses,/Practical and Concept Viva approved/);
 assert.match(server,/item\.curriculumStatus=item\.moduleCount>=8&&item\.lessonCount>=24/);
});

test("v20 service worker includes the interactive experience and session module",()=>{
 const sw=read("public/sw.js");
 assert.match(sw,/studymeld-static-v20/);
 for(const asset of ["studymeld-3d.js?v=20","studymeld-lab-3d.js?v=20","session-state.js?v=20"])assert.ok(sw.includes(asset),asset);
});
