# Teacher Hub — React + Vite

Responsive teacher dashboard for managing courses, chapters, videos, files and profile information. Supports Arabic/English and RTL/LTR.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Run locally
1. Extract the project.
2. Open a terminal in the folder containing `package.json`.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Create a production build:
   ```bash
   npm run build
   ```

## Laravel API connection
Copy `.env.example` to `.env` and set:
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```
The frontend then uses the Laravel API with Bearer-token authentication. The login response must return a user and token, for example:
```json
{
  "user": { "id": 1, "name": "Teacher", "email": "teacher@example.com" },
  "access_token": "..."
}
```
The frontend expects these authenticated endpoints (all under `/api`):
- `POST /login` — `{ email, password }`, returns `{ user, access_token }` (or `{ data: { user, access_token } }`).
- `POST /logout`
- `GET /user` is recommended for session restoration; the current UI restores the cached user and clears it after a 401.
- `PUT /user/profile` — accepts editable profile fields and returns the updated user.
- `GET /teacher/courses` — returns an array of course resources (or `{ data: [...] }`).
- `POST /teacher/courses` — creates a course.
- `PUT /teacher/courses/{id}` — updates a course.
- `DELETE /teacher/courses/{id}` — deletes a course.\n- `POST /teacher/media` — multipart upload with field name `file`, returns `{ id, name, mime_type, url }` (a public or signed URL is required when uploading a course cover image).\n- `GET /teacher/media/{id}/download` — streams an authorized media file.\n- `DELETE /teacher/media/{id}` — deletes an owned media file.

Course payload fields used by the UI:
`id`, `name`, `description`, `image`, `rating`, `videos`, `files`, `chapters`.
Each chapter uses `id`, `name`, `description`, `videos`, `files`.
In local preview mode, uploaded media is stored in browser IndexedDB. With Laravel configured, videos/files and profile CV uploads use the media endpoints above. Course cover images are currently stored as image data URLs; for production, convert cover-image selection to the same multipart media endpoint and store a stable URL/ID rather than a base64 string in course JSON.

### Laravel notes
- Protect teacher routes with `auth:sanctum` (or your chosen token guard).
- Validate all inputs and uploaded files on the server; enforce ownership/authorization for every course and media operation.
- Store media on Laravel's configured disk and expose authorized download URLs.
- Configure CORS for the frontend origin.
- If using Sanctum cookie-based SPA authentication instead of personal access tokens, adapt the auth client to the CSRF-cookie flow.

## Local preview mode
When `VITE_API_BASE_URL` is empty, login is a local preview only and course/profile data are saved in the browser. It is not real authentication and must not be used as production security.
