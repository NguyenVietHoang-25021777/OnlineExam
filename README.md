<div align="center">

# SmartExam — Online Examination, Homework & Virtual Physics Lab Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-online--exam--olive.vercel.app-6366f1?style=for-the-badge&logo=vercel&logoColor=white)](https://online-exam-olive.vercel.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Private%20Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Gemini AI](https://img.shields.io/badge/Google-Gemini%20AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)

**A full-stack, security-hardened online learning and examination platform tailored for Vietnamese high school classrooms and THPTQG (National High School Graduation Exam) preparation.**

[Live App](https://online-exam-olive.vercel.app/) • [Features](#-key-features) • [Architecture](#-architecture) • [Security](#-security-architecture) • [Getting Started](#-getting-started) • [Testing](#-testing--verification)

</div>

---

## Overview

**SmartExam** streamlines teaching, assessment, and personalized practice for teachers, students, and school administrators:

- **Teachers** manage classes, subjects, curriculum chapters/topics, canonical question banks, AI-assisted exam extraction from PDF/DOCX/LaTeX files, online examinations, file & quiz homework, live proctoring telemetry, manual essay grading, and class analytics.
- **Students** join classes via approval workflow, take timed online examinations with autosave and configurable retakes, practice by **Classroom Topic** or **THPTQG Exam Practice**, explore an interactive **Virtual Physics Lab**, track personal score history & topic weaknesses, and chat inside class channels.
- **Administrators** review teacher applications, manage RBAC roles (`/admins`, `/teachers`, `/users`), and oversee platform governance.

---

## Key Features

### Examination & Assessment Engine
- **Vietnamese THPTQG Standard 10-Point Structure**:
  - **Part I — Single-Choice MCQ**: Strict single-option radio selection, option/question shuffling, and shared-stimulus group ordering.
  - **Part II — True/False (4 Statements)**: Independent `a/b/c/d` selections with official tiered partial scoring (`0.1 / 0.25 / 0.5 / 1.0`).
  - **Part III — Short Answer / Numeric**: Comma/dot decimal normalization (`2,5` ≡ `2.5`) and multi-accepted-answer matching.
  - **Essay / Manual Grading**: Teacher manual review and feedback workflow.
- **Multi-Attempt & Retake Governance**: Configurable `maxAttempts` (`1`, `N`, or unlimited), deadlines, late-submission controls, resume-in-progress recovery, and official score policies (`highest` / `latest` with completion-time tie-breaker).
- **Structured Practice Classification**: Organizes both Homework and Online Examinations into **Classroom Topic Practice** (linked directly to curriculum chapters & lessons) and **THPTQG Exam Practice**, including post-creation metadata editing.
- **Real-Time Autosave & Proctoring Telemetry**: Debounced answer autosave, countdown timer with automatic timeout submission, and tab-switch / focus-loss monitoring logs.

### AI Document Extraction & LaTeX / Diagram Rendering
- **Multi-Format Question Ingestion**: Extracts structured questions from `.pdf`, `.docx`, `.xlsx`, and `.tex` files using deterministic LaTeX/TikZ parsing combined with **Google Gemini AI** chunked resumable extraction jobs.
- **Rich Math & Diagrams**: Full **KaTeX** rendering, TikZ-to-SVG diagram rendering, shared-stimulus passages/tables, and clipboard image upload with magic-byte validation.

### Interactive Virtual Physics Lab
- **53+ Interactive Physics Experiments & 18 THPTQG Problem Modules** covering mechanics, oscillations, mechanical waves, acoustics, AC circuits, electromagnetism, and optics, complete with guided multi-step KaTeX solutions and built-in practice questions.

### Classroom, Homework & Analytics
- **Class Management**: Class codes, student join requests, teacher approval, enrollment tracking, and real-time immutable class chat.
- **Homework Workflows**: File-based and online-quiz assignments with private signed file uploads/downloads and teacher grading.
- **Analytics & Leaderboards**: Deduplicated student/class performance dashboards, topic accuracy tracking, weakness detection, and personalized practice sets.

---

## Architecture

```mermaid
flowchart LR
  Browser["React 19 + Vite SPA (TypeScript, Tailwind, KaTeX)"]
  VercelAPI["Express Serverless API (api/index.ts -> server.ts)"]
  FirebaseAuth["Firebase Authentication (ID Tokens)"]
  Firestore["Cloud Firestore (Strict RBAC Rules)"]
  Supabase["Supabase Private Storage (smartexam-files)"]
  Gemini["Google Gemini AI (Extraction & Analysis)"]

  Browser -->|Auth & Real-Time Reads / Autosave| FirebaseAuth
  Browser -->|Scoped Reads & in_progress Autosave| Firestore
  Browser -->|Bearer ID Token API Calls| VercelAPI
  VercelAPI -->|Verify ID Token & RBAC| FirebaseAuth
  VercelAPI -->|Authoritative Metadata Lookup| Firestore
  VercelAPI -->|Server-Only Answer Keys & Graded Attempts| Supabase
  VercelAPI -->|AI Extraction & Insights| Gemini
```

---

## Security Architecture

SmartExam follows defense-in-depth and least-privilege principles across frontend, API, database, and storage layers:

- **Zero Client-Side Score Forgery (`SEC-005`)**:
  - Exam answer keys are stripped from student-facing `examinations` documents and persisted server-only in `private/exam-answer-keys/{examId}.json`.
  - Final grading executes strictly on the backend (`POST /api/exams/finalize-attempt`) using server-held answer keys and persists finalized scores authoritatively to **Supabase Private Storage** (`private/exam-attempts/{examId}/{attemptId}.json`) — **fail-closed (`HTTP 503`)** if durable server persistence fails, with **zero client-side score fallback**.
  - Firestore Security Rules restrict students on `/exam_attempts` exclusively to `in_progress` creation and answer autosave (`affectedKeys().hasOnly(...)`), forbidding all score, grading, and finalization fields.
- **Strict Role-Based Access Control (RBAC)**:
  - Admin and teacher privileges are verified authoritatively against Firestore `/admins/{uid}` and `/teachers/{uid}` (zero hardcoded email backdoors).
  - Students cannot self-escalate roles in `/users`, self-enroll in `/students`, or list other users' PII.
- **Private Storage & Path Isolation**:
  - Bucket `smartexam-files` runs in **Private** mode with `0` public RLS policies; all uploads/downloads use server-verified paths, ownership checks, magic-byte image validation, and traversal blocking (`..`, `private/*`, `exam-documents/*`).
- **HTTP Hardening**:
  - Deployed on Vercel with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Cache-Control: no-store` on API routes.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons, Motion, Recharts, KaTeX |
| **Backend API** | Express 4 (Node.js ESM), Vercel Serverless Functions (`api/index.ts`), Zod |
| **Auth & Database** | Firebase Authentication, Cloud Firestore (`firestore.rules`) |
| **Object Storage** | Supabase Storage (`@supabase/supabase-js`, Private bucket) |
| **AI & Document Parsing** | Google GenAI SDK (`@google/genai`), `pdfjs-dist`, `mammoth`, `xlsx`, `jszip` |

---

## Project Structure

```text
OnlineExam/
├── api/                         # Vercel Serverless entrypoint (exports Express app)
├── scripts/                     # Firestore Emulator rules tests & read-only verification CLIs
│   ├── firestore-rules-emulator.test.ts
│   ├── verify-admin-preflight.ts
│   └── verify-production-security.ts
├── src/
│   ├── components/
│   │   ├── analytics/           # Class, teacher, and student analytics dashboards
│   │   ├── auth/                # Authentication and role onboarding UI
│   │   ├── classes/             # Class management, join requests, and class chat
│   │   ├── documents/           # Source document upload & AI extraction review
│   │   ├── exams/               # Exam creator, OnlineExamEngine, monitor, leaderboard
│   │   ├── homework/            # File & quiz homework management and student view
│   │   ├── physicsLab/          # Interactive Virtual Physics Lab & simulation engine
│   │   ├── questions/           # Canonical question bank & LaTeX/image editors
│   │   ├── students/            # Student roster & detail modals
│   │   ├── subjects/            # Subject, chapter, topic, and skill curriculum manager
│   │   └── views/               # Admin dashboard & security permissions overview
│   ├── context/                 # AuthContext (Firebase Auth + RBAC profile sync)
│   ├── firebase/                # Firebase client initialization
│   ├── services/                # dbService (Firestore + authenticated backend API layer)
│   ├── types/                   # Shared TypeScript domain interfaces
│   └── utils/                   # Grading engine, attempt policies, LaTeX/TikZ, security tests
├── server.ts                    # Express API server & Vite dev middleware
├── firestore.rules              # Hardened Cloud Firestore Security Rules
├── storage.rules                # Firebase Storage rules (default-deny / private blocked)
├── firebase.json                # Firebase database & local Emulator configuration
├── vercel.json                  # Vercel rewrites & HTTP security headers
└── .env.example                 # Environment variable template (placeholders only)
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20` (tested on Node 24)
- **Java JDK** `>= 21` *(only required if running the local Firebase Firestore Emulator)*
- A **Firebase** project (Authentication + Firestore) and a **Supabase** project with a **Private** Storage bucket named `smartexam-files`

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
| `GEMINI_API_KEY` | Server-only | Yes | Google Gemini API key for AI document extraction and learning insights |
| `SUPABASE_URL` | Server-only | Yes | Supabase Project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SECRET_KEY` | Server-only | Yes | Supabase Secret / Service Role key (server-only, never prefix with `VITE_`) |
| `SUPABASE_BUCKET` | Server-only | Optional | Private bucket name (defaults to `smartexam-files`) |
| `APP_URL` | Server-only | Optional | Public deployment URL |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Server-only | Optional | Enables optional Firestore Admin dual-write alongside Supabase |
| `PRIMARY_ADMIN_EMAIL` | Server-only | Optional | Optional server-side bootstrap override |

### 3. Run Locally
```bash
npm run dev
```

### 4. Production Build & Type Check
```bash
npm run lint
npm run build
```

---

## Testing & Verification

### Unit & Regression Test Suites
```bash
npx tsx src/utils/securityRemediation.test.ts
npx tsx src/utils/gradingConsistency.test.ts
npx tsx src/utils/singleChoiceSelection.test.ts
npx tsx src/utils/examAttempts.test.ts
npx tsx src/utils/practiceClassification.test.ts
npx tsx src/utils/clipboardImage.test.ts
npx tsx src/utils/sharedStimulus.test.ts
npx tsx src/components/physicsLab/physicsEngine.test.ts
```

### Firestore Security Rules Emulator Suite (41 Assertions)
Validates `firestore.rules` directly against the live Firebase Firestore Emulator:
```bash
npx firebase-tools@latest emulators:exec --only firestore "npx tsx scripts/firestore-rules-emulator.test.ts"
```

### Read-Only Production Security Probe
```bash
APP_URL="https://online-exam-olive.vercel.app" npx tsx scripts/verify-production-security.ts
```

---

## Deployment

1. **Vercel**: Connect the repository, configure the server-only environment variables (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and optionally `SUPABASE_BUCKET=smartexam-files`), and deploy `main`.
2. **Supabase**: Ensure bucket `smartexam-files` is set to **Private** with no public read/write policies.
3. **Firebase**: Publish `firestore.rules` to your Firestore database via Firebase CLI (`npx firebase-tools@latest deploy --only firestore:rules`) or the Firebase Console (**Firestore Database → Security → Publish**).

---

## License

This project is maintained for educational and portfolio demonstration purposes.
