import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertDocxHtmlToExamText,
  groupPdfTextItemsIntoLines,
  groupPdfTextItemsIntoStyledExamText,
  isPdfItemUnderlined,
  MAX_EXAM_FILE_BYTES,
  validateExamUploadFile,
} from './examFileImport';
import { parseExamText } from './examParser';

test('validateExamUploadFile accepts docx, pdf, txt and rejects legacy doc or oversized files', () => {
  assert.deepEqual(validateExamUploadFile({ name: 'de_toan.DOCX', size: 1024 }), {
    valid: true,
    fileType: 'docx',
  });
  assert.deepEqual(validateExamUploadFile({ name: 'de_ly.pdf', size: 2048 }), {
    valid: true,
    fileType: 'pdf',
  });
  assert.deepEqual(validateExamUploadFile({ name: 'de_hoa.txt', size: 512 }), {
    valid: true,
    fileType: 'txt',
  });

  const oldDoc = validateExamUploadFile({ name: 'de_cu.doc', size: 1024 });
  assert.equal(oldDoc.valid, false);
  assert.match(oldDoc.error ?? '', /\.docx/i);

  const tooBig = validateExamUploadFile({ name: 'huge.pdf', size: MAX_EXAM_FILE_BYTES + 1 });
  assert.equal(tooBig.valid, false);

  const empty = validateExamUploadFile({ name: 'empty.docx', size: 0 });
  assert.equal(empty.valid, false);

  const badExt = validateExamUploadFile({ name: 'photo.png', size: 1024 });
  assert.equal(badExt.valid, false);
});

test('convertDocxHtmlToExamText preserves lines and detects bold/underlined answer letters', () => {
  const html = `
    <p>Câu 1: Thủ đô của Việt Nam là gì?</p>
    <p>A. Đà Nẵng</p>
    <p><strong>B.</strong> Hà Nội</p>
    <p>C. Huế</p>
    <p>D. Cần Thơ</p>
    <p>Câu 2: 2 + 3 &lt; 10 có đúng không?</p>
    <p><u>A.</u> Đúng</p>
    <p>B. Sai</p>
  `;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 2);
  assert.match(text, /\*B\. Hà Nội/);
  assert.match(text, /\*A\. Đúng/);
  assert.match(text, /2 \+ 3 < 10/);

  const parsed = parseExamText(text);
  assert.equal(parsed.questions.length, 2);
  assert.equal(parsed.questions[0].correctIndex, 1);
  assert.equal(parsed.questions[1].correctIndex, 0);
});

test('convertDocxHtmlToExamText prefers underline over uniform bold labels and never falsely picks D', () => {
  const html = `
    <p>Câu 1: Chọn đáp án được gạch chân dù cả 4 nhãn đều in đậm</p>
    <p><strong>A.</strong> Sai 1</p>
    <p><u><strong>B.</strong></u> Đúng 1</p>
    <p><strong>C.</strong> Sai 2</p>
    <p><strong>D.</strong> Sai 3</p>
    <p>Câu 2: Nested strong inside u</p>
    <p><strong>A.</strong> 10</p>
    <p><strong><u>B.</u></strong> 20</p>
    <p><strong>C.</strong> 30</p>
    <p><strong>D.</strong> 40</p>
  `;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 2);
  const parsed = parseExamText(text);
  assert.equal(parsed.questions.length, 2);
  assert.equal(parsed.questions[0].correctIndex, 1);
  assert.equal(parsed.questions[1].correctIndex, 1);
});

test('convertDocxHtmlToExamText prefers bold body text over uniform bold labels', () => {
  const html = `
    <p>Câu 1: Thành phố nào là thành phố trực thuộc trung ương?</p>
    <p><strong>A.</strong> Hạ Long</p>
    <p><strong>B.</strong> Nha Trang</p>
    <p><strong>C. Đà Nẵng</strong></p>
    <p><strong>D.</strong> Đà Lạt</p>
  `;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 1);
  const parsed = parseExamText(text);
  assert.equal(parsed.questions.length, 1);
  assert.equal(parsed.questions[0].correctIndex, 2);
});

test('convertDocxHtmlToExamText ignores uniform bold labels with no underline or bold body', () => {
  const html = `
    <p>Câu 1: Tất cả nhãn đều in đậm giống nhau</p>
    <p><strong>A.</strong> 1</p>
    <p><strong>B.</strong> 2</p>
    <p><strong>C.</strong> 3</p>
    <p><strong>D.</strong> 4</p>
  `;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 0);
  assert.doesNotMatch(text, /\*[A-D]\./);
});

test('convertDocxHtmlToExamText handles letter-only underline, body-only underline, and inline span styles', () => {
  const html = `
    <p>Câu 1: Letter only</p>
    <p>A. Một</p>
    <p><u>B</u>. Hai</p>
    <p>C. Ba</p>
    <p>D. Bốn</p>
    <p>Câu 2: Body only</p>
    <p>A. TP.HCM</p>
    <p>B. <u>Hà Nội</u></p>
    <p>C. Huế</p>
    <p>D. Cần Thơ</p>
    <p>Câu 3: Inline CSS span style closes properly</p>
    <p><span style="font-weight:bold">A.</span> Đỏ</p>
    <p><span style="font-weight:bold; text-decoration:underline">B. Xanh</span></p>
    <p><span style="font-weight:bold">C.</span> Vàng</p>
    <p><span style="font-weight:bold">D.</span> Tím</p>
  `;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 3);
  const parsed = parseExamText(text);
  assert.equal(parsed.questions.length, 3);
  assert.equal(parsed.questions[0].correctIndex, 1);
  assert.equal(parsed.questions[1].correctIndex, 1);
  assert.equal(parsed.questions[2].correctIndex, 1);
});

test('convertDocxHtmlToExamText detects styled option on inline single-line layout', () => {
  const html = `<p>Câu 1: 1 + 1 = ?</p><p>A. 1   <u>B. 2</u>   C. 3   D. 4</p>`;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 1);
  assert.match(text, /A\. 1\s+\*B\. 2\s+C\. 3\s+D\. 4/);
  const parsed = parseExamText(text);
  assert.equal(parsed.questions.length, 1);
  assert.equal(parsed.questions[0].correctIndex, 1);
});

test('convertDocxHtmlToExamText splits consecutive option blocks without explicit Câu header', () => {
  const html = `
    <p>Thủ đô Việt Nam?</p>
    <p>A. Huế</p>
    <p><u>B.</u> Hà Nội</p>
    <p>C. Vinh</p>
    <p>D. Mỹ Tho</p>
    <p>2 x 3 = ?</p>
    <p>A. 5</p>
    <p>B. 7</p>
    <p><strong>C. 6</strong></p>
    <p>D. 8</p>
  `;
  const { text, detectedStyledAnswers } = convertDocxHtmlToExamText(html);
  assert.equal(detectedStyledAnswers, 2);
  assert.match(text, /\*B\. Hà Nội/);
  assert.match(text, /\*C\. 6/);
});

test('isPdfItemUnderlined detects underline strokes directly below text baseline', () => {
  const segs = [{ x1: 48, x2: 72, y: 678 }];
  assert.equal(isPdfItemUnderlined({ x: 50, y: 680, width: 12 }, segs), true);
  assert.equal(isPdfItemUnderlined({ x: 50, y: 695, width: 12 }, segs), false);
  assert.equal(isPdfItemUnderlined({ x: 150, y: 680, width: 12 }, segs), false);
});

test('groupPdfTextItemsIntoLines orders rows top-to-bottom and items left-to-right', () => {
  const text = groupPdfTextItemsIntoLines([
    { str: 'C. 3', x: 200, y: 680 },
    { str: 'Câu 1: 1 + 1 = ?', x: 50, y: 700 },
    { str: 'A. 1', x: 50, y: 680 },
    { str: '*B. 2', x: 120, y: 680 },
  ]);
  const lines = text.split('\n');
  assert.equal(lines[0], 'Câu 1: 1 + 1 = ?');
  assert.match(lines[1], /^A\. 1\s+\*B\. 2\s+C\. 3$/);
});

test('groupPdfTextItemsIntoStyledExamText handles split runs, uniform bold labels, and underline', () => {
  const res = groupPdfTextItemsIntoStyledExamText([
    { str: 'Câu 1: Kết quả của 3 + 3 là?', x: 50, y: 720, width: 150, bold: true },
    { str: 'A.', x: 50, y: 700, width: 12, bold: true },
    { str: '5', x: 66, y: 700, width: 8, bold: false },
    { str: 'B.', x: 50, y: 680, width: 12, bold: true, underline: true },
    { str: '6', x: 66, y: 680, width: 8, bold: false, underline: true },
    { str: 'C.', x: 50, y: 660, width: 12, bold: true },
    { str: '7', x: 66, y: 660, width: 8, bold: false },
    { str: 'D.', x: 50, y: 640, width: 12, bold: true },
    { str: '8', x: 66, y: 640, width: 8, bold: false },
    { str: 'Câu 2: Số chẵn nhỏ hơn 5?', x: 50, y: 610, width: 140, bold: true },
    { str: 'A.', x: 50, y: 590, width: 12, bold: true },
    { str: '1', x: 66, y: 590, width: 8, bold: false },
    { str: 'B.', x: 50, y: 570, width: 12, bold: true },
    { str: '3', x: 66, y: 570, width: 8, bold: false },
    { str: 'C.', x: 50, y: 550, width: 12, bold: true },
    { str: '4', x: 66, y: 550, width: 8, bold: true },
    { str: 'D.', x: 50, y: 530, width: 12, bold: true },
    { str: '5', x: 66, y: 530, width: 8, bold: false },
  ]);
  assert.equal(res.detectedStyledAnswers, 2);
  const parsed = parseExamText(res.text);
  assert.equal(parsed.questions.length, 2);
  assert.equal(parsed.questions[0].correctIndex, 1);
  assert.equal(parsed.questions[1].correctIndex, 2);
});
