"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const publicDir = path.join(__dirname, "..", "public");
const read = name => fs.readFileSync(path.join(publicDir, name), "utf8");

test("homepage has responsive StudyMeld navigation and preserves key destinations", () => {
  const html = read("index.html");
  const nav = html.match(/<header class="sm-site-header">[\s\S]*?<\/header>/)?.[0] || "";
  for (const link of ["classes.html", "batches.html", "spoken-english.html", "about.html"]) assert.ok(nav.includes(link), link);
  assert.match(nav, /id="landingLogin"/);
  assert.match(nav, /data-guest-target="aichat"/);
});

test("Class 6 to 12 compact cards are present without stock-photo tiles", () => {
  const html = read("index.html");
  const home = html.slice(html.indexOf('<main id="publicHome"'), html.indexOf('<section id="auth"'));
  for (let grade = 6; grade <= 12; grade++) assert.ok(home.includes('data-pick-class="Class ' + grade + '"'), "Class " + grade);
  assert.doesNotMatch(home, /images\.unsplash\.com/);
  assert.match(home, /sm-class-grid/);
});

test("all seven learning feature entry points remain connected", () => {
  const html = read("index.html");
  for (const feature of ["AI Study Tutor", "Interactive Lab", "Textbook QR Scanner", "Notes &amp; PYQs", "Private Practice", "Study Plan &amp; Progress", "Flashcards &amp; Revision"]) assert.ok(html.includes(feature), feature);
  for (const target of ['data-guest-target="aichat"', 'data-guest-target="learning"', 'data-guest-target="textbook"', 'data-guest-target="notes"', 'data-guest-target="cards"', 'id="landingPractice"', 'data-open-gyan']) assert.ok(html.includes(target), target);
});

test("redesign is presentation-only and keeps authentication and app workspace mounts", () => {
  const html = read("index.html");
  for (const id of ["auth", "app", "nav", "view", "mobileBottomNav", "landingGuestAI", "landingGuestLab", "landingLoginBottom", "guestStatus"]) assert.ok(html.includes('id="' + id + '"'), id);
  assert.match(html, /studymeld-vibrant-redesign\.css\?v=20261224/);
  assert.match(read("app.js"), /document\.querySelectorAll\("\[data-guest-target\]"\)/);
});

test("new theme defines responsive layouts and reduced-motion support", () => {
  const css = read("studymeld-vibrant-redesign.css");
  for (const token of ["#f8fafc", "#4f46e5", "#7c3aed", "#10b981", "#0ea5e9", "#f59e0b", "#f43f5e", "#14b8a6"]) assert.ok(css.includes(token), token);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /translateY\(-4px\)/);
});

test("workspace supports browser history, a back control and guarded sign-out", () => {
  const app = read("app.js");
  assert.match(app, /history\.pushState\(\{smTab:tab/);
  assert.match(app, /addEventListener\("popstate"/);
  assert.match(app, /id="workspaceBack"/);
  assert.match(app, /क्या आप StudyMeld से logout करना चाहते हैं/);
  assert.match(app, /authStateVersion/);
});

test("course lessons and AI tutor keep existing learning modes", () => {
  const html = read("courses.html");
  assert.match(html, /function lessonVideoMarkup/);
  assert.match(html, /sm-lesson-image/);
  assert.match(html, /listenLesson/);
  assert.match(html, /explainLessonAI/);
  assert.match(html, /backLessons/);
  const learn = read("learn.html");
  assert.match(learn, /sm_ai_lesson_context/);
  assert.match(learn, /Please teach this course lesson in/);
});

test("PWA cache is bumped and includes the new visual theme", () => {
  const sw = read("sw.js");
  assert.match(sw, /studymeld-static-v8/);
  assert.match(sw, /studymeld-vibrant-redesign\.css\?v=20261224/);
  assert.match(sw, /studymeld-final-polish\.css\?v=20261223-1/);
});
