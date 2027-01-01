"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync, randomUUID } = require("node:crypto");

const projectId = "demo-studymeld";
process.env.GCLOUD_PROJECT = projectId;
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId });
if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
    project_id: projectId,
    client_email: "firebase-adminsdk-test@demo-studymeld.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" })
  });
}

const { app, db, auth, consumeAiTutorDailyQuota } = require("../server");
const { Timestamp } = require("firebase-admin/firestore");

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const suffix = randomUUID().replace(/-/g, "").slice(0, 16);
let httpServer, apiBase, studentUid, studentToken, adminToken, adminUid, anonymousToken;
let batchId, quizId;

async function signIn(email, password) {
  const response = await fetch("http://" + authHost + "/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const body = await response.json();
  assert.equal(response.ok, true, "Auth emulator sign-in should succeed: " + JSON.stringify(body));
  return body.idToken;
}

async function api(path, { token, method = "GET", data } = {}) {
  const response = await fetch(apiBase + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(data !== undefined ? { "Content-Type": "application/json" } : {})
    },
    ...(data !== undefined ? { body: JSON.stringify({ data }) } : {})
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

test("Firebase emulator security integration", { timeout: 120000 }, async t => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST, "Run this test through the Firestore emulator.");
  assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST, "Run this test through the Auth emulator.");

  httpServer = await new Promise(resolve => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  apiBase = "http://127.0.0.1:" + httpServer.address().port;
  t.after(async () => {
    if (httpServer) await new Promise(resolve => httpServer.close(resolve));
  });

  const student = await auth.createUser({ email: "student-" + suffix + "@example.test", password: "TestPass123!", displayName: "Integration Student" });
  studentUid = student.uid;
  studentToken = await signIn(student.email, "TestPass123!");
  await db.doc("roles/" + studentUid).set({ role: "student", className: "Class 10", displayName: "Integration Student" });

  const admin = await auth.createUser({ email: "admin-" + suffix + "@example.test", password: "TestPass123!", displayName: "Integration Admin" });
  adminUid = admin.uid;
  adminToken = await signIn(admin.email, "TestPass123!");
  await db.doc("roles/" + adminUid).set({ role: "admin", displayName: "Integration Admin" });

  const anonResponse = await fetch("http://" + authHost + "/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true })
  });
  const anonBody = await anonResponse.json();
  assert.equal(anonResponse.ok, true, "Auth emulator should create an anonymous account.");
  anonymousToken = anonBody.idToken;

  batchId = "test-batch-" + suffix;
  quizId = "test-quiz-" + suffix;
  await db.collection("batches").doc(batchId).set({
    key: batchId, batchName: "Security Integration Batch", type: "skill-course",
    published: true, batchMode: "subject", certificateEligible: true, maxAttempts: 2,
    quizId, className: "Class 10"
  });
  await db.collection("quizzes").doc(quizId).set({
    title: "Security Integration Quiz", status: "published", className: "Class 10",
    duration: 10, questionCount: 1, totalMarks: 1
  });
  await db.doc("quizzes/" + quizId + "/publicQuestions/0").set({
    text: "Which option is correct?", options: ["A", "B", "C", "D"], type: "objective", index: 0, marks: 1
  });
  await db.doc("quizzes/" + quizId + "/privateAnswers/0").set({
    answer: 1, explanation: "The second option is correct.", type: "objective", marks: 1
  });

  await t.test("leaderboard requires a registered login and enrollment", async () => {
    const anonymous = await api("/api/batches/" + batchId + "/leaderboard");
    assert.equal(anonymous.status, 401);
    const notEnrolled = await api("/api/batches/" + batchId + "/leaderboard", { token: studentToken });
    assert.equal(notEnrolled.status, 403);
    await db.doc("batchEnrollments/" + studentUid + "_" + batchId).set({
      uid: studentUid, batchId, studentName: "Integration Student", status: "active"
    });
  });

  await t.test("startQuiz delivers questions while direct Firestore reads are denied", async () => {
    const started = await api("/api/startQuiz", { token: studentToken, method: "POST", data: { id: quizId } });
    assert.equal(started.status, 200);
    assert.equal(started.body.data.questions.length, 1);
    assert.equal(started.body.data.questions[0].text, "Which option is correct?");

    const directRead = await fetch(
      "http://" + firestoreHost + "/v1/projects/" + projectId + "/databases/(default)/documents/quizzes/" + quizId + "/publicQuestions/0",
      { headers: { Authorization: "Bearer " + studentToken } }
    );
    assert.equal(directRead.status, 403, "Client SDK-equivalent direct read must be rejected by Firestore Rules.");
  });

  await t.test("submit-exam withholds answer feedback until the final attempt", async () => {
    const first = await api("/api/batches/submit-exam", {
      token: studentToken, method: "POST",
      data: { batchId, quizId, answers: { "0": 0 } }
    });
    assert.equal(first.status, 200);
    assert.equal(first.body.data.attemptsRemaining, 1);
    assert.equal(first.body.data.feedbackReleased, false);
    assert.equal(Object.hasOwn(first.body.data, "mistakes"), false);

    const hiddenAnalysis = await api("/api/batches/" + batchId + "/leaderboard", { token: studentToken });
    assert.equal(hiddenAnalysis.status, 200);
    assert.equal(hiddenAnalysis.body.data.myAnalysis, null);

    const restarted = await api("/api/startQuiz", { token: studentToken, method: "POST", data: { id: quizId } });
    assert.equal(restarted.status, 200);
    const last = await api("/api/batches/submit-exam", {
      token: studentToken, method: "POST",
      data: { batchId, quizId, answers: { "0": 0 } }
    });
    assert.equal(last.status, 200);
    assert.equal(last.body.data.attemptsRemaining, 0);
    assert.equal(last.body.data.feedbackReleased, true);
    assert.equal(last.body.data.mistakes[0].correctAnswer, 1);
    assert.match(last.body.data.mistakes[0].explanation, /second option/);

    const releasedAnalysis = await api("/api/batches/" + batchId + "/leaderboard", { token: studentToken });
    assert.equal(releasedAnalysis.status, 200);
    assert.equal(releasedAnalysis.body.data.myAnalysis.mistakes[0].correctAnswer, 1);
  });

  // Also verify the learner results endpoint cannot bypass the 48-hour release gate.
  await t.test("scheduled quiz feedback waits for the configured result-release time", async () => {
    const scheduledBatchId = "test-scheduled-" + suffix;
    const scheduledQuizId = "test-scheduled-quiz-" + suffix;
    const releaseAt = Date.now() + 1500;
    await db.collection("batches").doc(scheduledBatchId).set({
      key: scheduledBatchId, batchName: "Scheduled Release Batch", type: "skill-course",
      published: true, batchMode: "scheduled-quiz", certificateEligible: false, maxAttempts: 1,
      quizId: scheduledQuizId, className: "Class 10",
      quizStartAt: Date.now() - 10000, quizCloseAt: Date.now() + 120000, quizResultsAt: releaseAt
    });
    await db.collection("batchEnrollments").doc(studentUid + "_" + scheduledBatchId).set({
      uid: studentUid, batchId: scheduledBatchId, studentName: "Integration Student", status: "active"
    });
    await db.collection("quizzes").doc(scheduledQuizId).set({
      title: "Scheduled Release Quiz", status: "published", className: "Class 10", duration: 5, questionCount: 1, totalMarks: 1
    });
    await db.doc("quizzes/" + scheduledQuizId + "/publicQuestions/0").set({
      text: "Scheduled question?", options: ["Wrong", "Right"], type: "objective", index: 0, marks: 1
    });
    await db.doc("quizzes/" + scheduledQuizId + "/privateAnswers/0").set({
      answer: 1, explanation: "The second option is correct.", type: "objective", marks: 1
    });
    const started = await api("/api/startQuiz", { token: studentToken, method: "POST", data: { id: scheduledQuizId } });
    assert.equal(started.status, 200);
    const submitted = await api("/api/batches/submit-exam", {
      token: studentToken, method: "POST", data: { batchId: scheduledBatchId, quizId: scheduledQuizId, answers: { "0": 0 } }
    });
    assert.equal(submitted.status, 200);
    assert.deepEqual(submitted.body.data,{submitted:true,attemptNumber:1,feedbackReleased:false,releaseAt});
    for(const field of ["score","totalMarks","percentage","bestScore","bestPercentage","bestTotalMarks","bestAttemptNumber","mistakes"])assert.equal(Object.hasOwn(submitted.body.data,field),false,field+" must remain sealed");
    const earlyResults=await api("/api/batches/my-exam-results",{token:studentToken});
    const lockedResult=(earlyResults.body.data.results||[]).find(result=>result.batchId===scheduledBatchId);
    assert.equal(lockedResult.feedbackReleased,false);
    for(const field of ["score","totalMarks","percentage"])assert.equal(Object.hasOwn(lockedResult,field),false,field+" must remain sealed in results API");
    const earlyBoard = await api("/api/batches/" + scheduledBatchId + "/leaderboard", { token: studentToken });
    assert.equal(earlyBoard.status, 423);
    const waitMs = Math.max(0, releaseAt - Date.now() + 150);
    await new Promise(resolve => setTimeout(resolve, waitMs));
    const releasedBoard = await api("/api/batches/" + scheduledBatchId + "/leaderboard", { token: studentToken });
    assert.equal(releasedBoard.status, 200);
    assert.equal(releasedBoard.body.data.myAnalysis.mistakes[0].correctAnswer, 1);
    const releasedResults=await api("/api/batches/my-exam-results",{token:studentToken});
    const unlockedResult=(releasedResults.body.data.results||[]).find(result=>result.batchId===scheduledBatchId);
    assert.equal(unlockedResult.feedbackReleased,true);
    assert.equal(unlockedResult.score,0);
  });

  await t.test("anonymous AI Tutor sessions pass guest authorization", async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "";
    try {
      const result = await api("/api/aiTutorChat", {
        token: anonymousToken, method: "POST", data: { question: "Explain photosynthesis", className: "Class 10" }
      });
      assert.equal(result.status, 412);
      assert.equal(result.body.error.code, "failed-precondition");
      assert.match(result.body.error.message, /Gemini API Key/);
    } finally {
      if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = previousKey;
    }
  });

  await t.test("AI Tutor quota enforces a per-user daily cap", async () => {
    process.env.AI_TUTOR_DAILY_USER_LIMIT = "1";
    process.env.AI_TUTOR_DAILY_IP_LIMIT = "10";
    await consumeAiTutorDailyQuota(studentUid, "192.0.2." + (Number.parseInt(suffix.slice(0, 2), 16) % 200 + 1));
    await assert.rejects(
      consumeAiTutorDailyQuota(studentUid, "192.0.2." + (Number.parseInt(suffix.slice(0, 2), 16) % 200 + 1)),
      error => error.code === "resource-exhausted"
    );
  });

  await t.test("AI Tutor quota also enforces a shared per-IP daily cap", async () => {
    process.env.AI_TUTOR_DAILY_USER_LIMIT = "100";
    process.env.AI_TUTOR_DAILY_IP_LIMIT = "1";
    const sharedIp = "203.0.113.77";
    await consumeAiTutorDailyQuota(studentUid, sharedIp);
    await assert.rejects(
      consumeAiTutorDailyQuota(adminUid, sharedIp),
      error => error.code === "resource-exhausted"
    );
  });

  await t.test("guest AI Tutor enforces exactly 12 daily questions per IP", async () => {
    const guestIp = "198.51.100.77";
    for (let i = 0; i < 12; i++) {
      await consumeAiTutorDailyQuota("guest-test-" + suffix + "-" + i, guestIp, true);
    }
    await assert.rejects(
      consumeAiTutorDailyQuota("guest-test-" + suffix + "-13", guestIp, true),
      error => error.code === "resource-exhausted" && /12 free Guest AI सवाल/.test(error.message)
    );
  });

  await t.test("pending generated syllabus stays hidden until admin approval", async () => {
    const pendingId = "test-syllabus-" + suffix;
    await db.collection("batches").doc(pendingId).set({
      key: pendingId, batchName: "Pending Syllabus", published: true, batchMode: "subject",
      syllabus: { version: "v102", contentStatus: "admin-review-required", modules: [{ title: "Module 1", chapters: [{ title: "Chapter 1" }] }] }
    });
    const before = await api("/api/batches");
    assert.equal(before.status, 200);
    const pending = before.body.data.batches.find(batch => batch.key === pendingId);
    assert.ok(pending);
    assert.equal(pending.syllabus, null);

    const approval = await api("/api/admin/batches/" + pendingId + "/syllabus-approval", {
      token: adminToken, method: "POST", data: { decision: "approve" }
    });
    assert.equal(approval.status, 200);
    const after = await api("/api/batches");
    const approved = after.body.data.batches.find(batch => batch.key === pendingId);
    assert.equal(approved.syllabus.contentStatus, "approved");
  });
});
