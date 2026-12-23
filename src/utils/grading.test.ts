import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAttemptsCsv,
  buildScoreDistribution,
  classifyScore,
  computeAttemptStats,
  computeRubricTotal,
  deterministicShuffle,
  escapeCsvCell,
  formatDuration,
  gradeExam,
} from './grading';
import type { ExamAttempt, ExamQuestion } from '../types';

const sampleQuestions: ExamQuestion[] = [
  { id: 'q1', stem: 'Q1', options: ['A', 'B', 'C', 'D'], correctIndex: 1 },
  { id: 'q2', stem: 'Q2', options: ['A', 'B', 'C', 'D'], correctIndex: 0 },
  { id: 'q3', stem: 'Q3', options: ['A', 'B', 'C', 'D'], correctIndex: 2 },
  { id: 'q4', stem: 'Q4', options: ['A', 'B', 'C', 'D'], correctIndex: 3 },
];

test('gradeExam calculates score, counts, and classification accurately', () => {
  const summary = gradeExam(sampleQuestions, { q1: 1, q2: 0, q3: 1 }, 10);
  assert.equal(summary.correctCount, 2);
  assert.equal(summary.wrongCount, 1);
  assert.equal(summary.skippedCount, 1);
  assert.equal(summary.score, 5);
  assert.equal(summary.percentage, 50);
  assert.equal(summary.classification, 'Trung bình');
});

test('classifyScore covers all Vietnamese grade tiers', () => {
  assert.equal(classifyScore(9.5), 'Xuất sắc');
  assert.equal(classifyScore(8.25), 'Giỏi');
  assert.equal(classifyScore(7.0), 'Khá');
  assert.equal(classifyScore(5.5), 'Trung bình');
  assert.equal(classifyScore(3.0), 'Cần cố gắng');
});

test('computeRubricTotal clamps criteria and total maxScore', () => {
  const total = computeRubricTotal(
    [
      { id: 'r1', label: 'Nội dung', maxPoints: 5, awardedPoints: 6 },
      { id: 'r2', label: 'Trình bày', maxPoints: 3, awardedPoints: 2.5 },
      { id: 'r3', label: 'Sáng tạo', maxPoints: 2, awardedPoints: -1 },
    ],
    10,
  );
  assert.equal(total, 7.5);
});

test('deterministicShuffle produces identical ordering for same seed', () => {
  const list = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(deterministicShuffle(list, 'seed-1'), deterministicShuffle(list, 'seed-1'));
});

test('buildScoreDistribution groups attempts into 5 bins', () => {
  const bins = buildScoreDistribution([2, 4.5, 6, 7.5, 9, 10]);
  assert.equal(bins[0].count, 1);
  assert.equal(bins[1].count, 1);
  assert.equal(bins[2].count, 1);
  assert.equal(bins[3].count, 1);
  assert.equal(bins[4].count, 2);
});

test('computeAttemptStats returns average, highest, and lowest', () => {
  const stats = computeAttemptStats([{ score: 6 }, { score: 8 }, { score: 10 }]);
  assert.equal(stats.count, 3);
  assert.equal(stats.average, 8);
  assert.equal(stats.highest, 10);
  assert.equal(stats.lowest, 6);
});

test('formatDuration renders MM:SS correctly', () => {
  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatDuration(-3), '00:00');
});

test('escapeCsvCell guards formula injection and quotes commas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('An, Bình'), '"An, Bình"');
});

test('buildAttemptsCsv emits UTF-8 BOM and Vietnamese headers', () => {
  const attempts: ExamAttempt[] = [
    {
      id: 'at1',
      examId: 'e1',
      teacherId: 't1',
      studentUid: 's1',
      studentName: 'Nguyễn An',
      studentCode: 'HS01',
      answers: { q1: 1 },
      correctCount: 3,
      wrongCount: 1,
      skippedCount: 0,
      totalQuestions: 4,
      score: 7.5,
      tabSwitches: 0,
      durationSeconds: 420,
      status: 'completed',
      submittedAt: '2026-12-20T08:00:00.000Z',
    },
  ];
  const csv = buildAttemptsCsv('Đề kiểm tra', attempts);
  assert.equal(csv.startsWith('\uFEFFSTT,Họ và tên'), true);
  assert.equal(csv.includes('Nguyễn An'), true);
  assert.equal(csv.includes('7,50'), true);
});

test('gradeExam handles mixed true/false, short answer, and essay with manual scoring', () => {
  const mixed: ExamQuestion[] = [
    { id: 'q1', type: 'mcq', stem: 'MCQ', options: ['A', 'B'], correctIndex: 1 },
    { id: 'q2', type: 'true_false', stem: 'TF', options: ['Đúng', 'Sai'], correctIndex: 0 },
    { id: 'q3', type: 'short_answer', stem: 'SA', options: [], correctIndex: -1, acceptedAnswers: ['3.5', 'ba phẩy năm'] },
    { id: 'q4', type: 'essay', stem: 'Essay', options: [], correctIndex: -1 },
  ];

  // Before teacher grades essay: 3 auto-graded right (7.5/10), 1 pending manual
  const auto = gradeExam(
    mixed,
    { q1: 1, q2: 0 },
    10,
    { q3: '  3,5 ', q4: 'Bài làm tự luận của học sinh' },
  );
  assert.equal(auto.correctCount, 3);
  assert.equal(auto.wrongCount, 0);
  assert.equal(auto.skippedCount, 0);
  assert.equal(auto.pendingManualCount, 1);
  assert.equal(auto.score, 7.5);
  assert.equal(auto.classification, 'Chờ chấm tự luận');

  // After teacher awards 2.0/2.5 on essay
  const graded = gradeExam(
    mixed,
    { q1: 1, q2: 0 },
    10,
    { q3: '3,5', q4: 'Bài làm tự luận của học sinh' },
    { q4: 2 },
  );
  assert.equal(graded.pendingManualCount, 0);
  assert.equal(graded.score, 9.5);
  assert.equal(graded.classification, 'Xuất sắc');
});
