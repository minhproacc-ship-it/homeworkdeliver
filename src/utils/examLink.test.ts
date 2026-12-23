import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomFieldId,
  buildExamShareUrl,
  extractExamIdFromSearch,
  normalizeStudentInfoFields,
  validateStudentInfoEntry,
} from './examLink';

test('buildExamShareUrl and extractExamIdFromSearch round-trip valid IDs', () => {
  const url = buildExamShareUrl('exm-1700001', 'https://giaobai.example');
  assert.equal(url, 'https://giaobai.example/?exam=exm-1700001');
  assert.equal(extractExamIdFromSearch('?exam=exm-1700001'), 'exm-1700001');
  assert.equal(extractExamIdFromSearch('?exam=bad$id!'), null);
  assert.equal(extractExamIdFromSearch('?other=123'), null);
});

test('normalizeStudentInfoFields falls back to fullName and deduplicates', () => {
  const fallback = normalizeStudentInfoFields([]);
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].id, 'fullName');
  assert.equal(fallback[0].required, true);

  const deduped = normalizeStudentInfoFields([
    { id: 'className', label: 'Lớp', required: true },
    { id: 'className', label: 'Lớp trùng', required: false },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].label, 'Lớp');
});

test('buildCustomFieldId strips Vietnamese diacritics and avoids collisions', () => {
  assert.equal(buildCustomFieldId('Số điện thoại', []), 'so_dien_thoai');
  assert.equal(buildCustomFieldId('Lớp', ['lop']), 'lop_2');
});

test('validateStudentInfoEntry enforces required fields and extracts name/code', () => {
  const fields = [
    { id: 'fullName', label: 'Họ và tên', required: true },
    { id: 'className', label: 'Lớp', required: true },
    { id: 'studentCode', label: 'Mã học sinh', required: false },
  ];

  const failed = validateStudentInfoEntry(fields, { fullName: '  ', className: '12A1' });
  assert.equal(failed.valid, false);
  assert.ok(failed.errors.fullName);

  const passed = validateStudentInfoEntry(fields, {
    fullName: '  Trần An  ',
    className: '12A1',
    studentCode: 'HS09',
  });
  assert.equal(passed.valid, true);
  assert.equal(passed.displayName, 'Trần An');
  assert.equal(passed.studentCode, 'HS09');
  assert.equal(passed.cleanedValues.className, '12A1');
});
