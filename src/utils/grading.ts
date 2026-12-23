import type { ExamAttempt, ExamQuestion, QuestionType, RubricCriterion, StudentInfoField } from '../types';

export interface GradeSummary {
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  pendingManualCount: number;
  totalQuestions: number;
  questionPoints: number;
  score: number;
  percentage: number;
  classification: string;
}

export interface ScoreBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'Trắc nghiệm',
  true_false: 'Đúng / Sai',
  short_answer: 'Trả lời ngắn',
  essay: 'Tự luận',
};

export function getQuestionType(question: Pick<ExamQuestion, 'type'>): QuestionType {
  if (
    question.type === 'true_false' ||
    question.type === 'short_answer' ||
    question.type === 'essay'
  ) {
    return question.type;
  }
  return 'mcq';
}

/**
 * Normalizes a short answer string for flexible matching:
 * trims, lowercases, collapses whitespace, and converts Vietnamese decimal comma to dot on numeric strings.
 */
export function normalizeShortAnswer(raw: string): string {
  const collapsed = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (/^-?\d+(?:,\d+)$/.test(collapsed)) {
    return collapsed.replace(',', '.');
  }
  return collapsed;
}

export function isShortAnswerCorrect(studentText: string, acceptedAnswers?: string[]): boolean {
  const normalizedInput = normalizeShortAnswer(studentText);
  if (!normalizedInput || !acceptedAnswers || acceptedAnswers.length === 0) return false;
  return acceptedAnswers.some((ans) => normalizeShortAnswer(ans) === normalizedInput);
}

/**
 * Grades an exam submission across MCQ, True/False, Short Answer, and Essay questions.
 * Rounds score to 2 decimals on the configured scale (default 10).
 */
export function gradeExam(
  questions: ExamQuestion[],
  answers: Record<string, number>,
  maxScore = 10,
  textAnswers: Record<string, string> = {},
  manualScores: Record<string, number> = {},
): GradeSummary {
  const totalQuestions = questions.length;
  if (totalQuestions === 0) {
    return {
      correctCount: 0,
      wrongCount: 0,
      skippedCount: 0,
      pendingManualCount: 0,
      totalQuestions: 0,
      questionPoints: 0,
      score: 0,
      percentage: 0,
      classification: 'Chưa có dữ liệu',
    };
  }

  const questionPoints = maxScore / totalQuestions;
  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  let pendingManualCount = 0;
  let totalPoints = 0;

  for (const q of questions) {
    const qType = getQuestionType(q);
    if (qType === 'mcq' || qType === 'true_false') {
      const picked = answers[q.id];
      if (picked === undefined || picked === null || picked < 0) {
        skippedCount += 1;
      } else if (picked === q.correctIndex) {
        correctCount += 1;
        totalPoints += questionPoints;
      } else {
        wrongCount += 1;
      }
      continue;
    }

    const rawText = String(textAnswers[q.id] ?? '').trim();
    const manualVal = manualScores[q.id];
    const hasManualScore = typeof manualVal === 'number' && Number.isFinite(manualVal);

    if (qType === 'short_answer') {
      const hasKey = Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.some((a) => a.trim().length > 0);
      if (hasManualScore) {
        const clamped = Math.min(Math.max(0, manualVal), questionPoints);
        totalPoints += clamped;
        if (clamped >= questionPoints * 0.5) correctCount += 1;
        else wrongCount += 1;
      } else if (!rawText) {
        skippedCount += 1;
      } else if (hasKey) {
        if (isShortAnswerCorrect(rawText, q.acceptedAnswers)) {
          correctCount += 1;
          totalPoints += questionPoints;
        } else {
          wrongCount += 1;
        }
      } else {
        pendingManualCount += 1;
      }
      continue;
    }

    // Essay question
    if (hasManualScore) {
      const clamped = Math.min(Math.max(0, manualVal), questionPoints);
      totalPoints += clamped;
      if (clamped >= questionPoints * 0.5) correctCount += 1;
      else wrongCount += 1;
    } else if (!rawText) {
      skippedCount += 1;
    } else {
      pendingManualCount += 1;
    }
  }

  const score = Math.round(Math.min(Math.max(0, totalPoints), maxScore) * 100) / 100;
  const ratio = maxScore > 0 ? score / maxScore : 0;
  const percentage = Math.round(ratio * 100);
  const scale10 = ratio * 10;

  return {
    correctCount,
    wrongCount,
    skippedCount,
    pendingManualCount,
    totalQuestions,
    questionPoints,
    score,
    percentage,
    classification: pendingManualCount > 0 ? 'Chờ chấm tự luận' : classifyScore(scale10),
  };
}

/**
 * Vietnamese academic classification based on a 10-point scale.
 */
export function classifyScore(scoreOutOf10: number): string {
  if (scoreOutOf10 >= 9) return 'Xuất sắc';
  if (scoreOutOf10 >= 8) return 'Giỏi';
  if (scoreOutOf10 >= 6.5) return 'Khá';
  if (scoreOutOf10 >= 5) return 'Trung bình';
  return 'Cần cố gắng';
}

/**
 * Sums awarded rubric points, clamped between 0 and maxScore.
 */
export function computeRubricTotal(criteria: RubricCriterion[], maxScore = 10): number {
  const raw = criteria.reduce((sum, c) => {
    const safe = Number.isFinite(c.awardedPoints) ? Math.min(Math.max(0, c.awardedPoints), c.maxPoints) : 0;
    return sum + safe;
  }, 0);
  return Math.round(Math.min(raw, maxScore) * 100) / 100;
}

/**
 * Deterministic Fisher-Yates shuffle using a linear congruential seed.
 */
export function deterministicShuffle<T>(items: T[], seedInput: string): T[] {
  const copy = [...items];
  let seed = 0;
  for (let i = 0; i < seedInput.length; i += 1) {
    seed = (seed * 31 + seedInput.charCodeAt(i)) >>> 0;
  }
  if (seed === 0) seed = 1337;

  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Groups scores (0–10 scale) into 5 histogram bins for analytics display.
 */
export function buildScoreDistribution(scores: number[], maxScore = 10): ScoreBin[] {
  const bins: ScoreBin[] = [
    { label: '0–4', min: 0, max: 4, count: 0 },
    { label: '4–5.5', min: 4, max: 5.5, count: 0 },
    { label: '5.5–7', min: 5.5, max: 7, count: 0 },
    { label: '7–8.5', min: 7, max: 8.5, count: 0 },
    { label: '8.5–10', min: 8.5, max: 10.01, count: 0 },
  ];

  const divisor = maxScore > 0 ? maxScore : 10;
  for (const s of scores) {
    const normalized = Math.max(0, Math.min(10, (s / divisor) * 10));
    const idx = bins.findIndex((b, i) =>
      i === bins.length - 1 ? normalized >= b.min && normalized <= b.max : normalized >= b.min && normalized < b.max,
    );
    if (idx >= 0) bins[idx].count += 1;
  }
  return bins;
}

/**
 * Computes summary stats (average, highest, lowest) rounded to 2 decimals.
 */
export function computeAttemptStats(attempts: Pick<ExamAttempt, 'score'>[]) {
  if (attempts.length === 0) {
    return { count: 0, average: 0, highest: 0, lowest: 0 };
  }
  const scores = attempts.map((a) => a.score);
  const sum = scores.reduce((acc, s) => acc + s, 0);
  return {
    count: scores.length,
    average: Math.round((sum / scores.length) * 100) / 100,
    highest: Math.max(...scores),
    lowest: Math.min(...scores),
  };
}

/**
 * Formats seconds as MM:SS for exam countdown timers.
 */
export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Neutralizes CSV formula injection and escapes quotes per RFC 4180.
 */
export function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports exam attempts to a UTF-8 BOM CSV string ready for Excel in Vietnamese.
 */
export function buildAttemptsCsv(
  examTitle: string,
  attempts: ExamAttempt[],
  studentInfoFields?: StudentInfoField[],
): string {
  const extraFields = (studentInfoFields ?? []).filter(
    (f) => f.id !== 'fullName' && f.id !== 'studentCode',
  );
  const header = [
    'STT',
    'Họ và tên',
    'Mã học sinh',
    ...extraFields.map((f) => f.label),
    'Đề thi',
    'Số câu đúng',
    'Tổng số câu',
    'Điểm',
    'Thời gian làm (giây)',
    'Rời màn hình',
    'Ngày nộp',
  ];
  const rows = attempts.map((a, idx) => [
    idx + 1,
    a.studentName,
    a.studentCode,
    ...extraFields.map((f) => a.studentInfo?.[f.id] ?? ''),
    examTitle,
    a.correctCount,
    a.totalQuestions,
    a.score.toFixed(2).replace('.', ','),
    a.durationSeconds,
    a.tabSwitches,
    new Date(a.submittedAt).toLocaleString('vi-VN'),
  ]);

  const lines = [header, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}`;
}
