import type { ExamQuestion } from '../types';

export interface ParseResult {
  questions: ExamQuestion[];
  warnings: string[];
}

export interface ParsedStudentRow {
  fullName: string;
  studentCode: string;
  contact?: string;
}

const QUESTION_HEADER_RE = /^(?:C[âa]u|B[àa]i|Question)\s*(\d+)\s*((?:\[[^\]]{1,20}\]|\([^)]{1,20}\))\s*)?[:.)\-]\s*(.*)$/i;
const OPTION_LINE_RE = /^(\*)?\s*([A-F])\s*[.):]\s*(.+)$/i;
const EXPLANATION_RE = /^(?:Lời giải|Giải thích|HD|Hướng dẫn|Gợi ý|Đáp án mẫu)\s*[:.]\s*(.+)$/i;
const ANSWER_KEY_LINE_RE = /^(?:Đáp án|Key|Answer)\s*[:.]\s*(.+)$/i;
const TRUE_FALSE_TAG_RE = /(?:\[(?:Đ\/S|Đúng\/Sai|TF|True\/False)\]|\((?:Đúng\/Sai|Đ\/S|True\/False)\))/i;
const SHORT_ANSWER_TAG_RE = /(?:\[(?:TLN|Ngắn|Trả lời ngắn|SA)\]|\((?:Trả lời ngắn|TLN|Ngắn)\))/i;
const ESSAY_TAG_RE = /(?:\[(?:TL|Tự luận|Essay)\]|\((?:Tự luận|TL|Essay)\))/i;
const TRUE_TOKEN_RE = /^(?:đúng|dung|đ|true|t)$/i;
const FALSE_TOKEN_RE = /^(?:sai|s|false|f)$/i;

/**
 * Generates an uppercase alphanumeric join/exam code (e.g., "TOAN12A", "GB8429").
 */
export function generateCode(length = 6, prefix = ''): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 3);
  const remaining = Math.max(0, length - cleanPrefix.length);
  let out = cleanPrefix;
  for (let i = 0; i < remaining; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Parses Vietnamese Azota-style raw exam text into structured ExamQuestion items.
 * Supports:
 * - Multiple choice: "Câu 1: ... A. ... *B. ..." or trailing "Đáp án: 1B 2C"
 * - True/False: "[Đ/S] ..." with "Đáp án: Đúng" / "Sai" (or A. Đúng / *B. Sai)
 * - Short answer: "[TLN] ..." or question with non-letter "Đáp án: 4 | bốn"
 * - Essay: "[TL] ..." or standalone question without options or answer key
 */
export function parseExamText(rawText: string): ParseResult {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { questions: [], warnings: ['Chưa có nội dung đề thi để tách câu hỏi.'] };
  }

  const lines = normalized.split('\n');
  const questions: ExamQuestion[] = [];
  const warnings: string[] = [];

  let currentStem = '';
  let currentOptions: string[] = [];
  let currentCorrectIndex = -1;
  let currentExplanation = '';
  let currentNumber = 0;
  let currentExplicitType: ExamQuestion['type'] | undefined;
  let currentTextAnswer = '';
  let currentSampleAnswer = '';
  const globalAnswerMap: Record<number, number> = {};

  const letterToIndex = (letter: string): number =>
    letter.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0);

  const detectHeaderType = (stemRaw: string): { stem: string; type?: ExamQuestion['type'] } => {
    if (TRUE_FALSE_TAG_RE.test(stemRaw)) {
      return { stem: stemRaw.replace(TRUE_FALSE_TAG_RE, '').trim(), type: 'true_false' };
    }
    if (SHORT_ANSWER_TAG_RE.test(stemRaw)) {
      return { stem: stemRaw.replace(SHORT_ANSWER_TAG_RE, '').trim(), type: 'short_answer' };
    }
    if (ESSAY_TAG_RE.test(stemRaw)) {
      return { stem: stemRaw.replace(ESSAY_TAG_RE, '').trim(), type: 'essay' };
    }
    return { stem: stemRaw.trim() };
  };

  const splitAcceptedAnswers = (raw: string): string[] =>
    raw
      .split(/\s*[|;]\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

  const isTrueFalseOptions = (opts: string[]): boolean => {
    if (opts.length !== 2) return false;
    const a = opts[0].trim();
    const b = opts[1].trim();
    return (TRUE_TOKEN_RE.test(a) && FALSE_TOKEN_RE.test(b)) || (FALSE_TOKEN_RE.test(a) && TRUE_TOKEN_RE.test(b));
  };

  const flushCurrent = () => {
    if (!currentStem && currentOptions.length === 0) return;

    const qNum = currentNumber || questions.length + 1;
    const qId = `q_${qNum}_${questions.length + 1}`;
    const cleanStem = currentStem.trim();
    const cleanExp = currentExplanation.trim();
    const cleanSample = currentSampleAnswer.trim();

    // Case 1: Explicit Essay
    if (currentExplicitType === 'essay') {
      const parsedQ: ExamQuestion = {
        id: qId,
        type: 'essay',
        stem: cleanStem,
        options: [],
        correctIndex: -1,
      };
      if (cleanSample) parsedQ.sampleAnswer = cleanSample;
      if (cleanExp) parsedQ.explanation = cleanExp;
      questions.push(parsedQ);
    }
    // Case 2: Explicit Short Answer OR no options with a text answer line
    else if (currentExplicitType === 'short_answer' || (currentOptions.length === 0 && currentTextAnswer && currentExplicitType !== 'true_false')) {
      const accepted = currentTextAnswer ? splitAcceptedAnswers(currentTextAnswer) : [];
      const parsedQ: ExamQuestion = {
        id: qId,
        type: 'short_answer',
        stem: cleanStem,
        options: [],
        correctIndex: -1,
      };
      if (accepted.length > 0) {
        parsedQ.acceptedAnswers = accepted;
      } else {
        warnings.push(`Câu ${qNum} (trả lời ngắn) chưa có đáp án — sẽ chấm thủ công.`);
      }
      if (cleanExp) parsedQ.explanation = cleanExp;
      questions.push(parsedQ);
    }
    // Case 3: True/False (explicit tag or exact Đúng/Sai option pair)
    else if (currentExplicitType === 'true_false' || isTrueFalseOptions(currentOptions)) {
      let resolvedCorrect = currentCorrectIndex;
      if (currentTextAnswer) {
        if (TRUE_TOKEN_RE.test(currentTextAnswer.trim())) resolvedCorrect = 0;
        else if (FALSE_TOKEN_RE.test(currentTextAnswer.trim())) resolvedCorrect = 1;
      }
      if (resolvedCorrect < 0 && currentOptions.length === 2 && isTrueFalseOptions(currentOptions)) {
        if (globalAnswerMap[qNum] !== undefined && globalAnswerMap[qNum] <= 1) {
          resolvedCorrect = globalAnswerMap[qNum];
        }
      }
      if (currentOptions.length === 2 && FALSE_TOKEN_RE.test(currentOptions[0].trim()) && resolvedCorrect >= 0) {
        resolvedCorrect = resolvedCorrect === 0 ? 1 : 0;
      }
      if (resolvedCorrect !== 0 && resolvedCorrect !== 1) {
        warnings.push(`Câu ${qNum} (Đúng/Sai) chưa đánh dấu đáp án đúng (mặc định chọn Đúng).`);
        resolvedCorrect = 0;
      }
      const parsedQ: ExamQuestion = {
        id: qId,
        type: 'true_false',
        stem: cleanStem,
        options: ['Đúng', 'Sai'],
        correctIndex: resolvedCorrect,
      };
      if (cleanExp) parsedQ.explanation = cleanExp;
      questions.push(parsedQ);
    }
    // Case 4: Standard MCQ (>= 2 options)
    else if (currentOptions.length >= 2) {
      let resolvedCorrect = currentCorrectIndex;
      if (resolvedCorrect < 0 && globalAnswerMap[qNum] !== undefined) {
        resolvedCorrect = globalAnswerMap[qNum];
      }
      if (resolvedCorrect < 0 || resolvedCorrect >= currentOptions.length) {
        warnings.push(`Câu ${qNum} chưa đánh dấu đáp án đúng (mặc định chọn A).`);
        resolvedCorrect = 0;
      }
      const parsedQ: ExamQuestion = {
        id: qId,
        type: 'mcq',
        stem: cleanStem,
        options: currentOptions.map((o) => o.trim()),
        correctIndex: resolvedCorrect,
      };
      if (cleanExp) parsedQ.explanation = cleanExp;
      questions.push(parsedQ);
    }
    // Case 5: Question without options and without answer -> treat as Essay if stem exists
    else if (cleanStem && currentOptions.length === 0) {
      const parsedQ: ExamQuestion = {
        id: qId,
        type: 'essay',
        stem: cleanStem,
        options: [],
        correctIndex: -1,
      };
      if (cleanSample) parsedQ.sampleAnswer = cleanSample;
      if (cleanExp) parsedQ.explanation = cleanExp;
      questions.push(parsedQ);
    } else {
      warnings.push(`Câu ${qNum} chưa đủ tối thiểu 2 phương án trả lời.`);
    }

    currentStem = '';
    currentOptions = [];
    currentCorrectIndex = -1;
    currentExplanation = '';
    currentNumber = 0;
    currentExplicitType = undefined;
    currentTextAnswer = '';
    currentSampleAnswer = '';
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check answer key line first
    const keyMatch = line.match(ANSWER_KEY_LINE_RE);
    if (keyMatch) {
      const keyBody = keyMatch[1].trim();
      const singleLetter = keyBody.match(/^([A-F])$/i);
      if (singleLetter && currentStem && currentExplicitType !== 'short_answer' && currentExplicitType !== 'essay') {
        currentCorrectIndex = letterToIndex(singleLetter[1]);
        continue;
      }
      const pairs = [...keyBody.matchAll(/(\d+)\s*[:.)\-]?\s*([A-F])\b/gi)];
      if (pairs.length > 0 && !currentTextAnswer && currentExplicitType !== 'short_answer') {
        for (const p of pairs) {
          globalAnswerMap[Number(p[1])] = letterToIndex(p[2]);
        }
        continue;
      }
      if (currentStem) {
        if (currentExplicitType === 'essay') {
          currentSampleAnswer = keyBody;
        } else if (TRUE_TOKEN_RE.test(keyBody) || FALSE_TOKEN_RE.test(keyBody)) {
          currentTextAnswer = keyBody;
          if (!currentExplicitType) currentExplicitType = 'true_false';
        } else {
          currentTextAnswer = keyBody;
        }
        continue;
      }
    }

    // Check explanation / sample answer line
    const expMatch = line.match(EXPLANATION_RE);
    if (expMatch && currentStem) {
      if (currentExplicitType === 'essay' && /^đáp án mẫu/i.test(line)) {
        currentSampleAnswer = expMatch[1].trim();
      } else {
        currentExplanation = expMatch[1].trim();
      }
      continue;
    }

    // Check new question header
    const headerMatch = line.match(QUESTION_HEADER_RE);
    if (headerMatch) {
      flushCurrent();
      currentNumber = Number(headerMatch[1]);
      const rawTag = headerMatch[2]?.trim() ?? '';
      const rawStem = headerMatch[3]?.trim() ?? '';
      const tagDetect = rawTag ? detectHeaderType(rawTag) : { stem: '', type: undefined };
      const stemDetect = detectHeaderType(rawStem);
      currentExplicitType = tagDetect.type ?? stemDetect.type;
      currentStem = tagDetect.type ? stemDetect.stem : (rawTag ? `${rawTag} ${stemDetect.stem}`.trim() : stemDetect.stem);
      continue;
    }

    // Check inline multiple options on one line (e.g. "A. 1   B. 2   C. 3   D. 4")
    const optionMatches = [...line.matchAll(/(?:^|\s{2,})(\*)?([A-F])\s*[.):]\s*([^\n]+?)(?=(?:\s{2,}\*?[A-F]\s*[.):])|$)/gi)];
    if (optionMatches.length >= 2 && currentStem && currentExplicitType !== 'short_answer' && currentExplicitType !== 'essay') {
      for (const m of optionMatches) {
        const isCorrect = Boolean(m[1]);
        const idx = currentOptions.length;
        currentOptions.push(m[3].trim());
        if (isCorrect) currentCorrectIndex = idx;
      }
      continue;
    }

    // Check single option line
    const optMatch = line.match(OPTION_LINE_RE);
    if (optMatch && (currentStem || currentOptions.length > 0) && currentExplicitType !== 'short_answer' && currentExplicitType !== 'essay') {
      const isCorrect = Boolean(optMatch[1]);
      const optText = optMatch[3].trim();
      const idx = currentOptions.length;
      currentOptions.push(optText);
      if (isCorrect) {
        currentCorrectIndex = idx;
      }
      continue;
    }

    // Continuation line
    if (currentExplanation) {
      currentExplanation += ` ${line}`;
    } else if (currentOptions.length > 0) {
      currentOptions[currentOptions.length - 1] += ` ${line}`;
    } else if (currentStem) {
      currentStem += ` ${line}`;
    } else {
      currentNumber = 1;
      const detected = detectHeaderType(line);
      currentStem = detected.stem;
      currentExplicitType = detected.type;
    }
  }

  flushCurrent();

  // Apply global answer key retroactively if any matched after questions
  const resolved = questions.map((q, index) => {
    const numMatch = q.id.match(/^q_(\d+)_/);
    const qNum = numMatch ? Number(numMatch[1]) : index + 1;
    if (
      (q.type === 'mcq' || q.type === 'true_false' || !q.type) &&
      globalAnswerMap[qNum] !== undefined &&
      globalAnswerMap[qNum] < q.options.length
    ) {
      return { ...q, correctIndex: globalAnswerMap[qNum] };
    }
    return q;
  });

  if (resolved.length === 0 && warnings.length === 0) {
    warnings.push('Không nhận diện được câu hỏi. Hãy dùng định dạng "Câu 1: ..." kèm phương án hoặc [Đ/S], [TLN], [TL].');
  }

  return { questions: resolved, warnings };
}

/**
 * Parses a pasted student roster (each line: "Họ và tên | SBD | Email/SĐT" or tab/comma separated).
 */
export function parseStudentRoster(rawText: string, existingCount = 0): ParsedStudentRow[] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const result: ParsedStudentRow[] = [];
  for (let idx = 0; idx < lines.length; idx += 1) {
    const parts = lines[idx]
      .split(/\s*[|\t,;]\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    const fullName = parts[0] || '';
    if (!fullName) continue;
    const autoCode = `HS${String(existingCount + idx + 1).padStart(3, '0')}`;
    const row: ParsedStudentRow = {
      fullName: fullName.slice(0, 100),
      studentCode: (parts[1] || autoCode).slice(0, 40),
    };
    if (parts[2]) {
      row.contact = parts[2].slice(0, 120);
    }
    result.push(row);
  }
  return result;
}
