"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const curriculum=require("./school-curriculum");

test("every school class from 6 to 12 has lessons, a project and a subject assessment",()=>{
  for(let grade=6;grade<=12;grade++){
    const id="class-"+grade,batch=curriculum[id];
    assert.ok(batch,"missing "+id);
    assert.ok(batch.lessons.length>=5,"too few lessons in "+id);
    assert.ok(batch.assessment.length>=5,"too few assessment questions in "+id);
    assert.ok(batch.project&&batch.project.title,"missing project in "+id);
    const sections=new Set(batch.lessons.map(lesson=>lesson.section));
    for(const section of sections){
      assert.ok(batch.assessment.some(question=>question.section===section),"missing assessment for "+id+" / "+section);
    }
    for(const lesson of batch.lessons){
      assert.ok(lesson.title.length>=5,"lesson title too short");
      assert.ok(lesson.body.length>=100,"lesson content too short: "+id+" / "+lesson.section);
      assert.ok(Number.isInteger(lesson.order)&&lesson.order>0,"invalid lesson order");
    }
    for(const question of batch.assessment){
      assert.equal(question.options.length,4,"assessment must have four options");
      assert.ok(question.answer>=0&&question.answer<4,"invalid answer index");
      assert.ok(question.explanation.length>=10,"missing explanation");
    }
  }
});

test("class 11 and 12 curriculum covers school, science, commerce and humanities options",()=>{
  const expected=["Physics","Chemistry","Mathematics","Biology","English","Accountancy","Business Studies","Economics","History","Political Science"];
  for(const id of ["class-11","class-12"]){
    const sections=new Set(curriculum[id].lessons.map(lesson=>lesson.section));
    for(const subject of expected)assert.ok(sections.has(subject),id+" missing "+subject);
  }
});
