"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const publicDir = path.join(__dirname, "..", "public");
const read = name => fs.readFileSync(path.join(publicDir, name), "utf8");

test("homepage keeps a simple public navigation and visible sign-in", () => {
  const html = read("index.html");
  const nav = html.match(/<header class="ef-public-nav">[\s\S]*?<\/header>/)?.[0] || "";
  assert.match(nav, /Sign In/);
  assert.match(nav, /classes\.html/);
  assert.doesNotMatch(nav, /Courses &amp; Certificates|href="\.\/admin\.html"/);
});

test("Class 6 to 9 image tiles are present in the landing page", () => {
  const html = read("index.html");
  for (const grade of [6, 7, 8, 9]) {
    assert.match(html, new RegExp('data-pick-class="Class ' + grade + '"'));
  }
  assert.match(html, /images\.unsplash\.com/);
});

test("final design layer keeps page and hero surfaces light and controls pill-shaped", () => {
  const css = read("studymeld-final-polish.css");
  assert.match(css, /--sm-page:#f8fbff/);
  assert.match(css, /\.ef-public-hero\s*\{[\s\S]*?#f4faff/);
  assert.match(css, /border-radius:999px!important/);
  assert.match(css, /\.sidebar\{background:#fff!important/);
});

test("workspace supports browser history, a back control and guarded sign-out", () => {
  const app = read("app.js");
  assert.match(app, /history\.pushState\(\{smTab:tab/);
  assert.match(app, /addEventListener\("popstate"/);
  assert.match(app, /id="workspaceBack"/);
  assert.match(app, /क्या आप StudyMeld से logout करना चाहते हैं/);
  assert.match(app, /authStateVersion/);
});

test("course lessons expose available video, image, audio and AI explanation modes", () => {
  const html = read("courses.html");
  assert.match(html, /function lessonVideoMarkup/);
  assert.match(html, /sm-lesson-image/);
  assert.match(html, /listenLesson/);
  assert.match(html, /explainLessonAI/);
  assert.match(html, /backLessons/);
  assert.match(html, /url\.protocol!=="https:"/);
});

test("AI tutor receives the selected lesson context and language", () => {
  const html = read("learn.html");
  assert.match(html, /sm_ai_lesson_context/);
  assert.match(html, /Please teach this course lesson in/);
  assert.match(html, /Press Generate to get an AI explanation/);
});

test("PWA cache is versioned and includes the final design stylesheet", () => {
  const sw = read("sw.js");
  assert.match(sw, /studymeld-static-v7/);
  assert.match(sw, /studymeld-final-polish\.css\?v=20261223-1/);
});
