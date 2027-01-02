# Study Meld v111 — Site-Wide Static Audit & Repair Matrix

Base: latest `main` including merged PR #87 / v110.
Branch: `fix/studymeld-v111-exhaustive-sitewide-repair`
Scope reviewed: public HTML, JavaScript, CSS, service worker, Functions source/config/tests, and the existing GitHub Actions checks.

## Executive result

- PR #87 was confirmed merged before this branch was created.
- A v111 final CSS layer now enforces 11px rounded-rectangle geometry for interactive controls, visible keyboard focus, disabled-state affordance, and narrow-screen width safeguards.
- Service-worker cache generation and deployed asset query tokens were bumped to v111. The `learn.html` redirect and legacy JS logo references were also refreshed.
- The public enrollment/catalog script now guards the required filter/form nodes before binding handlers, guards optional enrollment action elements, and reports a clear message when the required parent-mobile field is absent.
- Client callable names were compared with the `run(name, req)` switch in `functions/server.js`; all extracted callable names had matching cases. The dedicated batch/admin REST paths were also present. `/api/tags` is the configured Ollama endpoint check, not a Study Meld backend route.
- **`functions/server.js` was not changed.** No confirmed backend route-name mismatch or backend business-logic defect was found in this static contract pass.
- The GitHub Actions workflow was expanded so the PR can run syntax checks across every public JS file, validate the backend entry points and JSON manifests, parse inline HTML scripts, and execute the existing Functions integration test job.

## File-by-file inventory and findings

### Public HTML

| File | Review / repair |
|---|---|
| `public/index.html` | Reviewed guest landing/auth entry points and inline Start Free fallback. `window.studyMeldStartFree` is defined in the inline script and delegates to the auth modal when available; it is not a missing global. Asset tokens refreshed to v111 and the final v111 stylesheet added. |
| `public/learn.html` | Redirect target and no-script fallback now carry v111. |
| `public/about.html` | Static informational page; no inline event handlers found. |
| `public/batches.html` | Thin route/page shell; no inline event handlers found. |
| `public/contact.html` | Static contact page; no inline event handlers found. |
| `public/courses.html` | Thin route/page shell; no inline event handlers found. |
| `public/privacy.html` | Static legal page; no inline event handlers found. |
| `public/refund.html` | Static legal page; no inline event handlers found. |
| `public/study.html` | Thin study route shell; no inline event handlers found. |
| `public/terms.html` | Static legal page; no inline event handlers found. |
| `public/study/class-9-motion.html` | Standalone lesson page included in the HTML/script inventory. |
| `public/study/class-9-number-systems.html` | Standalone lesson page included in the HTML/script inventory. |
| `public/study/class-9-polynomials.html` | Standalone lesson page included in the HTML/script inventory. |

### Public JavaScript and service worker

| File | Review / repair |
|---|---|
| `public/app.js` | Main shell and UI callable names scanned. Appearance panel controls are created by the same panel renderer before handlers are bound. API callable names matched backend switch cases. |
| `public/ai-learning.js` | Tutor, notes, and media callable names scanned and matched backend switch cases; content-upload path checked against the backend route. |
| `public/adaptive-learning.js` | Diagnostic, adaptive tutor, bookmark, mistake, breakdown, and notes call names matched backend switch cases. |
| `public/jack-spoken.js` | Speech evaluation and spoken-learning call names matched backend switch cases. |
| `public/learning-lab.js` | Study-plan and private-custom-test call names matched backend switch cases. |
| `public/question-bank-tools.js` | Question-bank and draft-management call names matched backend switch cases. |
| `public/study-vault.js` | Vault, settings, mistake, and bookmark call names matched backend switch cases. |
| `public/studymeld-workspace.js` | Student/tutor calls matched backend switch cases. Legacy logo/cache query token refreshed from v57 to v111. The Ollama `/api/tags` probe remains an external model-server health check. |
| `public/studymeld-v108.js` | Private practice and admin calls checked against the generic `POST /api/:name` handler and dedicated batch-roster, certificate, announcement, and activity endpoints. |
| `public/studymeld-v108.js` | Legacy v108 functionality preserved; no backend route rename was required. |
| `public/studymeld-v67-journey.js` | Required catalog filter nodes are checked before event binding; optional close/back/next/Google handlers are guarded; parent-mobile and submit controls now fail with a helpful form-unavailable message rather than a null-property exception. |
| `public/studymeld-ai-core.js` | Core UI selectors/listeners inventoried; no v111-specific defect established by static scan. |
| `public/studymeld-ai-demo.js` | Demo selector/listener inventory reviewed. Legacy logo query token refreshed from v54 to v111. |
| `public/studymeld-3d-lab.js` | Model-specific DOM is created by the mount routine before controls are bound; 3D rendering fallback and pagehide cleanup were reviewed. |
| `public/firebase-config.js` | Firebase configuration module inventoried; no code change required. |
| `public/sw.js` | Cache name is now `studymeld-ai-static-v111`; asset query tokens and precache include v111 CSS; old caches are removed during activation. |

### Public CSS

| File | Review / repair |
|---|---|
| `public/studymeld-v111.css` | New final override layer: 11px interactive-control radius, focus ring, disabled affordance, form/media width limits, and 360–430px safeguards. |
| `public/style.css` | Legacy zero-radius/pill declarations inventoried; final v111 layer overrides interactive controls without rewriting unrelated layout primitives. |
| `public/studymeld-ai-design-system.css` | Legacy pill/zero-radius declarations inventoried; final v111 control rule takes precedence. |
| `public/studymeld-workspace.css` | Workspace layout rules inventoried; v111 mobile width safeguards applied at the end of the cascade. |
| `public/studymeld-v108.css` | Legacy component styling inventoried; v111 control layer applies after it. |
| `public/studymeld-v109.css` | Appearance settings styling inventoried; retained for compatibility and overridden only where the final control geometry requires it. |
| `public/studymeld-v110.css` | v110 appearance/focus/mobile layer retained; v111 is loaded after it. |
| `public/landing.css` | Landing layout stylesheet inventoried; no independent control geometry change required. |
| `public/learning-lab.css` | Learning-lab stylesheet inventoried; no independent control geometry change required. |
| `public/legal.css` | Legal-page stylesheet inventoried; no independent control geometry change required. |
| `public/edufuture-theme.css` | Legacy theme stylesheet inventoried; kept for compatibility. |
| `public/studymeld-theme.css` | Theme stylesheet inventoried; kept for compatibility. |
| `public/redesign.css` | Legacy redesign rules inventoried; final v111 control override handles interactive shape. |
| `public/study.css` | Study-page stylesheet inventoried; no independent control geometry change required. |
| `public/studymeld-3d-lab.css` | 3D lab stylesheet inventoried; no independent control geometry change required. |

### Functions, configuration, tests, and CI

| File | Review / repair |
|---|---|
| `functions/server.js` | Route registrations, generic callable handler, and callable switch names compared with frontend calls. **Unchanged**; no confirmed API name mismatch was found. |
| `functions/index.js` | Functions entry point inventoried; unchanged. |
| `functions/package.json` | Node 22 and `node --test` script confirmed; unchanged. |
| `functions/package-lock.json` | Dependency lockfile inventoried; unchanged. |
| `functions/.env.example` | Environment-variable template inventoried; unchanged and contains placeholders, not live credentials. |
| `functions/test/security.integration.test.js` | Existing Auth/Firestore security integration test suite retained; no test source modification made. |
| `.github/workflows/edufuture-checks.yml` | Expanded syntax validation to every `public/**/*.js`, backend `server.js` and `index.js`, service worker, package/manifest JSON, and inline scripts in public HTML. Updated cache/asset assertions to v111. Existing emulator-backed `npm test` step remains enabled. |

## API contract notes

The frontend callable names extracted from `api(...)` / `call(...)` were checked against the backend `switch(name)` cases. The direct batch/admin routes used by the UI are registered in the backend, including:
- `GET /api/batches`, `POST /api/batches/enroll`, `POST /api/batches/submit-exam`, and `GET /api/batches/my-exam-results`
- `GET /api/admin/batch-roster` and `POST /api/admin/announcements`
- `GET /api/admin/certificate-requests` and certificate decision/assessment handlers
- Generic `POST /api/:name` dispatch for named callable operations.

This is a static route/name comparison, not a live authenticated request/response test. Payload schema, role-specific Firestore data, and transient provider failures still require integration/browser execution.

## Validation status and limitations

**Performed in this source pass**
- Repository tree inventory for public HTML/JS/CSS and Functions source/config/test files.
- DOM selector/listener/inline-handler/API-call/cache-token pattern scans across the targeted files.
- API callable-name and dedicated-route registration comparison.
- v111 asset/cache/manifest source checks.
- Workflow updated to run the complete JavaScript syntax and existing backend integration checks on the PR.

**Not yet executed in this environment**
- Local `node --check` / `npm test`: repository files were available through GitHub source operations, but no checked-out runtime workspace was available to execute the project locally.
- GitHub Actions result: pending PR-triggered run.
- Browser/device QA at 360px, 390px, 430px; Guest/Student/Admin/SuperAdmin sign-in flows; microphone permissions; attachments; 3D WebGL; timed tests; batch enrollment/roster; certificate bulk actions; announcement delivery; independent scrolling.
- Live API smoke tests with Firebase Auth/Firestore and Render credentials.

Accordingly, this PR records a broad source-level inventory and targeted repairs; it does not claim browser-level zero-defect verification. Firebase Hosting and Render deployment are not performed by this change.
