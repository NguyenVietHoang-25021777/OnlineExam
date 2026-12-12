import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  canSafelyDeleteLegacySampleClass,
  isSampleClassRecord,
  isSampleDemoRecord,
  isSampleSkillRecord,
  isSampleStudentRecord,
  isSampleSubjectRecord,
  isSampleTopicRecord,
} from './sampleDataFilter';

test('detects legacy seeded sample classes while preserving real teacher-created classes', () => {
  assert.equal(isSampleClassRecord({ id: 'cls_10A1_teacherUid123', name: 'Lớp 10A1' }), true);
  assert.equal(isSampleClassRecord({ id: 'cls_10A2_teacherUid123', name: 'Lớp 10A2' }), true);
  assert.equal(isSampleClassRecord({ id: 'cls_11B1_teacherUid123', name: 'Lớp 11B1' }), true);
  assert.equal(isSampleClassRecord({ id: 'cls_10A1_demo', name: 'Lớp 10A1' }), true);
  assert.equal(
    isSampleClassRecord({ id: 'cls_custom', teacherId: 'teacher_demo_nguyenviethoang' }),
    true
  );

  // Real teacher-created class (even if teacher manually named it "Lớp 10A1")
  assert.equal(
    isSampleClassRecord({
      id: 'cls_1734000000000_ab12c',
      teacherId: 'realTeacherUid',
      name: 'Lớp 10A1',
      code: 'CLS-10A1',
    }),
    false
  );
});

test('canSafelyDeleteLegacySampleClass refuses to delete sample class if a real student joined it', () => {
  assert.equal(
    canSafelyDeleteLegacySampleClass({
      id: 'cls_10A1_teacher1',
      studentIds: ['stu_sample_teacher1_001', 'stu_sample_teacher1_002'],
    }),
    true
  );
  assert.equal(
    canSafelyDeleteLegacySampleClass({
      id: 'cls_10A1_teacher1',
      studentIds: ['stu_sample_teacher1_001', 'realFirebaseStudentUid999'],
    }),
    false
  );
  assert.equal(
    canSafelyDeleteLegacySampleClass({
      id: 'cls_1734000000000_ab12c',
      studentIds: [],
    }),
    false
  );
});

test('detects legacy seeded sample subjects, topics, skills, and students without touching real data', () => {
  const teacherUid = 'abcXYZ123';

  // Legacy sample subjects
  assert.equal(
    isSampleSubjectRecord({ id: `sub_math_${teacherUid}`, teacherId: teacherUid, code: 'TOAN10' }),
    true
  );
  assert.equal(
    isSampleSubjectRecord({ id: `sub_cs_${teacherUid}`, teacherId: teacherUid, code: 'TIN10' }),
    true
  );
  assert.equal(
    isSampleSubjectRecord({ id: `sub_eng_${teacherUid}`, teacherId: teacherUid, code: 'ENG10' }),
    true
  );
  assert.equal(isSampleSubjectRecord({ id: 'sub_math_demo', code: 'TOAN10' }), true);

  // Real teacher-created subjects & Physics Lab KNTT subjects
  assert.equal(
    isSampleSubjectRecord({
      id: 'sub_1734000000000_k9p2q',
      teacherId: teacherUid,
      name: 'Toán học 10',
      code: 'TOAN10',
    }),
    false
  );
  assert.equal(
    isSampleSubjectRecord({
      id: 'sub_phys_kntt_g10',
      teacherId: teacherUid,
      name: 'Vật lý 10',
      code: 'VL10',
    }),
    false
  );

  // Legacy sample topics & skills
  assert.equal(isSampleTopicRecord({ id: `top_math_1_${teacherUid}` }), true);
  assert.equal(isSampleTopicRecord({ id: `top_cs_2_${teacherUid}` }), true);
  assert.equal(isSampleTopicRecord({ id: 'top_1734000000000_a1b2c', subjectId: 'sub_1734' }), false);
  assert.equal(isSampleTopicRecord({ id: 'top_phys_kntt_g10_c1', subjectId: 'sub_phys_kntt_g10' }), false);

  assert.equal(isSampleSkillRecord({ id: `skl_1_${teacherUid}` }), true);
  assert.equal(isSampleSkillRecord({ id: `skl_5_${teacherUid}` }), true);
  assert.equal(isSampleSkillRecord({ id: 'skl_1734000000000_z9y8x', subjectId: 'sub_1734' }), false);
  assert.equal(isSampleSkillRecord({ id: 'skl_phys_kntt_g10_b1', subjectId: 'sub_phys_kntt_g10' }), false);

  // Legacy sample students & demo records
  assert.equal(isSampleStudentRecord({ id: `stu_sample_${teacherUid}_001` }), true);
  assert.equal(isSampleStudentRecord({ id: 'realUid123', isSample: true }), true);
  assert.equal(isSampleStudentRecord({ id: 'stu_1734000000000_abc12', fullName: 'Nguyễn A' }), false);

  assert.equal(isSampleDemoRecord({ id: 'stat_demo_01' }), true);
  assert.equal(isSampleDemoRecord({ id: 'wk_demo_01' }), true);
  assert.equal(isSampleDemoRecord({ id: 'prac_sample_1700000000000' }), true);
  assert.equal(isSampleDemoRecord({ id: 'exm_math_15min_demo' }), true);
  assert.equal(isSampleDemoRecord({ id: 'exm_1734000000000_real' }), false);
});

test('codebase contains no sample seeders and App.tsx guards loadData against auth race conditions', () => {
  const root = process.cwd();
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const dbSrc = fs.readFileSync(path.join(root, 'src/services/dbService.ts'), 'utf8');
  const sidebarSrc = fs.readFileSync(path.join(root, 'src/components/layout/Sidebar.tsx'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');

  // Auth loading + sequence guard in App.tsx loadData
  assert.match(appSrc, /const loadDataSeqRef = useRef<number>\(0\);/);
  assert.match(appSrc, /if \(loading\)\s*\{\s*return;\s*\}/);
  assert.match(appSrc, /if \(!currentUser \|\| !profile\)/);
  assert.match(appSrc, /if \(reqSeq !== loadDataSeqRef\.current\)/);

  // No sample data seeders or demo dataset generators remain
  for (const forbidden of [
    'seedSampleData',
    'seedSampleQuestions',
    'seedSampleExamsAndAssignments',
    'seedPhase4AnalyticsData',
    'getDemoSampleData',
  ]) {
    assert.equal(dbSrc.includes(forbidden), false, `dbService.ts must not contain ${forbidden}`);
    assert.equal(appSrc.includes(forbidden), false, `App.tsx must not contain ${forbidden}`);
  }

  assert.equal(sidebarSrc.includes('Khởi tạo dữ liệu mẫu'), false);
  assert.equal(serverSrc.includes('/api/students/seed-sample'), false);
});
