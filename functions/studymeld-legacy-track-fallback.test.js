"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ai = fs.readFileSync(path.join(__dirname, "../public/ai-learning.js"), "utf8");

test("legacy Class 6-12 profiles without learningPaths default to Board Prep", () => {
  assert.match(ai, /const hasLearningPathSelection=learningPaths\.length>0;/);
  assert.match(ai, /const legacySchoolClass=\/\^class\\s\*\(\?:\[6-9\]\|1\[0-2\]\)\$\/i\.test\(classValue\.trim\(\)\);/);
  assert.match(ai, /const schoolLearner=guestMode\|\|learningPaths\.includes\("school"\)\|\|\(!hasLearningPathSelection&&legacySchoolClass\);/);
});

test("explicit skill-only learning paths are not overridden by an old class field", () => {
  assert.match(ai, /\(!hasLearningPathSelection&&legacySchoolClass\)/);
  assert.match(ai, /const defaultTrack=schoolLearner\?"board_prep":"skill_cert";/);
});
