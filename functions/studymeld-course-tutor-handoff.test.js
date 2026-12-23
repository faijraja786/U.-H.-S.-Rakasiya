"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,file),"utf8");
const course=read("../public/courses.html");
const learn=read("../public/learn.html");
const ai=read("../public/learn-ai.js");
const server=read("server.js");

test("course-to-AI handoff preserves course ID so school and skill tracks stay distinct",()=>{
  assert.match(course,/JSON\.stringify\(\{courseId:course\.id,title:l\.title/);
  assert.match(learn,/const courseId=String\(lesson\.courseId\|\|""\)\s*;/);
  assert.match(learn,/\$\("#track"\)\.value=\/\^class-\(\?:\[6-9\]\|1\[0-2\]\)\$\/\.test\(courseId\)\?"board_prep":"skill_cert"/);
  assert.match(server,/const requestedTrack = \["board_prep","skill_cert"\]/);
});

test("AI tutor offers Hindi, Hinglish, bilingual and English end-to-end",()=>{
  for(const value of ["hi","hinglish","bi","en"])assert.match(learn,new RegExp('option value="' + value + '"'));
  assert.match(learn,/languageKey\.includes\("english"\)&&languageKey\.includes\("hindi"\)\?"bi"/);
  assert.match(learn,/languageKey==="hinglish"\?"hinglish"/);
  assert.match(ai,/language === "bi" \|\| language === "Bilingual" \? "Bilingual"/);
  assert.match(ai,/language === "hinglish" \|\| language === "Hinglish" \? "Hinglish"/);
  assert.match(server,/\["Hindi","English","Bilingual","Hinglish"\]/);
  assert.match(server,/Use natural Hinglish/);
  assert.match(server,/Explain in simple Hindi and English together/);
});
