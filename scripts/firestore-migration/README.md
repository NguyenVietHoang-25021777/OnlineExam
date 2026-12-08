# SmartExam — Firestore REST Migration Importer (`import-v1.mjs`)

Wave-based, zero-overwrite Firestore REST API v1 importer using **Google Application Default Credentials (ADC)**.

---

## 1. Migration Scope (Locked)

| Parameter | Value |
|---|---|
| Source Project | `noted-coast-bv4kj` |
| Source Database | `ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e` |
| Destination Project | `smart-exam-84736` |
| Destination Database | `(default)` |
| Snapshot Path | `C:\Users\Admin\smartexam-firestore-audit\firestore-source-snapshot-v1.json` |
| Manifest Path | `C:\Users\Admin\smartexam-firestore-audit\firestore-source-manifest-v1.json` |
| Snapshot SHA-256 | `9F68CE9F6696EC7AA0E721462BDD11C1DC1071ABEE1C4C73DDC461F3069586EF` |
| External Checkpoint Path | `C:\Users\Admin\smartexam-firestore-audit\import-checkpoint-v1.json` *(must remain outside Git)* |
| Scope | 25 root collections, 565 documents, 8 waves |

---

## 2. Built-In Safety Guarantees

- **Dry-run by default:** Running without `--execute --confirm-destination smart-exam-84736` performs offline validation and batch planning only (zero network/write calls).
- **Hard-locked EXECUTE identities (Phase 5.4B):** In `--execute` mode, all four identities are immutably locked (`noted-coast-bv4kj` / `ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e` → `smart-exam-84736` / `(default)`). Passing `--source-project`, `--source-database`, `--dest-project`, or `--dest-database` with `--execute` — or any identity/confirmation mismatch — triggers an immediate hard-stop before ADC token acquisition, HTTP requests, or checkpoint creation/modification.
- **Pre-flight integrity checks:** Verifies snapshot SHA-256 against both expected SHA-256 and manifest, verifies source/destination project & database IDs, rejects unexpected/missing collections, duplicate keys, subcollections, or mismatched collection counts.
- **Empty destination check:** Before Wave 1 (when checkpoint has 0 verified docs), calls `:listCollectionIds` and hard-stops if any root collection exists.
- **Create-only writes:** Every write in every `documents:commit` batch includes `currentDocument: { exists: false }`. Existing documents are never overwritten.
- **Strict batch caps:** Maximum **50 documents** AND maximum **4 MiB** UTF-8 JSON per `documents:commit` request, with deterministic `docId` sorting.
- **Timeout & 409/5xx reconciliation:** On timeout, network drop, `500/502/503/504`, or `409 ALREADY_EXISTS`, the script fetches each document in the batch via `GET` and compares canonical SHA-256 of `fields`:
  - `404 NOT_FOUND` → retried with bounded exponential backoff (`exists: false`).
  - `200 OK` + **matching canonical SHA-256** → recorded as verified in checkpoint and never retried.
  - `200 OK` + **different canonical SHA-256** → **immediate HARD STOP** (no overwrite).
- **Data fidelity:** Never alters document IDs, field names, typed values, or `stringValue` (preserves legacy `firebasestorage.googleapis.com` URL in `uploaded_files/file_verify_1793518776553`). Never injects `createTime`, `updateTime`, or `name` into `fields`; stores original snapshot metadata separately in the external checkpoint for reconciliation.
- **Reference guard:** Rewrites `referenceValue` only when matching the exact source prefix; hard-stops if any `referenceValue` lies outside the allowed prefix.
- **Zero credential leaks:** Acquires short-lived ADC access tokens via `gcloud.cmd auth application-default print-access-token --quiet` through `cmd.exe` (`ComSpec`) with fixed arguments on Windows, or directly via `gcloud` on Linux/macOS (15s timeout, 40-minute in-memory cache, `shell` disabled). Never prints or writes tokens to logs, errors, or checkpoints.

---

## 3. Prerequisites (Windows PowerShell)

1. Node.js `>= 18` installed (`node -v`).
2. Google Cloud ADC authenticated with Owner / Firestore access on `smart-exam-84736`:
   ```powershell
   gcloud auth application-default login
   ```
3. Verify snapshot and manifest exist at `C:\Users\Admin\smartexam-firestore-audit\`.
4. Confirm Firestore Rules and all 7 composite Indexes are deployed and `Enabled` on `smart-exam-84736 / (default)`.

---

## 4. Offline Dry-Run (Run First — Zero Writes)

Validates snapshot SHA-256, manifest, all 8 waves (25 collections / 565 docs), canonical hashes, and batch counts completely offline:

```powershell
node scripts/firestore-migration/import-v1.mjs --dry-run --wave all
```

---

## 5. Wave-by-Wave Execution Runbook (Manual Operator Execution Only)

> **DO NOT run these commands during Phase 5.4A.** Execute wave-by-wave only when explicitly authorized to begin live import.

| Wave | Collections & Expected Document Counts | Subtotal |
|---|---|---|
| 1 | `admins` (1), `teachers` (7), `users` (13), `teacher_applications` (5) | 26 |
| 2 | `subjects` (8), `topics` (12), `skills` (16) | 36 |
| 3 | `classes` (5), `students` (113), `class_join_requests` (9), `class_enrollments` (10) | 137 |
| 4 | `documents` (4), `uploaded_files` (48), `uploadedFiles` (42) | 94 |
| 5 | `questions` (64), `answer_keys` (64) | 128 |
| 6 | `examinations` (8), `exam_answer_keys` (3), `assignments` (5) | 16 |
| 7 | `exam_attempts` (14), `monitoring_logs` (101), `homework_submissions` (1) | 116 |
| 8 | `student_topic_stats` (8), `student_weaknesses` (2), `practice_sets` (2) | 12 |
| **Total** | **25 collections** | **565** |

### Wave 1 (Initial — verifies destination root is 100% empty)
```powershell
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --wave 1
```

### Wave 2 through Wave 8 (Resume from verified external checkpoint)
```powershell
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 2
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 3
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 4
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 5
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 6
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 7
node scripts/firestore-migration/import-v1.mjs --execute --confirm-destination smart-exam-84736 --resume --wave 8
```

### Resuming After an Interruption or Transient Timeout
Re-run the **exact same wave command** with `--resume`. Any documents already verified in `C:\Users\Admin\smartexam-firestore-audit\import-checkpoint-v1.json` are skipped; any in-flight documents are reconciled via `GET` + canonical SHA-256 before retrying missing (`404`) items.

> If `HASH_MISMATCH_ON_EXISTING_DOCUMENT` occurs, **stop immediately** and inspect the conflicting document in `smart-exam-84736 / (default)`. Never delete the checkpoint or force an overwrite.

---

## 6. Running the Offline Test Suite

```powershell
node --test scripts/firestore-migration/import-v1.test.mjs
```

All tests use synthetic fixtures in an isolated OS temp directory and an in-memory mock HTTP handler—zero network calls and zero Firebase API calls are made.
