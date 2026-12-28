const crypto = require("crypto");

/**
 * StudyMeld Central Skills Certification, Class 6-12 Step-by-Step Tutor & AI Teaching Director Handlers
 * Developed by Faij Raja
 */
const HANDLED_ACTIONS = new Set([
  "getSkillStatus",
  "submitSkillMilestone",
  "reviewSkillMilestone",
  "submitSkillsExam",
  "approveCertificate",
  "verifyCertificate",
  "saveCourseDraft",
  "publishCourseDraft",
  "listAdminQueues",
  "askClass6to12StepTutor"
]);

function canHandleAction(name) {
  return HANDLED_ACTIONS.has(String(name || ""));
}

async function handleExtendedAction(name, req, deps) {
  const {
    db,
    FieldValue,
    fail,
    requireAdmin,
    requireRegisteredStudent,
    isBoardPrepCourse,
    requireSkillLessonsComplete,
    recordAdminActivity,
    learningModelRequest,
    starterCurriculum
  } = deps;

  const uid = req.user.uid;
  const d = req.body && req.body.data && typeof req.body.data === "object" ? req.body.data : {};
  switch (name) {
    // 1. CLASS 6-12 ONE-BY-ONE INTERACTIVE TUTOR (PDF / IMAGE / VIDEO + MID-LESSON CHECK QUESTIONS, NO CERTIFICATE)
    case "askClass6to12StepTutor": {
      const grade = String(d.grade || "Class 10").trim();
      const board = String(d.board || "Bihar Board").trim();
      const language = String(d.language || "Hindi").trim();
      const topic = String(d.topic || "").trim();
      const studentAnswer = String(d.studentAnswer || "").trim();
      const lessonMediaSummary = String(d.lessonMediaSummary || "").trim(); // PDF/Image/Video notes context
      const stepNumber = Math.max(1, Number(d.stepNumber || 1));

      if (!topic) fail("invalid-argument", "Topic या अध्याय का नाम आवश्यक है।");

      const prompt = [
        `You are StudyMeld Class 6-12 Interactive Teacher for ${grade} (${board}) in ${language}.`,
        `Rules:`,
        `1. Teach strictly ONE small concept at a time (Current Step: ${stepNumber}). Do NOT dump the entire chapter at once.`,
        `2. Reference the provided PDF notes, diagram/image description, or video summary naturally: ${lessonMediaSummary || "Standard NCERT/Board explanation"}.`,
        studentAnswer
          ? `3. The student replied to your previous check-in question with: "${studentAnswer}". Kindly evaluate their answer first, correct any mistake with clear reasoning, and only if they understood, move to Step ${stepNumber + 1}.`
          : `3. Explain Step ${stepNumber} simply with a real-life example.`,
        `4. End with 1 or 2 short check-in questions (बीच-बीच में सवाल) for the student to answer before unlocking the next concept.`,
        `5. Never promise or issue any certificate for Class 6-12 Board Preparation.`
      ].join("\n");

      const modelRes = await learningModelRequest(prompt, { temperature: 0.35, maxOutputTokens: 1200 });
      if (!modelRes.ok) fail("internal", "AI Tutor से जवाब प्राप्त नहीं हो सका।");
      let parsed = {};
      try { parsed = JSON.parse(modelRes.raw || "{}"); } catch {}
      const reply = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || "कृपया दोबारा प्रयास करें।";
      return { ok: true, stepNumber, reply, certificateEligible: false };
    }

    // 2. GET STUDENT SKILLS COURSE PROGRESS & CERTIFICATE ELIGIBILITY
    case "getSkillStatus": {
      requireRegisteredStudent(req);
      const courseId = String(d.courseId || "").trim();
      if (!courseId || isBoardPrepCourse(courseId)) {
        return { eligibleForCertificate: false, reason: "Class 6-12 Board courses do not issue Skills certificates." };
      }
      const [pracSnap, vivaSnap, attemptsSnap, overrideSnap, certSnap] = await Promise.all([
        db.doc(`skillMilestones/${uid}_${courseId}_practical`).get(),
        db.doc(`skillMilestones/${uid}_${courseId}_viva`).get(),
        db.collection("skillExamAttempts").where("uid", "==", uid).where("courseId", "==", courseId).get(),
        db.doc(`skillExamOverrides/${uid}_${courseId}`).get(),
        db.doc(`certificates/${uid}_${courseId}`).get()
      ]);

      const maxAttempts = overrideSnap.exists && overrideSnap.data().extraAttemptGranted ? 3 : 2;
      return {
        eligibleForCertificate: true,
        practicalStatus: pracSnap.exists ? pracSnap.data().status : "not_submitted",
        vivaStatus: vivaSnap.exists ? vivaSnap.data().status : "not_submitted",
        attemptsUsed: attemptsSnap.size,
        maxAttempts,
        certificate: certSnap.exists ? certSnap.data() : null
      };
    }

    // 3. SUBMIT PRACTICAL WORK OR CONCEPT VIVA (SKILLS TRACK ONLY)
    case "submitSkillMilestone": {
      requireRegisteredStudent(req);
      const courseId = String(d.courseId || "").trim();
      const milestone = String(d.milestone || "").trim(); // "practical" | "viva"
      const submissionText = String(d.submissionText || "").trim();

      if (isBoardPrepCourse(courseId)) {
        fail("failed-precondition", "Class 6–12 Board Preparation कोर्सेस में सर्टिफिकेट उपलब्ध नहीं है।");
      }
      if (!["practical", "viva"].includes(milestone) || submissionText.length < 10) {
        fail("invalid-argument", "Practical या Viva के लिए कम से कम 10 अक्षरों का उत्तर लिखें।");
      }

      await requireSkillLessonsComplete(uid, courseId);

      await db.doc(`skillMilestones/${uid}_${courseId}_${milestone}`).set({
        uid,
        courseId,
        milestone,
        studentName: req.user.name || req.user.email || "Student",
        submissionText: submissionText.slice(0, 6000),
        status: "pending_review",
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      return { ok: true, status: "pending_review" };
    }

    // 4. ADMIN GRADE PRACTICAL / VIVA OR GRANT EXTRA EXAM ATTEMPT
    case "reviewSkillMilestone": {
      const actor = await requireAdmin(req);
      const targetUid = String(d.targetUid || "").trim();
      const courseId = String(d.courseId || "").trim();
      const milestone = String(d.milestone || "").trim(); // "practical" | "viva" | "extra_attempt"
      const approved = d.approved === true;
      const feedback = String(d.feedback || "").trim().slice(0, 1000);

      if (!targetUid || !courseId) fail("invalid-argument", "targetUid और courseId आवश्यक हैं।");

      if (milestone === "extra_attempt") {
        await db.doc(`skillExamOverrides/${targetUid}_${courseId}`).set({
          extraAttemptGranted: true,
          grantedBy: actor,
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        await recordAdminActivity(actor, "GRANT_EXTRA_EXAM_ATTEMPT", "course", courseId, { targetUid });
        return { ok: true, extraAttemptGranted: true };
      }

      if (!["practical", "viva"].includes(milestone)) fail("invalid-argument", "Invalid milestone type.");

      await db.doc(`skillMilestones/${targetUid}_${courseId}_${milestone}`).set({
        status: approved ? "approved" : "rejected",
        feedback,
        reviewedBy: actor,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      await recordAdminActivity(actor, "REVIEW_SKILL_MILESTONE", milestone, courseId, { targetUid, approved });
      return { ok: true, status: approved ? "approved" : "rejected" };
    }

    // 5. STRICT 50-MCQ (60 MIN, 75% [38/50], MAX 2 ATTEMPTS) SKILLS CERTIFICATION EXAM
    case "submitSkillsExam": {
      requireRegisteredStudent(req);
      const courseId = String(d.courseId || "").trim();
      const answers = d.answers && typeof d.answers === "object" ? d.answers : {};
      const elapsedSeconds = Number(d.elapsedSeconds || 0);

      if (isBoardPrepCourse(courseId)) {
        fail("failed-precondition", "Class 6–12 Board Preparation कोर्सेस के लिए सर्टिफिकेट परीक्षा लागू नहीं है।");
      }

      // Gate 1: 100% Lessons Completed
      await requireSkillLessonsComplete(uid, courseId);

      // Gate 2: Practical & Viva both approved by Admin/Teacher
      const [pracSnap, vivaSnap] = await Promise.all([
        db.doc(`skillMilestones/${uid}_${courseId}_practical`).get(),
        db.doc(`skillMilestones/${uid}_${courseId}_viva`).get()
      ]);
      if (!pracSnap.exists || pracSnap.data().status !== "approved" || !vivaSnap.exists || vivaSnap.data().status !== "approved") {
        fail("failed-precondition", "50-MCQ फाइनल परीक्षा देने से पहले Practical और Concept Viva दोनों का Admin द्वारा Approve होना अनिवार्य है।");
      }

      // Gate 3: Maximum 2 Attempts (3 only if Admin granted exception)
      const attemptsSnap = await db.collection("skillExamAttempts")
        .where("uid", "==", uid)
        .where("courseId", "==", courseId)
        .get();
      const overrideSnap = await db.doc(`skillExamOverrides/${uid}_${courseId}`).get();
      const maxAllowed = overrideSnap.exists && overrideSnap.data().extraAttemptGranted ? 3 : 2;
      if (attemptsSnap.size >= maxAllowed) {
        fail("permission-denied", `आप इस परीक्षा के अधिकतम ${maxAllowed} प्रयास पूरे कर चुके हैं।`);
      }

      // Gate 4: 60-minute timer check (3600s + 20s network grace)
      if (elapsedSeconds > 3620) {
        fail("deadline-exceeded", "60 मिनट की समय सीमा समाप्त हो चुकी है।");
      }

      // Gate 5: Exactly 50 MCQs evaluation
      const bank = (starterCurriculum.examBank && starterCurriculum.examBank[courseId]) || [];
      if (bank.length < 50) {
        fail("failed-precondition", "इस कोर्स के 50 प्रश्नों का प्रश्न बैंक अभी समीक्षा में है।");
      }
      const questions = bank.slice(0, 50);

      let score = 0;
      questions.forEach((q, idx) => {
        const correctOption = String(q[1][q[2]] || "").trim();
        const userChoice = String(answers[String(idx)] || "").trim();
        if (userChoice && userChoice === correctOption) {
          score += 1;
        }
      });

      const percentage = Math.round((score / 50) * 10000) / 100;
      const passed = score >= 38 && percentage >= 75;

      const attemptRef = await db.collection("skillExamAttempts").add({
        uid,
        courseId,
        attemptNumber: attemptsSnap.size + 1,
        score,
        totalQuestions: 50,
        percentage,
        passed,
        createdAt: FieldValue.serverTimestamp()
      });

      let certificateStatus = null;
      if (passed) {
        const certRef = db.doc(`certificates/${uid}_${courseId}`);
        const existingCert = await certRef.get();
        if (!existingCert.exists) {
          const certCode = "SM-" + crypto.randomBytes(4).toString("hex").toUpperCase();
          await certRef.set({
            uid,
            courseId,
            attemptId: attemptRef.id,
            studentName: req.user.name || req.user.email || "StudyMeld Learner",
            score,
            totalQuestions: 50,
            percentage,
            certificateCode: certCode,
            status: "pending_admin_approval", // NEVER auto-issued by AI
            createdAt: FieldValue.serverTimestamp()
          });
        }
        certificateStatus = "pending_admin_approval";
      }

      return {
        ok: true,
        score,
        totalQuestions: 50,
        percentage,
        passed,
        attemptsRemaining: Math.max(0, maxAllowed - (attemptsSnap.size + 1)),
        certificateStatus
      };
    }

    // 6. ADMIN APPROVE OR REJECT CERTIFICATE
    case "approveCertificate": {
      const actor = await requireAdmin(req);
      const targetUid = String(d.targetUid || "").trim();
      const courseId = String(d.courseId || "").trim();
      const approve = d.approve === true;

      if (isBoardPrepCourse(courseId)) fail("invalid-argument", "Board courses cannot receive certificates.");

      const certRef = db.doc(`certificates/${targetUid}_${courseId}`);
      const snap = await certRef.get();
      if (!snap.exists) fail("not-found", "Certificate request not found.");

      const certData = snap.data();
      if (approve && (Number(certData.score) < 38 || Number(certData.totalQuestions) !== 50)) {
        fail("failed-precondition", "50 प्रश्नों में कम से कम 38 (75%) अंक होने पर ही सर्टिफिकेट अप्रूव किया जा सकता है।");
      }

      await certRef.set({
        status: approve ? "approved" : "rejected",
        approvedBy: actor,
        reviewedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      await recordAdminActivity(actor, approve ? "APPROVE_CERTIFICATE" : "REJECT_CERTIFICATE", "certificate", `${targetUid}_${courseId}`);
      return { ok: true, status: approve ? "approved" : "rejected", certificateCode: certData.certificateCode };
    }

    // 7. PUBLIC CERTIFICATE VERIFICATION
    case "verifyCertificate": {
      const code = String(d.certificateCode || "").trim().toUpperCase();
      if (!code) fail("invalid-argument", "कृपया Certificate ID दर्ज करें।");

      const snap = await db.collection("certificates")
        .where("certificateCode", "==", code)
        .where("status", "==", "approved")
        .limit(1)
        .get();

      if (snap.empty) {
        return { valid: false, message: "यह Certificate ID मान्य नहीं है या अभी Admin द्वारा अप्रूव नहीं हुआ है।" };
      }

      const cert = snap.docs[0].data();
      return {
        valid: true,
        certificateCode: cert.certificateCode,
        studentName: cert.studentName,
        courseId: cert.courseId,
        score: cert.score,
        percentage: cert.percentage
      };
    }

    // 8. ADMIN AI TEACHING DIRECTOR — SAVE DRAFT ONLY
    case "saveCourseDraft": {
      const actor = await requireAdmin(req);
      const draftId = String(d.id || "").trim() || db.collection("courseDrafts").doc().id;
      const title = String(d.title || "").trim();
      const content = d.content || {};
      if (!title) fail("invalid-argument", "Draft title आवश्यक है।");

      await db.doc("courseDrafts/" + draftId).set({
        title,
        content,
        status: "draft", // Always remains draft until explicit Admin publish
        updatedBy: actor,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      return { ok: true, id: draftId, status: "draft" };
    }

    // 9. ADMIN AI TEACHING DIRECTOR — EXPLICIT PUBLISH
    case "publishCourseDraft": {
      const actor = await requireAdmin(req);
      const draftId = String(d.draftId || "").trim();
      const draftRef = db.doc("courseDrafts/" + draftId);
      const snap = await draftRef.get();
      if (!snap.exists) fail("not-found", "Draft नहीं मिला।");

      const draft = snap.data();
      const draftModules = Array.isArray(draft.content?.modules) ? draft.content.modules : [];
      if (draftModules.length < 8 || draftModules.length > 10 || draftModules.some(module => !Array.isArray(module.lessons) || module.lessons.length < 3 || module.lessons.length > 5 || module.lessons.some(lesson => String(lesson.body||"").trim().split(/\\s+/).length < 100))) fail("failed-precondition", "AI Teaching Director drafts need 8–10 modules with 3–5 lessons per module before publishing.");
      const slug = draft.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

      await db.doc("courseCatalog/" + slug).set({
        id: slug,
        title: draft.title,
        track: "skills",
        isCustom: true,
        status: "published",
        publishedBy: actor,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      await draftRef.set({
        status: "published",
        publishedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      await recordAdminActivity(actor, "PUBLISH_AI_COURSE_DRAFT", "course", slug);
      return { ok: true, courseId: slug, status: "published" };
    }

    // 10. ADMIN QUEUES OVERVIEW (PENDING PRACTICALS, VIVAS, CERTIFICATES & DRAFTS)
    case "listAdminQueues": {
      await requireAdmin(req);
      const [milestonesSnap, certsSnap, draftsSnap] = await Promise.all([
        db.collection("skillMilestones").where("status", "==", "pending_review").limit(50).get(),
        db.collection("certificates").where("status", "==", "pending_admin_approval").limit(50).get(),
        db.collection("courseDrafts").where("status", "==", "draft").limit(30).get()
      ]);

      return {
        pendingMilestones: milestonesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })),
        pendingCertificates: certsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })),
        draftCourses: draftsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      };
    }

    default:
      fail("not-found", "Unknown extended action: " + name);
  }
}

module.exports = { canHandleAction, handleExtendedAction };
