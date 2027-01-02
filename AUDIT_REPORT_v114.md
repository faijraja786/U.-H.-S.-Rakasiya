# Study Meld v114 Technical Foundation

- Created modular public and workspace stylesheets from the 262,391-byte v113 stylesheet.
- Public core CSS: approximately 43.6 KB; it contains landing-page, shared root/reset, and auth dialog rules and is the only stylesheet in the initial HTML head.
- Workspace CSS: approximately 221.7 KB; injected once when openApp() opens the #app workspace.
- Responsive width queries normalized to 640px, 768px, 1024px and 1280px; reduced-motion, print and height preferences remain as non-width accessibility/viewport conditions.
- Numeric stacking levels replaced with --z-dropdown:10, --z-header:20, --z-modal:30 and --z-toast:40.
- Added semantic color/surface/text tokens and dark-mode remapping; existing saved Appearance settings now synchronize those semantic variables.
- Auth modal now traps Tab focus, closes with Escape and outside click, restores focus, and retains body scroll lock.
- Firebase Auth, Firebase/Render API URLs, endpoint names and business logic were not changed.

## Validation limits

Source changes were authored through GitHub APIs. GitHub Actions must run syntax, HTML structure, dependency and emulator checks. No real browser/device visual QA was performed. No Firebase Hosting or Render deployment was performed.
