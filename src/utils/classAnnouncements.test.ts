import assert from 'node:assert/strict';
import {
  CLASS_ANNOUNCEMENT_LIMITS,
  getAnnouncementDueMeta,
  isAnnouncementVisibleToStudent,
  sortClassAnnouncements,
  validateAndSanitizeAnnouncementInput,
} from './classAnnouncements';
import { ClassAnnouncement } from '../types';

function makeAnnouncement(overrides: Partial<ClassAnnouncement> = {}): ClassAnnouncement {
  return {
    id: overrides.id ?? 'ann_1',
    classId: overrides.classId ?? 'cls_1',
    teacherId: overrides.teacherId ?? 'teacher_1',
    title: overrides.title ?? 'Nhắc hoàn thành bài tập',
    content: overrides.content ?? 'Các em nộp bài trước tối thứ Sáu.',
    priority: overrides.priority ?? 'reminder',
    isPinned: overrides.isPinned ?? false,
    audienceType: overrides.audienceType ?? 'all',
    createdAt: overrides.createdAt ?? '2026-05-01T08:00:00.000Z',
    createdAtMs: overrides.createdAtMs ?? 1777622400000,
    updatedAt: overrides.updatedAt ?? '2026-05-01T08:00:00.000Z',
    ...overrides,
  };
}

// 1. Validation rejects empty title or empty content
{
  const res1 = validateAndSanitizeAnnouncementInput({ title: '   ', content: 'Nội dung hợp lệ' });
  assert.equal(res1.ok, false);

  const res2 = validateAndSanitizeAnnouncementInput({ title: 'Tiêu đề hợp lệ', content: '   ' });
  assert.equal(res2.ok, false);
}

// 2. Validation enforces blueprint maxLength bounds
{
  const overTitle = 'a'.repeat(CLASS_ANNOUNCEMENT_LIMITS.titleMax + 1);
  const resTitle = validateAndSanitizeAnnouncementInput({ title: overTitle, content: 'OK' });
  assert.equal(resTitle.ok, false);

  const overContent = 'b'.repeat(CLASS_ANNOUNCEMENT_LIMITS.contentMax + 1);
  const resContent = validateAndSanitizeAnnouncementInput({ title: 'OK', content: overContent });
  assert.equal(resContent.ok, false);
}

// 3. Specific-student audience requires at least one student ID and deduplicates cleanly
{
  const emptyTargets = validateAndSanitizeAnnouncementInput({
    title: 'Nhắc bổ sung bài nộp',
    content: 'Em nộp bù trước ngày mai.',
    audienceType: 'specific',
    targetStudentIds: ['  '],
  });
  assert.equal(emptyTargets.ok, false);

  const validTargeted = validateAndSanitizeAnnouncementInput({
    title: 'Nhắc bổ sung bài nộp',
    content: 'Em nộp bù trước ngày mai.',
    audienceType: 'specific',
    targetStudentIds: ['uid_1', 'stu_1', 'uid_1', '  uid_2 '],
    targetStudentNames: ['Nguyễn Văn A', 'Trần Thị B', 'Nguyễn Văn A'],
  });
  assert.equal(validTargeted.ok, true);
  if (validTargeted.ok) {
    assert.equal(validTargeted.data.audienceType, 'specific');
    assert.deepEqual(validTargeted.data.targetStudentIds, ['uid_1', 'stu_1', 'uid_2']);
    assert.deepEqual(validTargeted.data.targetStudentNames, ['Nguyễn Văn A', 'Trần Thị B']);
  }

  // Class-wide audience omits targetStudentIds even if passed
  const classWide = validateAndSanitizeAnnouncementInput({
    title: 'Thông báo chung',
    content: 'Cả lớp chuẩn bị bài mới.',
    audienceType: 'all',
    targetStudentIds: ['uid_1'],
  });
  assert.equal(classWide.ok, true);
  if (classWide.ok) {
    assert.equal(classWide.data.audienceType, 'all');
    assert.equal(classWide.data.targetStudentIds, undefined);
    assert.equal(classWide.data.targetStudentNames, undefined);
  }
}

// 4. Visibility helper strictly scopes 'specific' announcements to targeted students only
{
  const broadcast = makeAnnouncement({ audienceType: 'all' });
  assert.equal(isAnnouncementVisibleToStudent(broadcast, ['uid_other']), true);

  const privateNote = makeAnnouncement({
    audienceType: 'specific',
    targetStudentIds: ['uid_target', 'stu_target'],
  });
  assert.equal(isAnnouncementVisibleToStudent(privateNote, ['uid_target']), true);
  assert.equal(isAnnouncementVisibleToStudent(privateNote, ['stu_target']), true);
  assert.equal(isAnnouncementVisibleToStudent(privateNote, ['uid_other']), false);
}

// 5. Validation sanitizes linked assignment/exam and normalizes dueAt ISO string
{
  const res = validateAndSanitizeAnnouncementInput({
    title: '  Nhắc làm Đề kiểm tra Chương 1  ',
    content: '  Nhớ làm đầy đủ 3 phần và nộp trước giờ khóa đề.  ',
    priority: 'important',
    isPinned: true,
    linkedItemType: 'examination',
    linkedItemId: 'exam_123',
    linkedItemTitle: 'Đề kiểm tra Vật lí nhiệt',
    dueAt: '2026-05-10T14:30:00.000Z',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.title, 'Nhắc làm Đề kiểm tra Chương 1');
    assert.equal(res.data.content, 'Nhớ làm đầy đủ 3 phần và nộp trước giờ khóa đề.');
    assert.equal(res.data.priority, 'important');
    assert.equal(res.data.isPinned, true);
    assert.equal(res.data.audienceType, 'all');
    assert.equal(res.data.linkedItemType, 'examination');
    assert.equal(res.data.linkedItemId, 'exam_123');
    assert.equal(res.data.linkedItemTitle, 'Đề kiểm tra Vật lí nhiệt');
    assert.equal(res.data.dueAt, '2026-05-10T14:30:00.000Z');
  }
}

// 6. Sorting keeps pinned reminders first, then newest createdAtMs descending
{
  const sorted = sortClassAnnouncements([
    makeAnnouncement({ id: 'ann_old_unpinned', isPinned: false, createdAtMs: 1000 }),
    makeAnnouncement({ id: 'ann_new_unpinned', isPinned: false, createdAtMs: 5000 }),
    makeAnnouncement({ id: 'ann_old_pinned', isPinned: true, createdAtMs: 2000 }),
    makeAnnouncement({ id: 'ann_new_pinned', isPinned: true, createdAtMs: 4000 }),
  ]);

  assert.deepEqual(
    sorted.map(a => a.id),
    ['ann_new_pinned', 'ann_old_pinned', 'ann_new_unpinned', 'ann_old_unpinned']
  );
}

// 7. Due metadata classifies overdue, urgent (<24h), and upcoming (>24h)
{
  const nowMs = new Date('2026-05-10T10:00:00.000Z').getTime();

  const overdue = getAnnouncementDueMeta('2026-05-10T09:00:00.000Z', nowMs);
  assert.equal(overdue?.state, 'overdue');
  assert.equal(overdue?.label, 'Đã quá hạn');

  const urgentMin = getAnnouncementDueMeta('2026-05-10T10:45:00.000Z', nowMs);
  assert.equal(urgentMin?.state, 'urgent');
  assert.equal(urgentMin?.label, 'Còn 45 phút');

  const urgentHours = getAnnouncementDueMeta('2026-05-10T15:00:00.000Z', nowMs);
  assert.equal(urgentHours?.state, 'urgent');
  assert.equal(urgentHours?.label, 'Còn 5 giờ');

  const upcoming = getAnnouncementDueMeta('2026-05-13T10:00:00.000Z', nowMs);
  assert.equal(upcoming?.state, 'upcoming');
  assert.equal(upcoming?.label, 'Còn 3 ngày');

  assert.equal(getAnnouncementDueMeta(undefined, nowMs), null);
}

console.log('All classAnnouncements unit tests passed!');
