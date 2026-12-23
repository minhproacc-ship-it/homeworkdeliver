/**
 * Validation utilities mirroring firebase-blueprint.json maxLength and pattern constraints.
 */

export const FIELD_LIMITS = {
  displayNameMax: 100,
  classroomNameMax: 120,
  gradeMax: 40,
  subjectMax: 80,
  academicYearMax: 20,
  codeMax: 12,
  codeMin: 4,
  studentCodeMax: 40,
  contactMax: 120,
  assignmentTitleMax: 160,
  assignmentDescMax: 4000,
  submissionContentMax: 5000,
  attachmentLabelMax: 200,
  feedbackMax: 2000,
  examTitleMax: 180,
  questionStemMax: 2000,
} as const;

export const CODE_PATTERN = /^[A-Z0-9]+$/;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidJoinCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return (
    normalized.length >= FIELD_LIMITS.codeMin &&
    normalized.length <= FIELD_LIMITS.codeMax &&
    CODE_PATTERN.test(normalized)
  );
}

export function validateClassroomInput(input: {
  name: string;
  grade: string;
  subject: string;
  academicYear: string;
}): string | null {
  if (!input.name.trim()) return 'Vui lòng nhập tên lớp học.';
  if (input.name.trim().length > FIELD_LIMITS.classroomNameMax) return 'Tên lớp học quá dài (tối đa 120 ký tự).';
  if (!input.grade.trim()) return 'Vui lòng chọn khối lớp.';
  if (!input.subject.trim()) return 'Vui lòng nhập môn học.';
  if (input.academicYear.trim().length < 4) return 'Năm học không hợp lệ (ví dụ: 2026-2027).';
  return null;
}

export function validateAssignmentInput(input: {
  title: string;
  classroomId: string;
  dueDate: string;
  maxScore: number;
}): string | null {
  if (!input.title.trim()) return 'Vui lòng nhập tiêu đề bài tập.';
  if (input.title.trim().length > FIELD_LIMITS.assignmentTitleMax) return 'Tiêu đề bài tập tối đa 160 ký tự.';
  if (!input.classroomId) return 'Vui lòng chọn lớp giao bài.';
  if (!input.dueDate) return 'Vui lòng chọn hạn nộp bài.';
  if (!Number.isFinite(input.maxScore) || input.maxScore <= 0 || input.maxScore > 100) {
    return 'Thang điểm phải nằm trong khoảng từ 1 đến 100.';
  }
  return null;
}

export function validateExamInput(input: {
  title: string;
  classroomId?: string;
  durationMinutes: number;
  maxScore: number;
  questionCount: number;
}): string | null {
  if (!input.title.trim()) return 'Vui lòng nhập tên đề thi.';
  if (input.title.trim().length > FIELD_LIMITS.examTitleMax) return 'Tên đề thi tối đa 180 ký tự.';
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 300) {
    return 'Thời gian làm bài phải từ 1 đến 300 phút.';
  }
  if (!Number.isFinite(input.maxScore) || input.maxScore <= 0 || input.maxScore > 100) {
    return 'Thang điểm phải nằm trong khoảng từ 1 đến 100.';
  }
  if (input.questionCount < 1) return 'Đề thi cần ít nhất 1 câu hỏi.';
  return null;
}
