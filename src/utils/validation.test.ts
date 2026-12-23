import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidJoinCode,
  sanitizeText,
  validateAssignmentInput,
  validateClassroomInput,
  validateExamInput,
} from './validation';

test('isValidJoinCode enforces uppercase alphanumeric bounds', () => {
  assert.equal(isValidJoinCode('toan12'), true);
  assert.equal(isValidJoinCode('AB'), false);
  assert.equal(isValidJoinCode('A$BC12'), false);
});

test('validateClassroomInput catches empty fields', () => {
  assert.ok(validateClassroomInput({ name: '', grade: '12', subject: 'Toán', academicYear: '2026-2027' }));
  assert.equal(
    validateClassroomInput({ name: '12A1', grade: '12', subject: 'Toán', academicYear: '2026-2027' }),
    null,
  );
});

test('validateAssignmentInput enforces score range and classroom selection', () => {
  assert.ok(validateAssignmentInput({ title: 'Bài 1', classroomId: '', dueDate: '2026-12-30', maxScore: 10 }));
  assert.ok(validateAssignmentInput({ title: 'Bài 1', classroomId: 'c1', dueDate: '2026-12-30', maxScore: 150 }));
  assert.equal(
    validateAssignmentInput({ title: 'Bài 1', classroomId: 'c1', dueDate: '2026-12-30', maxScore: 10 }),
    null,
  );
});

test('validateExamInput requires at least one question and valid duration', () => {
  assert.ok(
    validateExamInput({ title: 'Đề 1', classroomId: 'c1', durationMinutes: 45, maxScore: 10, questionCount: 0 }),
  );
  assert.ok(
    validateExamInput({ title: 'Đề 1', classroomId: 'c1', durationMinutes: 0, maxScore: 10, questionCount: 5 }),
  );
  assert.equal(
    validateExamInput({ title: 'Đề 1', classroomId: 'c1', durationMinutes: 45, maxScore: 10, questionCount: 5 }),
    null,
  );
  assert.equal(
    validateExamInput({ title: 'Đề 1', classroomId: '', durationMinutes: 45, maxScore: 10, questionCount: 5 }),
    null,
  );
  assert.equal(
    validateExamInput({ title: 'Đề lớn', classroomId: '', durationMinutes: 120, maxScore: 10, questionCount: 150 }),
    null,
  );
  assert.equal(
    validateExamInput({ title: 'Đề rất lớn', classroomId: '', durationMinutes: 180, maxScore: 10, questionCount: 500 }),
    null,
  );
});

test('sanitizeText trims and caps length', () => {
  assert.equal(sanitizeText('  abcde  ', 3), 'abc');
});
