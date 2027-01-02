# Study Meld v114 Technical Foundation

- Replaced the 262,391-byte v113 stylesheet with modular public and workspace stylesheets.
- Public core CSS: 45,912 bytes. It contains public landing, shared tokens/reset, and authentication dialog styles. This is larger than the requested 20–30 KB target because the public landing catalogue, 3D preview cards and auth styles remain critical to the public experience.
- Workspace CSS: 234,851 bytes. It is injected once when `openApp()` opens the app shell, rather than blocking the initial public page. Combined CSS is larger than v113 because the retained legacy feature rules and semantic-variable mapping have not yet been purged/minified.
- The initial render now requests ~45.9 KB of CSS instead of ~262.4 KB; workspace CSS is deferred until the workspace opens.
- Width media queries are normalized to 640px, 768px, 1024px and 1280px (reduced-motion, print and height-specific conditions remain separate).
- Numeric stacking levels use `--z-dropdown:10`, `--z-header:20`, `--z-modal:30` and `--z-toast:40`.
- Added semantic color/surface/text/neutral tokens, dark-mode remapping and synchronization with saved Appearance settings; common repeated palette values now use semantic variables.
- Base text is 15px; no CSS font-size declarations below 13px remain; font weights are limited to 400, 600 and 700.
- Auth modal includes Tab focus trapping, Escape close, outside-click close, focus restoration and body scroll lock.
- Existing Firebase Auth, Firebase/Render API URLs, endpoint names and business logic were not changed.

## Validation limits

GitHub Actions is used for JavaScript syntax, HTML structure, backend dependency, Firestore/Auth emulator, manifest and v114 contract checks. No real browser/device visual QA has been performed. No Firebase Hosting or Render deployment was performed.
