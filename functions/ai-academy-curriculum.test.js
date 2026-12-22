"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const batches = require("./ai-academy-curriculum");

test("AI Academy contains all 16 unique batches", () => {
  assert.equal(batches.length, 16);
  assert.equal(new Set(batches.map(x => x.id)).size, 16);
});

test("each batch has three ordered, substantial shared lessons", () => {
  for (const batch of batches) {
    assert.equal(batch.lessons.length, 5, batch.id);
    assert.deepEqual(batch.lessons.map(x => x.order), [1, 2, 3, 4, 5], batch.id);
    for (const lesson of batch.lessons) {
      assert.ok(lesson.title.length >= 12, batch.id + " title");
      assert.ok(lesson.body.length >= 300, batch.id + " lesson body");
      assert.ok(Array.isArray(lesson.revisionNotes) && lesson.revisionNotes.length >= 3, batch.id + " revision notes");
      assert.ok(lesson.minutes >= 10, batch.id + " duration");
    }
  }
});

test("each batch has a capstone and five valid module questions", () => {
  for (const batch of batches) {
    assert.ok(batch.project.title && batch.project.brief.length >= 100, batch.id);
    assert.ok(batch.project.deliverables.length >= 5, batch.id);
    assert.equal(batch.assessment.length, 5, batch.id);
    for (const q of batch.assessment) {
      assert.ok(q.question.length >= 15, batch.id + " question");
      assert.equal(q.options.length, 4, batch.id + " options");
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, batch.id + " answer");
      assert.ok(q.explanation.length >= 20, batch.id + " explanation");
    }
  }
});
