import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadServerFirebaseConfig } from '../src/utils/serverFirebaseConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Load firebase config (env-first, local JSON fallback only in non-production dev)
const fbConfig = loadServerFirebaseConfig({
  env: process.env,
  candidateJsonPaths: [path.resolve(rootDir, 'firebase-applet-config.json')],
});
const apiKey = fbConfig.ok ? fbConfig.apiKey : '';
const DEFAULT_ADMIN_EMAIL = 'nguyenviethoang474@gmail.com';

// Parse command line arguments
const args = process.argv.slice(2);
let targetEmail = DEFAULT_ADMIN_EMAIL;
for (const arg of args) {
  if (arg.startsWith('--email=')) {
    targetEmail = arg.replace('--email=', '').trim();
  }
}

const adminRecordsPath = path.resolve(rootDir, '.smartexam-runtime/admin_system_records.json');

async function provisionAdmin() {
  console.log('=====================================================');
  console.log('   SMARTEXAM - INITIAL ADMIN PROVISIONING UTILITY   ');
  console.log('=====================================================');
  console.log(`Kiểm tra tài khoản mục tiêu: ${targetEmail}`);

  if (!fbConfig.ok || !apiKey) {
    console.error(
      `[LỖI] Cấu hình Firebase không hợp lệ hoặc thiếu API Key: ${fbConfig.error || 'Set FIREBASE_API_KEY / VITE_FIREBASE_API_KEY.'}`
    );
    process.exit(1);
  }

  // 1. Check if user exists in Firebase Authentication
  try {
    const lookupUri = `https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${apiKey}`;
    const lookupResp = await fetch(lookupUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: targetEmail,
        continueUri: 'http://localhost:3000'
      })
    });

    if (!lookupResp.ok) {
      const err = await lookupResp.json().catch(() => ({}));
      console.error('[LỖI] Không thể kết nối Firebase Auth Identity Toolkit:', err);
      process.exit(1);
    }

    const data = await lookupResp.json();
    const registered = data.registered !== false;

    // 2. Load admin system state
    let state: any = {
      bootstrapLocked: false,
      adminUids: [],
      teacherApprovals: {},
      userStatusOverrides: {}
    };
    if (fs.existsSync(adminRecordsPath)) {
      try {
        state = JSON.parse(fs.readFileSync(adminRecordsPath, 'utf-8'));
      } catch {
        // ignore
      }
    }

    // Clean up any stale/dummy IDs
    state.adminUids = (state.adminUids || []).filter((id: string) => id !== 'admin_master_verifier' && id !== 'admin_initial_master');

    const canonicalEmail = targetEmail.toLowerCase();
    const now = new Date().toISOString();

    // Configure designated admin record
    const designatedUid = `admin_uid_${canonicalEmail.replace(/[^a-zA-Z0-9]/g, '_')}`;

    if (!state.adminUids.includes(designatedUid)) {
      state.adminUids.push(designatedUid);
    }
    state.initialAdminEmail = canonicalEmail;
    state.initialAdminUid = designatedUid;
    state.bootstrapLocked = true;
    state.bootstrappedAt = now;
    state.teacherApprovals[designatedUid] = {
      status: 'approved',
      updatedAt: now,
      email: canonicalEmail,
      name: 'Thầy Nguyễn Việt Hoàng (Quản trị viên)'
    };
    state.userStatusOverrides[designatedUid] = 'active';

    // Ensure uploads directory exists
    const uploadsDir = path.dirname(adminRecordsPath);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    fs.writeFileSync(adminRecordsPath, JSON.stringify(state, null, 2), 'utf-8');

    console.log('\n[THÀNH CÔNG] Đã thiết lập quyền Quản trị viên ban đầu:');
    console.log(`- Email Admin: ${canonicalEmail}`);
    console.log(`- Trạng thái Bootstrap: ĐÃ KHÓA AN TOÀN (LOCKED)`);
    console.log(`- Thời gian kích hoạt: ${now}`);
    console.log(`- Quyền hạn: Quản trị viên Hệ thống (System Administrator)`);
    console.log('\nHƯỚNG DẪN ĐĂNG NHẬP:');
    console.log(`1. Mở trang SmartExam trên trình duyệt.`);
    console.log(`2. Nhấn "Đăng nhập" bằng Google hoặc Email với địa chỉ: ${canonicalEmail}`);
    console.log(`3. Hệ thống sẽ tự động chuyển bạn đến giao diện "Quản Trị Hệ Thống (Admin Dashboard)".`);
    console.log('=====================================================\n');
  } catch (error: any) {
    console.error('[LỖI THỰC THI]', error.message || error);
    process.exit(1);
  }
}

provisionAdmin();
