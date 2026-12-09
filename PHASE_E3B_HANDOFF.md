# PHASE E.3B — BÁO CÁO BÀN GIAO MÃ NGUỒN (LOCAL PROJECT HANDOFF)

- **Dự án:** SmartExam (`D:\PROJECT\OnlineExam`)
- **Kiến trúc bàn giao:** Firebase Client SDK + Hardened Firestore Security Rules + OCC (`runTransaction`) + Immutable Copy-on-Write Chunks
- **Firebase đích mặc định (local Emulator / project identity):**
  - Project ID: `smart-exam-84736`
  - Database ID: `(default)`
- **Cam kết an toàn:**
  - Không triển khai tính năng mới ngoài Phase E.3B.
  - Không kết nối hoặc ghi dữ liệu lên Firebase Production.
  - Không deploy `firestore.rules` hay Vercel.
  - Không tự động `git commit` hay `git push`.
  - Không yêu cầu Firebase Service Account hay gói Blaze.

---

## 1. Gói tệp bàn giao đầy đủ (15 tệp riêng biệt, không rút gọn)

Toàn bộ **15 file đầy đủ 100% nội dung** (18,392 dòng / 722,126 byte, không dùng `...`, không lược bỏ import/helper/type) được bàn giao theo cả hai hình thức:

1. **15 tệp riêng biệt ở đúng đường dẫn chuẩn trong workspace** (có thể mở, kiểm tra hoặc tải xuống trực tiếp qua chức năng *Download App / Export* của Google AI Studio).
2. **Gói nén chỉ gồm đúng 15 file (byte-identical, đã đối chiếu từng SHA-256):**
   - Archive: `phase-e3b-handoff/phase-e3b-15-files.zip`
   - Size: `158,158` bytes
   - ZIP SHA-256: `1b41ff831252a86b304e4b8d1ee789328987df057d284c328230850636dda874`
   - Manifest SHA-256: `phase-e3b-handoff/manifest.sha256`
   - Script áp dụng an toàn có backup & kiểm tra SHA-256 cho Windows: `phase-e3b-handoff/apply-to-local.ps1`

---

## 2. Danh sách 15 file & bảng SHA-256

| # | Đường dẫn file | Số dòng | Kích thước (bytes) | SHA-256 |
|---:|---|---:|---:|---|
| 1 | `firestore.rules` | 1,689 | 81,331 | `5eb2570f4d81bb12da08fc0c88630629f738ce984e3a981a0e34805965d700f0` |
| 2 | `firebase-blueprint.json` | 625 | 29,524 | `2b2c78fbe2e77cc0a070cbe2e49e0ccb84d6afbd000af2a1d2c243748ccfd45c` |
| 3 | `.firebaserc` | 5 | 58 | `c348de975e0892b4b1ab01511cd0bc56123c24448e3166c92d2d66b8b0c5f3d1` |
| 4 | `src/types/correction.ts` | 292 | 10,174 | `d802e9dab967b4c2f1850cc835da4e141bf7fcde89b92b4f179e0bdb43f64c16` |
| 5 | `src/utils/correctionPersistence.ts` | 506 | 18,093 | `216da116f50a97f608528e5a3a0b96a95435ff50400294e1b534f137aabace08` |
| 6 | `src/services/correctionService.ts` | 725 | 24,746 | `fe5c9065585297224d1c33bd1fede2ee72a91e21a31b6153225a3f4613ac1b77` |
| 7 | `server.ts` | 6,972 | 268,151 | `9cf1ff70610c347b445e77b33cb8384f92a18c0aeaab4d029642bc7b2fc70821` |
| 8 | `src/utils/correctionAutosave.ts` | 520 | 17,023 | `98156af55259e279e467b1f2123fe959dc6d2d0ae6e34258827515678fca53fa` |
| 9 | `src/components/correction/ExamCorrectionWorkspaceView.tsx` | 1,594 | 63,658 | `1d0222c9db2522afd0b43ee0f49104e5c1f2602d5e4271fbe51f57948ef98a28` |
| 10 | `src/utils/correctionClientSdk.test.ts` | 729 | 27,636 | `ccd7d2e218944c12a8f782e375ea9f40d1ad38113de43b04d35093caba16ca5` |
| 11 | `scripts/firestore-rules-emulator.test.ts` | 1,655 | 58,106 | `1cac34525aa3cac3d95f8dde18eea7b0ed34bbdc74beb06192e43f544ad688e5` |
| 12 | `src/utils/correctionPhaseD.test.ts` | 1,096 | 43,066 | `f17253b81df98d126c26467ac1fe49a011a6e7e6b7d7dfbf3860b5fa0c485f94` |
| 13 | `src/utils/correctionServerPolicy.test.ts` | 654 | 26,443 | `4f743646f855b87a6e2e92b059d0ec8d8a162f69e5f2b245a3c784076645f2f8` |
| 14 | `src/utils/securityRemediation.test.ts` | 889 | 37,099 | `46001742e88abb14c63ff6e9b88245008cdce48346209524d5e20b4f82e1c6cd` |
| 15 | `src/utils/firebaseConfigResolver.test.ts` | 441 | 17,018 | `a65c000192d9f9ca270ed539318c16e322f5f53be375cba15ba1c6a503e21779` |

---

## 3. Kiểm tra tính nhất quán (8/8 PASS)

1. **`correctionService.ts` dùng Firebase Client SDK & `runTransaction`:** **PASS** — Export `createClientFirestoreCorrectionAdapter()`, thực hiện toàn bộ reads trước writes trong `runTransaction(firestoreDb, ...)`, `setDoc`, `getDocs`, `deleteDoc`.
2. **Không còn gọi `/api/correction` cho lưu annotation/chunk:** **PASS** — `grep` xác nhận `0` chuỗi `/api/correction` và `0` lời gọi `fetch(` trong `src/services/correctionService.ts`.
3. **`server.ts` khóa endpoint cũ bằng HTTP `410 Gone`:** **PASS** — Cả `POST /api/correction/workspaces/:workspaceId/annotations/:questionDocId` và `DELETE /api/correction/workspaces/:workspaceId` trả fail-closed `res.status(410).json(...)`; không còn gọi `executeAuthoritativeAnnotationSave`.
4. **Firestore Rules cho phép Client SDK hợp lệ theo E.3B:** **PASS** — Cho phép owner-teacher active (không `suspended`) hoặc verified admin tạo/cập nhật workspace (2 nhánh UI / atomic summary), tạo/cập nhật `question_annotations` (`revision == 1` hoặc `pre + 1`), tạo/xóa hợp lệ `stroke_chunks`; khóa `allow delete: if false` trên workspace.
5. **Đồng bộ nguyên tử summary & annotation kèm kiểm tra `revision`:** **PASS** — `isAtomicCorrectionSummarySync` + `isConsistentSummaryWithPostAnnotation` dùng `exists`, `existsAfter`, `get`, `getAfter` xác minh `postAnn.revision == 1` (create) hoặc `get(ann).data.get('revision', 0) + 1` (update) và khớp tuyệt đối `revision`, `strokeCount`, `areaHeightPx`, `updatedAt`.
6. **Chunk bất biến & không xóa generation đang active:** **PASS** — `stroke_chunks` đặt `allow update: if false;`, `create` cấm trùng `chunkGeneration` đang active, và `delete` chỉ cho phép khi annotation không tồn tại, `overflowChunkCount == 0`, hoặc `chunkGeneration != resource.data.generation`.
7. **Rules Emulator tests phản ánh kiến trúc Client SDK E.3B:** **PASS** — Section 9 của `scripts/firestore-rules-emulator.test.ts` kiểm thử đầy đủ 13 kịch bản ma trận bảo mật + summary-only spoof + atomic OCC create/update qua `:commit`; Section 10 bổ sung Case 21b (`suspended` teacher dù còn `/teachers/{uid}`).
8. **Chính sách `answer_keys`, `exam_answer_keys`, `exam_attempts`, `homework_submissions` không bị nới lỏng:** **PASS** — Giữ nguyên 100% rules gốc; `securityRemediation.test.ts`, `examAttempts.test.ts`, `gradingConsistency.test.ts` đều PASS.

---

## 4. Kiểm tra cấu hình Emulator (`scripts/firestore-rules-emulator.test.ts`)

- Mặc định `PROJECT_ID`: `process.env.FIREBASE_PROJECT_ID || 'smart-exam-84736'` (đã xóa hoàn toàn `noted-coast-bv4kj`).
- Mặc định `DATABASE_ID`: `process.env.FIRESTORE_DATABASE_ID || '(default)'` (đã xóa hoàn toàn `ai-studio-18d5f1de-e52a-45d8-901b-74666407ad8e`).
- Mặc định `EMULATOR_HOST`: `process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'`.
- **Khóa cứng loopback chống fallback Production:** Script kiểm tra regex `^(127\.0\.0\.1|localhost|\[::1\]):\d{2,5}$` trước mọi request và lập tức ném lỗi nếu truyền host ngoài loopback (đã kiểm thử thực tế với `FIRESTORE_EMULATOR_HOST=firestore.googleapis.com` → bị chặn ngay trước khi gửi HTTP).

---

## 5. Kết quả kiểm thử

### A. Unit Tests offline (chạy thực tế bằng `npx tsx`)
- `src/utils/correctionClientSdk.test.ts`: **PASS (9/9)**
- `src/utils/correctionWorkspace.test.ts`: **PASS (13/13)**
- `src/utils/correctionPhaseD.test.ts`: **PASS (30/30)**
- `src/utils/correctionPhaseE1.test.ts`: **PASS (16/16)**
- `src/utils/correctionPdfExport.test.ts`: **PASS (13/13)**
- `src/utils/correctionServerPolicy.test.ts`: **PASS (11/11)**
- `src/utils/inkEngine.test.ts`: **PASS (13/13)**
- `src/utils/securityRemediation.test.ts`: **PASS**
- `src/utils/firebaseConfigResolver.test.ts`: **PASS**
- `src/utils/examAttempts.test.ts`: **PASS**
- `src/utils/gradingConsistency.test.ts`: **PASS**

### B. Build & TypeScript
- `npm run lint` (`tsc --noEmit`): **PASS (0 lỗi)**
- `npm run build` (Vite production build): **PASS**

### C. Firestore Rules Emulator (`scripts/firestore-rules-emulator.test.ts`)
- **Trạng thái trong container AI Studio:** **NOT RUN — ENVIRONMENT BLOCKER** (container không cài Java runtime: `Error: Could not spawn java -version`). Cần chạy trực tiếp trên máy Windows local có Java JDK ≥ 17 bằng lệnh ở Mục 7.

---

## 6. Các vấn đề chưa được chứng minh (`NOT PROVEN`)

1. **Thực thi thực tế `firestore.rules` trên Firestore Rules Emulator:** `NOT PROVEN` trong container do thiếu Java JDK; bắt buộc chạy trên máy local trước khi cân nhắc bất kỳ thao tác deploy nào.
2. **Phần tử giữa của mảng `strokes` (`strokes[1..N-2]`) và tọa độ điểm bên trong (`points[3..]`):** `NOT PROVEN` tại tầng Firestore Rules do CEL không có vòng lặp (Rules chỉ kiểm tra mẫu `strokes[0]`, `strokes[N-1]` và `points[0..2]`). Validation đầy đủ nằm ở client trước khi publish.
3. **Chunk giữa (`c0001..c{count-2}`) khi `overflowChunkCount > 2`:** `NOT PROVEN` tại tầng Rules (`hasBoundaryStrokeChunks` chỉ xác minh `c0000` và `c{count-1}`).
4. **Dung lượng byte chính xác dưới ngưỡng 650 KB / 550 KB:** `NOT PROVEN` tại tầng Rules (`*ByteSizeEstimate` do client báo cáo; trần 1 MiB/doc do Firestore Engine cưỡng chế).
5. **Tính xác định hash FNV-1a của `questionDocId`:** `NOT PROVEN` tại tầng Rules (Rules chỉ kiểm tra `isValidId` và khớp `data.id == questionDocId`).
6. **Chống ghi tràn (rate limiting) theo từng tài khoản giáo viên hợp lệ:** `NOT PROVEN` tại tầng Rules.
7. **Tranh chấp ghi thực tế (`1 write/sec/doc`) và kiểm thử trình duyệt đa tab:** `NOT PROVEN` trên Firestore/browser thật.

---

## 7. Hướng dẫn áp dụng sang `D:\PROJECT\OnlineExam` trên Windows

1. Tải toàn bộ dự án từ Google AI Studio (nút **Download** / **Export**) và giải nén ra thư mục tạm, ví dụ `C:\Temp\aistudio-export`.
2. Kiểm tra trước (Dry-Run — không ghi file):
   ```powershell
   powershell -ExecutionPolicy Bypass -File "C:\Temp\aistudio-export\phase-e3b-handoff\apply-to-local.ps1" -TargetRepo "D:\PROJECT\OnlineExam" -DryRun
   ```
3. Áp dụng 15 file (tự động backup file cũ và đối chiếu SHA-256 trước + sau khi copy):
   ```powershell
   powershell -ExecutionPolicy Bypass -File "C:\Temp\aistudio-export\phase-e3b-handoff\apply-to-local.ps1" -TargetRepo "D:\PROJECT\OnlineExam"
   ```
4. Chạy kiểm thử cục bộ tại `D:\PROJECT\OnlineExam` (tuyệt đối không deploy):
   ```powershell
   cd D:\PROJECT\OnlineExam
   npm run lint
   npm run build
   npx tsx src/utils/correctionClientSdk.test.ts
   npx tsx src/utils/correctionWorkspace.test.ts
   npx tsx src/utils/correctionPhaseD.test.ts
   npx tsx src/utils/correctionPhaseE1.test.ts
   npx tsx src/utils/correctionPdfExport.test.ts
   npx tsx src/utils/correctionServerPolicy.test.ts
   npx tsx src/utils/inkEngine.test.ts
   npx tsx src/utils/securityRemediation.test.ts
   npx tsx src/utils/firebaseConfigResolver.test.ts
   firebase emulators:exec --only firestore --project smart-exam-84736 "npx tsx scripts/firestore-rules-emulator.test.ts"
   ```
