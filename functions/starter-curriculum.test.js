"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {curriculum,examBank}=require("./starter-curriculum");

test("every starter course has lessons and a module assessment bank",()=>{
  assert.ok(curriculum.length>=9);
  for(const course of curriculum){
    assert.ok(course.courseId);
    assert.ok(course.lessons.length>=3,"not enough lessons for "+course.courseId);
    const questions=examBank[course.courseId]||[];
    assert.ok(questions.length>=5,"not enough assessment questions for "+course.courseId);
    for(const [title,body] of course.lessons){
      assert.ok(title.length>=4);
      assert.ok(body.length>=100,"lesson content too short: "+course.courseId+" / "+title);
    }
    for(const [question,options,answer,explanation] of questions){
      assert.ok(question.length>=8);
      assert.equal(options.length,4);
      assert.ok(Number.isInteger(answer)&&answer>=0&&answer<4);
      assert.ok(explanation.length>=10);
    }
  }
});
