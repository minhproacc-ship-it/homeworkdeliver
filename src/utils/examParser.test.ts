import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCode, parseExamText, parseStudentRoster } from './examParser';

test('parseExamText extracts Vietnamese questions with asterisk correct markers', () => {
  const sample = `
Câu 1: Thủ đô của Việt Nam là thành phố nào?
A. TP. Hồ Chí Minh
*B. Hà Nội
C. Đà Nẵng
D. Hải Phòng
Lời giải: Hà Nội là thủ đô của nước CHXHCN Việt Nam.

Câu 2: Giá trị của đạo hàm y = x^2 tại x = 3 là:
A. 3
B. 9
*C. 6
D. 12
`;

  const result = parseExamText(sample);
  assert.equal(result.questions.length, 2);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.questions[0].correctIndex, 1);
  assert.equal(result.questions[0].options[1], 'Hà Nội');
  assert.equal(result.questions[0].explanation, 'Hà Nội là thủ đô của nước CHXHCN Việt Nam.');
  assert.equal(result.questions[1].correctIndex, 2);
  assert.equal('explanation' in result.questions[1], false);
});

test('parseExamText applies trailing answer key line', () => {
  const sample = `
Câu 1: 2 + 2 = ?
A. 3
B. 4
C. 5
D. 6

Câu 2: 3 * 5 = ?
A. 10
B. 12
C. 15
D. 20

Đáp án: 1B 2C
`;
  const result = parseExamText(sample);
  assert.equal(result.questions.length, 2);
  assert.equal(result.questions[0].correctIndex, 1);
  assert.equal(result.questions[1].correctIndex, 2);
});

test('parseExamText handles inline multi-column options', () => {
  const sample = `
Câu 1: Đơn vị của lực là gì?
A. Jun  *B. Newton  C. Oat  D. Pascal
`;
  const result = parseExamText(sample);
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].options.length, 4);
  assert.equal(result.questions[0].correctIndex, 1);
  assert.equal(result.questions[0].options[1], 'Newton');
});

test('parseStudentRoster splits pipe and comma rows cleanly', () => {
  const raw = `
Nguyễn Minh Anh | HS1201 | minhanh@lop12a1.vn
Trần Quốc Bảo, HS1202, 0901234567
Lê Thùy Linh
`;
  const rows = parseStudentRoster(raw, 10);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].fullName, 'Nguyễn Minh Anh');
  assert.equal(rows[0].studentCode, 'HS1201');
  assert.equal(rows[1].contact, '0901234567');
  assert.equal(rows[2].studentCode, 'HS013');
});

test('generateCode returns valid uppercase alphanumeric code', () => {
  const code = generateCode(6, 'TN');
  assert.equal(code.length, 6);
  assert.match(code, /^TN[A-Z0-9]{4}$/);
});

test('parseExamText recognizes true/false, short answer, and essay questions', () => {
  const sample = `
Câu 1 [Đ/S]: 2 + 2 = 4 là mệnh đề đúng.
Đáp án: Đúng

Câu 2: Trái đất hình vuông.
A. Đúng
*B. Sai

Câu 3 [TLN]: Kết quả của 7 * 6 là bao nhiêu?
Đáp án: 42 | bốn mươi hai

Câu 4 [TL]: Nêu cảm nghĩ của em về mùa thu Hà Nội.
Đáp án mẫu: Học sinh nêu được nét đặc trưng thời tiết, cảnh vật.
`;
  const result = parseExamText(sample);
  assert.equal(result.questions.length, 4);
  assert.equal(result.warnings.length, 0);

  assert.equal(result.questions[0].type, 'true_false');
  assert.deepEqual(result.questions[0].options, ['Đúng', 'Sai']);
  assert.equal(result.questions[0].correctIndex, 0);

  assert.equal(result.questions[1].type, 'true_false');
  assert.equal(result.questions[1].correctIndex, 1);

  assert.equal(result.questions[2].type, 'short_answer');
  assert.deepEqual(result.questions[2].acceptedAnswers, ['42', 'bốn mươi hai']);

  assert.equal(result.questions[3].type, 'essay');
  assert.equal(
    result.questions[3].sampleAnswer,
    'Học sinh nêu được nét đặc trưng thời tiết, cảnh vật.',
  );
});
