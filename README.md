# StudyMeld AI — U.-H.-S.-Rakasiya

StudyMeld AI is a student learning portal hosted on Firebase Hosting, backed by Firestore and an Express API deployed on Render.

## Architecture

- **Frontend:** Static HTML, CSS and JavaScript in `public/`.
- **Authentication and database:** Firebase Authentication and Cloud Firestore.
- **API:** Express + Firebase Admin SDK in `functions/server.js`.
- **API hosting:** Render web service, configured by the root `render.yaml`.
- **Static hosting:** Firebase Hosting, configured by `firebase.json`.
- **AI Tutor:** Google Gemini API called only from the server. Never put the Gemini key or Firebase Admin service-account JSON in frontend code.

## Requirements

- Node.js 22
- npm
- A Firebase project with Authentication and Firestore enabled
- Firebase CLI for local emulators and Hosting deployment
- A Render account for the Express API

## Local setup

1. Clone the repository and enter it:

   ```sh
   git clone https://github.com/faijraja786/U.-H.-S.-Rakasiya.git
   cd U.-H.-S.-Rakasiya
   ```

2. Install backend dependencies:

   ```sh
   cd functions
   npm install
   ```

3. Create a private local environment file or export the required environment variables. Start from `functions/.env.example`. At minimum, the API needs `FIREBASE_SERVICE_ACCOUNT_JSON` containing the full Firebase service-account JSON. For AI Tutor, also configure `GEMINI_API_KEY`. Do not commit real credentials or `.env` files.

   PowerShell example for a local service-account file kept outside Git:

   ```powershell
   $env:FIREBASE_SERVICE_ACCOUNT_JSON = Get-Content .\service-account.json -Raw
   $env:GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"
   npm start
   ```

   The API listens on port `10000` by default, or on the Render-provided `PORT`. Check `/health` to confirm it is running.

4. In another terminal, install and sign in to Firebase CLI, then start the local frontend and Firebase emulators when needed:

   ```sh
   npm install --global firebase-tools
   firebase login
   firebase use edufuture-1c3dd
   firebase emulators:start --only hosting,auth,firestore
   ```

5. Set `API_BASE` in `public/firebase-config.js` to the local API origin when testing the frontend against the local Express server. Restore the production Render URL before publishing.

## Environment variables

Configure secrets in the Render Dashboard, not in Git:

| Variable | Purpose |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Required Firebase Admin service-account JSON |
| `GEMINI_API_KEY` | Gemini API key for AI Tutor and AI generation |
| `GEMINI_MODEL` | Optional Gemini model override |
| `SUPABASE_URL` | Optional media storage project URL |
| `SUPABASE_SECRET_KEY` | Optional server-only storage secret |
| `SUPABASE_BUCKET` | Storage bucket; defaults to `learning` |
| `CUSTOM_MODEL_URL` | Optional OpenAI-compatible model endpoint; takes priority over Gemini |
| `CUSTOM_MODEL_NAME` | Optional custom model name |
| `CUSTOM_MODEL_API_KEY` | Optional custom model credential |
| `EXTRA_ALLOWED_ORIGIN` | Optional additional exact frontend origin |
| `AI_TUTOR_DAILY_USER_LIMIT` | Optional AI Tutor daily user limit; defaults to 30 |
| `AI_TUTOR_DAILY_IP_LIMIT` | Optional AI Tutor daily IP limit; defaults to 60 |

The first Super Admin bootstrap also uses `BOOTSTRAP_ADMIN_EMAIL` as configured in `render.yaml`. Use the one-time bootstrap flow only for the intended initial administrator.

## Deploy

### Render API

1. Push the reviewed branch to GitHub.
2. In Render, choose **New → Blueprint** and select this repository.
3. Render reads the root `render.yaml`, builds from `functions/`, runs `npm install`, and starts with `npm start`.
4. Add the required environment variables in Render. Keep the service-account JSON and API keys private.
5. Wait for the service to become Live and verify `https://YOUR-SERVICE.onrender.com/health`.

### Firebase Hosting and Firestore rules

From the repository root:

```sh
firebase login
firebase use edufuture-1c3dd
firebase deploy --only hosting,firestore:rules
```

Review Firestore rules changes before deploying them. This command does not deploy the Render API; deploy the API separately through Render.

## Tests and checks

- JavaScript syntax checks: `node --check functions/server.js` and the frontend module checks in the GitHub Actions workflow.
- Integration and permission tests: run `npm test` in `functions/` with the Firebase Auth and Firestore emulators configured.
- CI runs syntax, manifest, content-contract and emulator-backed security tests. A green syntax check alone is not proof that production permissions are correct.

## Security notes

- Firestore Admin SDK calls bypass Firestore Security Rules. Enforce authorization in the Express API as well as in client rules.
- Quiz questions are delivered by the authenticated `startQuiz` server action; browser clients must not read `quizzes/{id}/publicQuestions` directly.
- Leaderboards require an authenticated registered student with an active batch enrollment.
- AI Tutor rejects anonymous accounts and applies daily per-user and per-IP limits.
- Do not commit service-account keys, Gemini keys, Supabase secrets, access tokens, or student data.
- Use a separate Firebase project and test accounts for emulator/integration tests. Never run destructive test cleanup against production data.
