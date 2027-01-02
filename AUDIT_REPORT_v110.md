# Study Meld v110 — Audit Report

## Scope and evidence
Reviewed the main application shell and its loaded stylesheet/script references, the appearance implementation in `public/app.js`, the v109 stylesheet cascade, the service worker, PWA manifest, Firebase hosting configuration, the backend route table and authentication helpers in `functions/server.js`, and the current Firestore/Storage rules. This is a source-level audit; it is not a claim that every browser/device workflow has been exercised.

## Confirmed findings and repairs

### UI / design
1. **Appearance settings were not authoritative across the cascade.** The previous v109 stylesheet hard-coded dark-mode page and card colors (including `#0B1220` and `#111C2E`) with `!important`, so selected custom background/card/text values could be partially overridden. Added `public/studymeld-v110.css`, loaded last, and made page, card, form, link, and dark-mode surfaces consume the existing `--sm108-*` appearance variables.
2. **Legacy button geometry remained in earlier stylesheets.** Static scan found legacy `border-radius:999px` rules in `public/style.css`, `public/studymeld-ai-design-system.css`, `public/studymeld-workspace.css`, and `public/studymeld-v108.css`, plus zero-radius rules. Added a final, high-specificity 11px radius normalization for native buttons, role=button controls, and input buttons/submit controls. Non-interactive decorative pills are not changed.
3. **Mobile layout hardening.** Added narrow viewport safeguards at 430px for main workspace horizontal overflow, sidebar width, and Appearance panel grids.
4. **PWA theme metadata was stale.** `public/manifest.webmanifest` still advertised a dark navy theme and an icon URL with a v103 cache token. Updated the theme color to the v110 Royal Blue default and the icon URL token to v110.

### Student / admin workflows
1. **No reproducible source-level workflow defect was established** in the sampled guest/student/admin entry points that justified changing business logic in this patch. Existing batch enrollment, chat, quiz, certificate and admin workflows were left intact rather than making speculative changes.
2. **Browser-level workflow verification remains outstanding.** In particular, attachment/microphone permissions, 3D rendering, batch data hydration, private-test timing/scoring, certificate bulk decisions, notice delivery, roster counts, and independent mobile scrolling require authenticated browser sessions and representative Firebase data. They are not marked as passed by this PR.

### Backend / security
1. **No backend route change was required for the confirmed frontend/cache fixes.** The inspected server route table includes explicit authentication on protected batch and admin routes; certificate approval and admin batch/roster operations use the existing admin authorization helper and route-level error handling.
2. **`functions/server.js` is unchanged.** Render does not need redeployment for this PR's changes.
3. **`firestore.rules` and `storage.rules` are unchanged.** Their source blobs were not modified.

## Files changed
- `public/index.html` — v110 cache-busting tokens and v110 appearance stylesheet loaded last.
- `public/learn.html` — redirect and asset cache tokens updated to v110.
- `public/sw.js` — cache generation and static asset URLs updated to v110; v110 stylesheet added to precache.
- `public/studymeld-v110.css` — appearance-variable surface cascade, 11px control normalization, focus visibility, and mobile safeguards.
- `public/manifest.webmanifest` — PWA theme and icon cache token updated.

## Validation status
- Confirmed no `?v=109` references remain in the audited entry HTML, redirect HTML, service worker, or manifest.
- Confirmed the service worker uses `studymeld-ai-static-v110` and precaches `studymeld-v110.css?v=110`.
- Confirmed the manifest parses as JSON and advertises `#2563EB`.
- Confirmed v110 CSS consumes the existing appearance variables and normalizes interactive control radii to 11px.
- Firestore and Storage rules were not changed.
- **Not run:** Node syntax checks, `npm test`, Firebase emulator tests, browser/device QA, and live API smoke tests. The execution environment could not resolve GitHub to clone the repository, and no local checkout or configured Firebase emulator was available. These checks must not be interpreted as passing.

## Deployment impact
- Firebase Hosting must receive the frontend changes before users see the v110 CSS/manifest/cache behavior.
- No Render redeployment is required because `functions/server.js` is unchanged.
