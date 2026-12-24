# StudyMeld Firestore data model

This schema is additive. The currently deployed application still uses the trusted
`roles/{uid}` document as its authoritative role record; do not migrate that
record to `users/{uid}` until all server endpoints and client queries are migrated
together. The new `users/{uid}` profile is a documented target shape and its
`role` field is client-immutable.

## Collections

### `users/{uid}`
Owner-readable profile. Suggested fields:
- `role`: `student | teacher | admin | superadmin` (server-managed; client create is student-only)
- `displayName`: string
- `grade`: string such as `Class 10`
- `board`: `CBSE | ICSE | Bihar Board | ...`
- `medium`: `Hindi | English | Hinglish`
- `streak`: non-negative integer
- `weeklyGoal`: integer from 1 to 168
- `createdAt`, `updatedAt`: Firestore timestamps

### `users/{uid}/quiz_attempts/{attemptId}`
Private learner attempt metadata. Create-only from the client; scoring and
official result data should be computed by a trusted server, never trusted
from client-submitted score fields.

### `users/{uid}/ai_doubts/{doubtId}`
Private learner doubt history. Create-only from the client; AI provider credentials
must remain on the server. Validate request size, user identity and rate limits
in the server endpoint.

### `chapters/{chapterId}`
Published curriculum content. Suggested fields: `grade`, `board`, `subject`,
`title`, `sequence`, `language`, `published`, `updatedAt`.

### `notes_pyqs/{materialId}`
Published notes and previous-year practice material. Suggested fields:
`grade`, `board`, `subject`, `chapterId`, `type`, `sourceYear`,
`sourceLabel`, `filePath`, `published`, `createdAt`.

## Security boundaries
- Students can read only their own profile and progress.
- Client-side profile creation can only establish the `student` role.
- Teacher and Admin roles must be granted by trusted server-side Admin workflows.
- Published learning content is read-only to clients.
- Quiz scores, answer keys, certificate eligibility and role assignment must be
  computed or approved server-side.
- The existing `roles/{uid}`, `quizzes`, `content`, and `studentLearning`
  collections remain in use until a separately tested migration is completed.
