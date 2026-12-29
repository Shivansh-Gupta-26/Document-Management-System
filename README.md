# DocuVault — AI-Powered Document Management System

DocuVault is a full-stack, production-ready AI Document Management System inspired by Google Drive, Notion, Dropbox, and Linear. It combines secure document storage, nested folder management, version history, granular sharing, activity logging, OCR text extraction, SHA-256 duplicate detection, semantic search, multi-length AI summarization, and RAG (Retrieval-Augmented Generation) chat with source citations.

---

## Features

- **Authentication & Security**: Registration, login, logout, JWT verification, `bcryptjs` password hashing, forgot/reset password flow, role-based access control (`user` / `admin`), Helmet security headers, CORS allowlist, and tiered rate limiting.
- **Dashboard**: Real MongoDB aggregations for total documents, total folders, storage used vs quota, document type distribution, recent documents, recently modified files, favorites, duplicate count, and recent activity.
- **Document Management**: Upload (single/multi up to 10 files), download, inline secure preview, rename, edit description/tags/folder, favorite toggle, filter by type/category, sort by date/name/size, soft delete to Trash, restore, permanent delete, empty Trash, and SHA-256 duplicate detection.
  - Supported formats: `PDF`, `DOCX`, `DOC`, `TXT`, `XLSX`, `CSV`, `PNG`, `JPG`, `JPEG`.
- **Folder Management**: Private nested folders, breadcrumbs, folder search, rename/color accent, delete with safe document retention, and move documents between folders.
- **AI & Intelligence**:
  - **AI Summarizer**: Short, medium, and detailed summaries, key takeaways, and extracted keywords.
  - **Chat with Documents (RAG)**: Grounded Q&A over a single document or all accessible documents with inline source citations.
  - **Smart & Semantic Search**: Search by filename, content, tags, or vector embeddings (hybrid cosine similarity + keyword ranking).
  - **Related Documents**: Automatically discover similar documents.
  - **OCR & Text Extraction**: `pdf-parse` (PDF), `mammoth` (DOCX/DOC), `xlsx` (XLSX/CSV), UTF-8 (TXT), and `tesseract.js` OCR for images (`PNG`/`JPG`/`JPEG`).
  - **Cloud + Local Fallback**: Uses Google Gemini or OpenAI APIs when keys are configured; otherwise runs a built-in deterministic extractive summarizer, TF-IDF vector embeddings, and grounded RAG citation engine so every feature works out of the box.
- **Document Sharing & Permissions**: Share with registered users (`read` / `edit`), update permissions, revoke access instantly, and generate secure expiring public share links (`/share/:token`).
- **Version History**: Upload new versions with change notes, view version timeline, download any previous version, and restore older versions as a new revision.
- **Activity Logs**: Paginated, filterable audit trail for uploads, downloads, renames, deletions, restores, shares, folders, auth, and AI events.
- **14+ Connected Pages**: Landing, Register, Login (with Forgot/Reset Password), Dashboard, All Documents, My Folders, Recent Documents, Favorites, Shared Documents, Trash, AI Document Assistant, Activity History, Profile, Settings, and Public Share Link View.
- **Light & Dark Mode**: Persisted to `localStorage` and user preferences.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, Axios, Lucide React |
| Backend | Node.js, Express 4, MongoDB, Mongoose 8, JWT, bcryptjs, Multer, Helmet, express-rate-limit |
| Extraction / OCR | `pdf-parse`, `mammoth`, `xlsx`, `tesseract.js` |
| AI / RAG | Google Gemini REST API / OpenAI REST API + built-in local extractive/TF-IDF fallback |
| Storage | Local disk (default dev), AWS S3-compatible (`@aws-sdk/client-s3`), Cloudinary |
| Testing | Node.js built-in test runner, Supertest, `mongodb-memory-server` |

---

## Project Structure

```text
Document Management System/
├── backend/
│   ├── config/          # env.js, db.js
│   ├── controllers/     # auth, dashboard, document, folder, share, ai, activity, user
│   ├── middleware/      # auth, upload (Multer), rateLimit, errorHandler
│   ├── models/          # User, Folder, Document, DocumentVersion, SharedDocument, ActivityLog
│   ├── routes/          # Modular Express routers
│   ├── services/        # storageService, extractionService, aiService, accessService, activityService, emailService
│   ├── utils/           # AppError, fileUtils, textUtils
│   ├── tests/           # api.test.js integration tests
│   ├── uploads/         # Local dev file storage (gitignored)
│   ├── app.js
│   ├── server.js
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/         # Axios client & modular API helpers
│   │   ├── components/  # layout/, common/, documents/, folders/
│   │   ├── context/     # AuthContext, ThemeContext, ToastContext
│   │   ├── pages/       # All 14+ application pages
│   │   └── utils/       # formatting & constants
│   ├── vercel.json
│   └── .env.example
├── render.yaml          # Render backend deployment blueprint
└── README.md
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js** `>= 18`
- **MongoDB** (local MongoDB Community Server or a free MongoDB Atlas cluster)

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your MongoDB connection string and a strong `JWT_SECRET`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/docuvault
JWT_SECRET=your-long-random-secret-key-at-least-32-chars
CLIENT_URL=http://localhost:5173
```

Start the backend server:

```bash
npm run dev
```

The API will run at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### 2. Frontend Setup

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser. The Vite dev server automatically proxies `/api` requests to `http://localhost:5000`.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default |
| --- | --- | --- |
| `NODE_ENV` | `development` or `production` | `development` |
| `PORT` | HTTP server port | `5000` |
| `MONGODB_URI` | MongoDB local or Atlas URI | `mongodb://127.0.0.1:27017/docuvault` |
| `JWT_SECRET` | Secret used to sign JWT tokens (required in prod) | dev fallback |
| `JWT_EXPIRES_IN` | Token expiration | `7d` |
| `CLIENT_URL` | Frontend base URL (used in reset & share links) | `http://localhost:5173` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:5173` |
| `MAX_FILE_SIZE_MB` | Max upload size per file | `25` |
| `DEFAULT_STORAGE_QUOTA_MB` | Per-user storage quota | `500` |
| `STORAGE_PROVIDER` | `local`, `s3`, or `cloudinary` | `local` |
| `AI_PROVIDER` | `auto`, `gemini`, `openai`, or `local` | `auto` |
| `GEMINI_API_KEY` | Optional Google Gemini API key | unset |
| `OPENAI_API_KEY` | Optional OpenAI API key | unset |
| `ENABLE_OCR` | Enable Tesseract OCR for images | `true` |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | Optional SMTP for password reset emails | unset |

### Enabling Cloud AI (Optional)
1. **Google Gemini**: Create a key at [Google AI Studio](https://aistudio.google.com/app/apikey) and set `GEMINI_API_KEY` in `backend/.env`.
2. **OpenAI**: Create a key at [OpenAI Platform](https://platform.openai.com/api-keys) and set `OPENAI_API_KEY` in `backend/.env`.
3. If neither key is set, DocuVault automatically uses its built-in extractive summarizer, TF-IDF vector embeddings, and grounded RAG citation engine.

### Enabling Cloud File Storage (Optional)
- **AWS S3 / Cloudflare R2 / MinIO**: Set `STORAGE_PROVIDER=s3` plus `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (and `S3_ENDPOINT` / `S3_FORCE_PATH_STYLE=true` for R2/MinIO).
- **Cloudinary**: Set `STORAGE_PROVIDER=cloudinary` plus `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.

---

## API Documentation

Base URL: `/api` (Protected routes require `Authorization: Bearer <token>`).

### Health
- `GET /health` — Server status, active storage & AI provider info.

### Auth (`/api/auth`)
- `POST /register` — Register new user (`name`, `email`, `password`).
- `POST /login` — Sign in (`email`, `password`).
- `POST /logout` — Sign out (logs activity).
- `GET /me` — Current user profile.
- `PUT /profile` — Update name, bio, avatar, preferences.
- `PUT /password` — Change password.
- `POST /forgot-password` — Generate password reset token.
- `POST /reset-password` — Reset password using token.

### Dashboard (`/api/dashboard`)
- `GET /stats` — Real MongoDB aggregations & recent lists.

### Documents (`/api/documents`)
- `GET /` — List/filter/sort/search (`search`, `category`, `type`, `folderId`, `favorite`, `trash`, `sortBy`, `sortOrder`, `page`, `limit`).
- `POST /upload` — Single file upload (`multipart/form-data`, field: `file`).
- `POST /upload-multiple` — Multi-file upload (up to 10 files, field: `files`).
- `GET /duplicates` — Duplicate document groups (SHA-256).
- `GET /:id` — Document details + extracted text + access level.
- `PUT /:id` — Rename / edit metadata / move folder.
- `GET /:id/download` — Download file attachment.
- `GET /:id/preview` — Inline stream for preview.
- `PATCH /:id/favorite` — Toggle favorite.
- `DELETE /:id` — Move to Trash (soft delete).
- `POST /:id/restore` — Restore from Trash.
- `DELETE /:id/permanent` — Permanently delete document & all versions.
- `DELETE /trash/empty` — Empty Trash.
- `GET /:id/versions` — List version history.
- `POST /:id/versions` — Upload new version.
- `GET /:id/versions/:versionId/download` — Download specific version.
- `POST /:id/versions/:versionId/restore` — Restore specific version.

### Folders (`/api/folders`)
- `GET /` — List folders (`parentId`, `search`, `tree=true`).
- `POST /` — Create folder (`name`, `parentFolderId`, `color`).
- `GET /:id` — Folder contents + subfolders + breadcrumbs.
- `PUT /:id` — Rename / update color.
- `DELETE /:id` — Delete folder (`?moveDocsToRoot=true` to retain files).
- `POST /move-document` — Move document to target folder.

### Sharing (`/api/shares`)
- `POST /` — Share with registered user (`documentId`, `email`/`userId`, `permission`).
- `POST /link` — Create expiring public link (`documentId`, `permission`, `expiresInHours`).
- `GET /with-me` — Documents shared with current user.
- `GET /by-me` — Active shares created by current user.
- `GET /document/:documentId` — Shares for a specific document (owner only).
- `PATCH /:shareId` — Update permission (`read` / `edit`).
- `DELETE /:shareId` — Revoke access or link.
- `GET /public/:token` — Public metadata for expiring share link.
- `GET /public/:token/file` — Download/preview shared link file.

### AI (`/api/ai`)
- `GET /status` — Active AI & OCR engine status.
- `POST /summarize/:id` — Generate or retrieve short/medium/detailed summary + key points + keywords.
- `POST /chat` — Grounded RAG chat (`question`, `documentId` or `'all'`, `history`).
- `GET /search?q=...` — Semantic vector search across accessible documents.
- `GET /related/:id` — Semantically similar documents.
- `POST /ocr/:id` — Trigger text extraction / OCR on document.

### Activity & Users
- `GET /api/activities` — Paginated audit log (`action`, `targetType`, `page`, `limit`).
- `GET /api/users/search?q=...` — Search users for sharing.
- `GET /api/users/admin/overview` — Admin-only system stats.

---

## Testing

Run the automated backend integration test suite (uses an isolated in-memory MongoDB instance via `mongodb-memory-server` — no external DB needed):

```bash
cd backend
npm test
```

Build the frontend for production:

```bash
cd frontend
npm run build
```

---

## Deployment

### Database — MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` for Render/serverless).
3. Copy the connection string for `MONGODB_URI`.

### Backend — Render
1. Push the repository to GitHub.
2. On [Render](https://render.com), choose **New → Blueprint** (uses `render.yaml`) or create a **Web Service** with root directory `backend`, build `npm install`, start `npm start`.
3. Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `CORS_ORIGINS`, and (recommended for persistent production files) `STORAGE_PROVIDER=s3` or `cloudinary` plus their credentials.
4. Optionally add `GEMINI_API_KEY` or `OPENAI_API_KEY`.

### Frontend — Vercel
1. On [Vercel](https://vercel.com), import the repository and set **Root Directory** to `frontend`.
2. Add environment variable `VITE_API_URL=https://<your-render-backend>.onrender.com/api`.
3. Deploy — `frontend/vercel.json` handles SPA client-side routing automatically.

---

## Known Limitations & Fallbacks
- **Scanned PDFs**: Text-based PDFs are extracted directly via `pdf-parse`. Purely image-based scanned PDFs require native PDF-to-image rasterization (e.g., Poppler) outside pure Node.js; DocuVault detects them and guides users to upload page images (`PNG`/`JPG`) where `tesseract.js` OCR runs directly.
- **No External API Key**: Summarization, embeddings, and RAG Q&A fall back to the built-in extractive/TF-IDF engine so the app remains fully usable without paid API keys.
- **No SMTP Configured**: In development mode, password reset returns a `devResetToken` in the API response (and logs the URL to the backend console) so the reset flow is fully testable without an email provider.
- **Local Disk Storage on Ephemeral Hosts**: Use `STORAGE_PROVIDER=s3` or `cloudinary` in production hosts like Render Free Tier where the local filesystem resets on redeploy.
