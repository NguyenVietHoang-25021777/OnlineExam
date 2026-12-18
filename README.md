<div align="center">

# SmartExam — Online Examination, Homework, Exam Correction & Virtual Physics Lab Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-online--exam--olive.vercel.app-6366f1?style=for-the-badge&logo=vercel&logoColor=white)](https://online-exam-olive.vercel.app/)
[![CI](https://img.shields.io/github/actions/workflow/status/NguyenVietHoang-25021777/OnlineExam/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/NguyenVietHoang-25021777/OnlineExam/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Private%20Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Gemini AI](https://img.shields.io/badge/Google-Gemini%20AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)

**A full-stack, security-hardened online learning, examination, handwriting correction, and virtual physics laboratory platform tailored for Vietnamese high school classrooms and THPTQG (National High School Graduation Exam) preparation.**

[Live App](https://online-exam-olive.vercel.app/) • [Features](#key-features) • [Architecture](#architecture) • [Security](#security-architecture) • [Getting Started](#getting-started) • [Testing](#testing--verification) • [CI/CD & Deployment](#cicd--deployment)

</div>

---

## Overview

**SmartExam** streamlines teaching, assessment, exam review, and personalized practice for teachers, students, and administrators:

- **Teachers** manage classes, subjects, curriculum chapters/lessons (including one-click KNTT Physics sync), canonical question banks, AI-assisted exam extraction from PDF/DOCX/XLSX/LaTeX files, timed online examinations with hard-close deadlines, file & quiz homework, live proctoring telemetry, manual essay grading, an interactive handwriting **Exam Correction Workspace ("Chữa đề")** with A4 PDF export, and class analytics.
- **Students** join classes via approval workflow, take timed online examinations with autosave and configurable retakes, review completed exam correction notes in read-only mode, practice by **Classroom Topic** or **THPTQG Exam Practice**, explore an interactive **Virtual Physics Lab** with full KNTT Grades 10–12 lesson knowledge & formulas, track score history & topic weaknesses, and chat inside class channels.
- **Administrators** review teacher applications, manage RBAC roles (`/admins`, `/teachers`, `/users`), reconcile teacher accounts, and oversee platform security.

---

## Key Features

### Examination & Assessment Engine
- **Vietnamese THPTQG Standard 10-Point Structure**:
  - **Part I — Single-Choice MCQ**: Strict single-option radio selection, option/question shuffling, and shared-stimulus group ordering.
  - **Part II — True/False (4 Statements)**: Independent `a/b/c/d` selections with official tiered partial scoring (`0.1 / 0.25 / 0.5 / 1.0`).
  - **Part III — Short Answer / Numeric**: Comma/dot decimal normalization (`2,5` ≡ `2.5`) and multi-accepted-answer matching.
  - **Essay / Manual Grading**: Teacher manual review, optional Gemini AI grading suggestion, and feedback workflow.
- **Deadline Hard-Close & Multi-Attempt Governance**:
  - Enforces exam closing deadlines across UI and backend (`POST /api/exams/attempts/start` and `finalize-attempt`), caps active attempt timers at the exam deadline when `allowLateSubmission` is disabled, displays real-time status (`active` / `expired` / `scheduled` / `closed`), and automatically closes live proctoring after deadline.
  - Supports configurable `maxAttempts` (`1`, `N`, or unlimited), resume-in-progress recovery, and official score policies (`highest` / `latest` with completion-time tie-breaker).
- **Custom Weighted Point Auto-Balancing**: In addition to the standard THPTQG 10-point structure, teachers can define custom exam point scales with automatic weighted point balancing across sections and questions.
- **Exam Paper Review & Export**: Role-aware exam paper preview and print/PDF export (`examPaperExport`) for teachers, admins, and eligible students who have completed their exam (with strict answer-key sanitization for student views).
- **Structured Practice Classification & Chapter Filtering**: Organizes both Homework and Online Examinations into **Classroom Topic Practice** (linked to curriculum chapters & lessons) and **THPTQG Exam Practice**, with `ChapterFilterBar` item counts and post-creation metadata editing.
- **Real-Time Autosave & Proctoring Telemetry**: Debounced answer autosave, countdown timer with automatic timeout submission, and tab-switch / focus-loss monitoring logs scoped by role.

### Interactive Exam Correction Workspace ("Chữa đề")
- **Digital Ink & Handwriting Engine**: Dedicated per-question writing sheets (`900px` logical canvas) with pen, highlighter, eraser, text/shape tools, pressure-aware stroke rendering, undo/redo history, zoom controls, selectable paper backgrounds, and auto-expanding writing height.
- **Resilient Persistence & Conflict Recovery**: Debounced autosave with local draft recovery, conflict rebase, optimistic concurrency control (monotonic `revision` numbers), atomic workspace summary sync, and immutable copy-on-write overflow `stroke_chunks` for large annotations.
- **Print-Ready A4 PDF Export**: Export all or selected questions in Portrait/Landscape A4 with configurable original-question & handwriting toggles, smart non-splitting stroke pagination, and page numbers.
- **Student Read-Only Access**: Students who have completed and submitted an exam (`submitted`, `graded`, or `timeout`) automatically unlock read-only access to the teacher's correction workspace, enforced both in the UI and Firestore Security Rules.

### AI Document Extraction & Rich Math / Diagram Rendering
- **Multi-Format Question Ingestion**: Extracts structured questions from `.pdf`, `.docx`, `.xlsx`, and `.tex` files using deterministic LaTeX/TikZ parsing combined with **Google Gemini AI** chunked resumable extraction jobs (`create / poll / retry / cancel`).
- **Rich Math, Diagrams & Shared Stimuli**: Full **KaTeX** rendering, TikZ-to-SVG rendering via dedicated `DiagramRenderer`, `SharedStimulusCard` passages/tables, and clipboard image paste (`useQuestionImagePaste`) with magic-byte validation.

### Interactive Virtual Physics Lab & KNTT Curriculum Sync
- **GDPT 2018 Multi-Area Lab**: Covers Grades 10, 11, and 12 across three areas — **Core Curriculum Lab** (20 core + 14 expansion experiments, 53+ interactive simulations), **Specialized Learning Topics** (9 topics), and **THPTQG Problem Lab** (18 problem modules with guided KaTeX step-by-step solutions and interactive practice).
- **Complete KNTT Lesson Knowledge & Formula Library**: Built-in searchable study panel (`LessonKnowledgePanel`) covering **100% of all 116 KNTT Physics lessons** across Grades 10 (44), 11 (35), and 12 (37) with **213+ KaTeX formulas**, core concepts, and study notes.
- **One-Click Firestore Curriculum Sync**: Teachers can synchronize Grade 10–12 KNTT Physics subjects, chapters (`topics`), and lessons (`skills`) directly into Firestore in per-grade or single-subject mode without duplicating existing records.

### Classroom, Homework & Analytics
- **Class Management**: Class codes, student join requests, teacher approval, enrollment tracking, and real-time immutable class chat.
- **Homework Workflows**: File-based and online-quiz assignments with private signed file uploads/downloads, role-scoped submission subscriptions, and teacher grading.
- **Analytics & Leaderboards**: Deduplicated student/class performance dashboards, topic accuracy tracking, weakness detection, AI learning analysis, and personalized practice sets.

---

## Architecture

```mermaid
flowchart LR
  Browser["React 19 + Vite 8 SPA (TypeScript, Tailwind 4, KaTeX)"]
  VercelAPI["Express Serverless API (api/index.ts -> server.ts)"]
  FirebaseAuth["Firebase Authentication (ID Tokens)"]
  Firestore["Cloud Firestore (Strict RBAC Rules + 7 Indexes)"]
  Supabase["Supabase Private Storage (smartexam-files)"]
  Gemini["Google Gemini AI (Extraction & Analysis)"]

  Browser -->|Auth & ID Tokens| FirebaseAuth
  Browser -->|Role-Scoped Reads, Autosave & Ink Workspaces| Firestore
  Browser -->|Bearer ID Token API Calls| VercelAPI
  VercelAPI -->|Verify ID Token & RBAC| FirebaseAuth
  VercelAPI -->|Authoritative Metadata & Optional Admin Writes| Firestore
  VercelAPI -->|Server-Only Answer Keys & Graded Attempts| Supabase
  VercelAPI -->|AI Extraction, Essay Suggestions & Insights| Gemini
```

---

## Security Architecture

SmartExam follows defense-in-depth and least-privilege principles across frontend, API, database, and storage layers:

- **Zero Client-Side Score Forgery & Answer-Key Isolation (`SEC-005`)**:
  - Exam answer keys are stripped from student-facing `examinations` documents and sanitized across student views (`studentAnswerPrivacy`, `examAnswerDisplay`). Server-only keys are stored in `private/exam-answer-keys/{examId}.json`.
  - Final grading executes strictly on the backend (`POST /api/exams/finalize-attempt`) using server-held answer keys and persists finalized scores authoritatively to **Supabase Private Storage** (`private/exam-attempts/{examId}/{attemptId}.json`) — **fail-closed (`HTTP 503`)** if durable server persistence fails, with **zero client-side score fallback**.
  - Firestore Security Rules restrict students on `/exam_attempts` exclusively to `in_progress` creation and answer autosave (`affectedKeys().hasOnly(...)`), forbidding all score, grading, and finalization fields.
- **Strict Role-Based Access Control (RBAC) & Scoped Subscriptions**:
  - Admin and teacher privileges are verified authoritatively against Firestore `/admins/{uid}` and `/teachers/{uid}` (zero hardcoded email backdoors; sample seeding endpoints removed).
  - Students cannot self-escalate roles in `/users`, self-enroll in `/students`, or list other users' PII; `exam_attempts` and `homework_submissions` subscriptions are strictly scoped by role and ownership.
  - Exam correction workspaces (`exam_correction_workspaces`, `question_annotations`, `stroke_chunks`) restrict all writes to the owning teacher or verified admin (with OCC monotonic revisions, atomic `getAfter()` summary checks, immutable chunks, and physical workspace delete lock), while granting students read-only access strictly for published exams.
- **Environment-First Firebase Config & Split-Brain Protection**:
  - `firebaseConfigResolver.ts` enforces environment variables in production (`Vercel` / `NODE_ENV=production`), fails closed on missing config or client/server target mismatches (`FIREBASE_CONFIG_SPLIT_BRAIN`), and blocks fallback to legacy projects or local JSON files.
- **Private Storage & Path Isolation**:
  - Bucket `smartexam-files` runs in **Private** mode with `0` public RLS policies; all uploads/downloads use server-verified paths, ownership checks, magic-byte image validation, and traversal blocking (`..`, `private/*`, `exam-documents/*`).
- **HTTP Hardening (`vercel.json`)**:
  - Deployed with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `Cache-Control: no-store, no-cache, must-revalidate, private` on `/api/*`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, Three.js, Lucide Icons, Motion, Recharts, KaTeX |
| **Backend API** | Express 4 (Node.js ESM), Vercel Serverless Functions (`api/index.ts`), Zod 4 |
| **Auth & Database** | Firebase 13 (Authentication + Cloud Firestore), `firestore.rules`, `firestore.indexes.json` |
| **Object Storage** | Supabase Storage (`@supabase/supabase-js`, Private bucket) |
| **AI & Document Parsing** | Google GenAI SDK (`@google/genai`), `pdfjs-dist`, `mammoth`, `xlsx`, `jszip` |
| **CI/CD** | GitHub Actions (`.github/workflows/ci.yml`, `cd.yml`), Vercel |

---

## Project Structure

```text
OnlineExam/
├── .github/workflows/             # GitHub Actions CI (lint/tests/build/emulator) & CD pipelines
├── api/                           # Vercel Serverless entrypoint (exports Express app)
├── scripts/                       # Security verification, admin provisioning & migration CLIs
│   ├── firestore-migration/       # Wave-based, create-only ADC Firestore importer & verifier
│   ├── firestore-rules-emulator.test.ts  # 215-assertion Firestore Rules Emulator suite
│   ├── provision-admin.ts         # Initial admin provisioning utility (`npm run provision-admin`)
│   ├── verify-admin-preflight.ts  # Admin preflight verification CLI
│   └── verify-production-security.ts     # Read-only production security probe
├── src/
│   ├── components/
│   │   ├── analytics/             # Class, teacher, and student analytics & AI insights
│   │   ├── auth/                  # Authentication and role onboarding UI
│   │   ├── classes/               # Class management, join requests, and class chat
│   │   ├── common/                # MathRenderer, DiagramRenderer, SharedStimulus, classifiers
│   │   ├── correction/            # Exam Correction ("Chữa đề") ink canvas, navigator & PDF export
│   │   ├── dashboard/             # Teacher and Student dashboards
│   │   ├── documents/             # Source document upload & AI extraction review
│   │   ├── exams/                 # Exam creator, OnlineExamEngine, monitor, leaderboard
│   │   ├── homework/              # File & quiz homework management and student view
│   │   ├── landing/               # Interactive Three.js 3D hero canvas (`SmartExam3DCanvas`)
│   │   ├── physicsLab/            # Virtual Physics Lab, KNTT 116-lesson knowledge & THPTQG lab
│   │   ├── questions/             # Canonical question bank & LaTeX/image editors
│   │   ├── students/              # Student roster & detail modals
│   │   ├── subjects/              # Subject/chapter/skill manager & Physics curriculum sync modal
│   │   └── views/                 # Admin dashboard, student views, public landing & security view
│   ├── context/                   # AuthContext (Firebase Auth + RBAC profile sync)
│   ├── firebase/                  # Environment-first Firebase client initialization
│   ├── hooks/                     # Custom React hooks (e.g., useQuestionImagePaste)
│   ├── services/                  # dbService & correctionService (Firestore + API layer)
│   ├── types/                     # Shared TypeScript domain & correction interfaces
│   └── utils/                     # Grading, deadlines, attempts, ink/PDF, LaTeX/TikZ, config & tests
├── server.ts                      # Express API server & Vite dev middleware
├── firestore.rules                # Hardened Cloud Firestore Security Rules
├── firestore.indexes.json         # 7 composite Firestore indexes
├── storage.rules                  # Firebase Storage rules (default-deny)
├── firebase.json                  # Firebase rules, indexes & local Emulator configuration
├── vercel.json                    # Vercel rewrites & HTTP security headers
└── .env.example                   # Environment variable template (placeholders only)
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20` (tested on Node 24)
- **Java JDK** `>= 25` *(only required if running the local Firebase Firestore Emulator)*
- A **Firebase** project (Authentication + Firestore `(default)` database) and a **Supabase** project with a **Private** Storage bucket named `smartexam-files`

### 1. Install Dependencies
```bash
git clone https://github.com/NguyenVietHoang-25021777/OnlineExam.git
cd OnlineExam
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` for local development (never commit `.env` to Git):

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Server-only | Yes | Google Gemini API key for AI extraction, essay suggestions, and learning insights |
| `SUPABASE_URL` | Server-only | Yes | Supabase Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SECRET_KEY` | Server-only | Yes | Supabase Secret / Service Role key (server-only, never prefix with `VITE_`) |
| `SUPABASE_BUCKET` | Server-only | Optional | Private bucket name (defaults to `smartexam-files`) |
| `VITE_FIREBASE_PROJECT_ID` | Client (Public) | Yes (Prod) | Firebase Project ID for the Vite SPA |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | Client (Public) | Yes (Prod) | Firestore database ID (e.g., `(default)`) |
| `VITE_FIREBASE_API_KEY` | Client (Public) | Yes (Prod) | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (Public) | Yes (Prod) | Firebase Auth domain |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client (Public) | Yes (Prod) | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client (Public) | Yes (Prod) | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Client (Public) | Yes (Prod) | Firebase Web App ID |
| `FIREBASE_PROJECT_ID` | Server-only | Yes (Prod) | Server runtime Firebase Project ID (must match `VITE_FIREBASE_PROJECT_ID`) |
| `FIREBASE_FIRESTORE_DATABASE_ID` | Server-only | Yes (Prod) | Server runtime Firestore database ID (must match `VITE_FIREBASE_FIRESTORE_DATABASE_ID`) |
| `FIREBASE_API_KEY` | Server-only | Yes (Prod) | Server runtime Firebase API key (must match `VITE_FIREBASE_API_KEY`) |
| `APP_URL` | Server-only | Optional | Public deployment URL |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Server-only | Optional | Service account JSON (or base64) for server-authoritative correction writes & Firestore Admin dual-write (or split `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`) |
| `PRIMARY_ADMIN_EMAIL` | Server-only | Optional | Optional server-side primary admin bootstrap override |

### 3. Run Locally
```bash
npm run dev
```

### 4. Type Check & Production Build
```bash
npm run lint
npm run build
```

### 5. Utility Scripts
```bash
npm run provision-admin -- --email=admin@example.com   # Provision initial admin account
```

---

## Testing & Verification

### Unit & Regression Test Suites (28 Suites)
Run individual suites with `npx tsx`:
```bash
# Core grading, custom scoring, exam deadlines, paper export, attempts & answer privacy
npx tsx src/utils/gradingConsistency.test.ts
npx tsx src/utils/customExamScoring.test.ts
npx tsx src/utils/singleChoiceSelection.test.ts
npx tsx src/utils/examAttempts.test.ts
npx tsx src/utils/examDeadline.test.ts
npx tsx src/utils/examPaperExport.test.ts
npx tsx src/utils/examAnswerDisplay.test.ts
npx tsx src/utils/studentAnswerPrivacy.test.ts
npx tsx src/utils/practiceClassification.test.ts
npx tsx src/utils/sampleDataFilter.test.ts

# Security, API & Firebase config resolution
npx tsx src/utils/securityRemediation.test.ts
npx tsx src/utils/apiBugFixes.test.ts
npx tsx src/utils/firebaseConfigResolver.test.ts

# Exam Correction Workspace ("Chữa đề"), Ink Engine & PDF Export
npx tsx src/utils/inkEngine.test.ts
npx tsx src/utils/correctionWorkspace.test.ts
npx tsx src/utils/correctionServerPolicy.test.ts
npx tsx src/utils/correctionClientSdk.test.ts
npx tsx src/utils/correctionPdfExport.test.ts
npx tsx src/utils/correctionPhaseD.test.ts
npx tsx src/utils/correctionPhaseE1.test.ts
npx tsx src/utils/correctionUpgrade.test.ts
npx tsx src/utils/studentCorrectionEligibility.test.ts

# LaTeX, TikZ, shared stimuli & media
npx tsx src/utils/latexParserAndMedia.test.ts
npx tsx src/utils/sharedStimulus.test.ts
npx tsx src/utils/clipboardImage.test.ts

# Virtual Physics Lab & KNTT Curriculum Sync
npx tsx src/components/physicsLab/physicsEngine.test.ts
npx tsx src/components/physicsLab/knttLessonKnowledge.test.ts
npx tsx src/utils/physicsCurriculumSync.test.ts
```

### Firestore Security Rules Emulator Suite (215 Assertions)
Validates `firestore.rules` end-to-end against the live local Firebase Firestore Emulator (RBAC, score forgery prevention, adversarial bypasses, and Exam Correction Workspace rules):
```bash
npx -y firebase-tools@latest emulators:exec --project smart-exam-84736 --only firestore "npx tsx scripts/firestore-rules-emulator.test.ts"
```

### Firestore Migration Offline Test Suite
Validates the wave-based, create-only Firestore REST migration tooling (`scripts/firestore-migration/README.md`) with zero network calls:
```bash
node --test scripts/firestore-migration/import-v1.test.mjs scripts/firestore-migration/verify-v1.test.mjs
```

### Read-Only Production Security Probe
```bash
APP_URL="https://online-exam-olive.vercel.app" npx tsx scripts/verify-production-security.ts
```

---

## CI/CD & Deployment

### GitHub Actions Workflows
- **CI (`.github/workflows/ci.yml`)** — runs on `push` / `pull_request` to `main` and `workflow_dispatch`:
  - `lint-test-build`: TypeScript check (`npm run lint`), all 28 `src/**/*.test.ts` suites, 44 Firestore migration offline tests, and Vite production build (`npm run build`).
  - `firestore-rules`: Runs the 215-assertion Firestore Security Rules Emulator suite on Node 22 + Java 25.
- **CD (`.github/workflows/cd.yml`)** — runs after CI succeeds on `main` (or via `workflow_dispatch`):
  - Deploys `firestore.rules` & `firestore.indexes.json` when `FIREBASE_SERVICE_ACCOUNT` secret is configured.
  - Deploys Vercel production when `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` secrets are configured (optional if using Vercel Git Integration).
  - Runs the read-only production security probe (`scripts/verify-production-security.ts`) when `FIREBASE_API_KEY` secret is configured.

### Manual Deployment
1. **Vercel**: Connect the repository, configure all required client (`VITE_FIREBASE_*`) and server-only (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_FIRESTORE_DATABASE_ID`, `FIREBASE_API_KEY`, and optionally `SUPABASE_BUCKET=smartexam-files` and `FIREBASE_SERVICE_ACCOUNT_JSON`) environment variables, and deploy `main`.
2. **Supabase**: Ensure bucket `smartexam-files` is set to **Private** with no public read/write policies.
3. **Firebase**: Deploy Firestore security rules and composite indexes via Firebase CLI:
   ```bash
   npx firebase-tools@latest deploy --only firestore:rules,firestore:indexes
   ```

---

## License

This project is maintained for educational and portfolio demonstration purposes.
