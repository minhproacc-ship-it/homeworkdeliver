/**
 * Domain types for GiaoBài (Vietnamese EdTech platform inspired by Azota).
 */

export type UserRole = 'teacher' | 'student';

export type PublishStatus = 'draft' | 'published' | 'closed';

export type DifficultyLevel = 'nhan_biet' | 'thong_hieu' | 'van_dung' | 'van_dung_cao';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  schoolName?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Classroom {
  id: string;
  teacherId: string;
  name: string;
  grade: string;
  subject: string;
  academicYear: string;
  joinCode: string;
  studentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClassStudent {
  id: string;
  classroomId: string;
  teacherId: string;
  fullName: string;
  studentCode: string;
  contact?: string;
  enrolledAt: string;
}

export interface RubricCriterion {
  id: string;
  label: string;
  maxPoints: number;
  awardedPoints: number;
}

export interface Assignment {
  id: string;
  teacherId: string;
  classroomId: string;
  classroomName: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  status: PublishStatus;
  allowAttachmentNote: boolean;
  submissionCount: number;
  gradedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  teacherId: string;
  studentUid: string;
  studentName: string;
  studentCode: string;
  content: string;
  attachmentLabel?: string;
  status: 'submitted' | 'graded';
  score?: number;
  feedback?: string;
  rubricScores?: RubricCriterion[];
  submittedAt: string;
  gradedAt?: string;
  updatedAt: string;
}

export type QuestionType = 'mcq' | 'true_false' | 'short_answer' | 'essay';

export interface ExamQuestion {
  id: string;
  type?: QuestionType;
  stem: string;
  options: string[];
  correctIndex: number;
  acceptedAnswers?: string[];
  sampleAnswer?: string;
  explanation?: string;
  difficulty?: DifficultyLevel;
  topic?: string;
}

export interface StudentInfoField {
  id: string;
  label: string;
  required: boolean;
}

export interface Exam {
  id: string;
  teacherId: string;
  classroomId: string;
  classroomName: string;
  title: string;
  subject: string;
  examCode: string;
  durationMinutes: number;
  maxScore: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showAnswersAfterSubmit: boolean;
  dueDate: string;
  status: PublishStatus;
  questionCount: number;
  questions: ExamQuestion[];
  requiredStudentFields?: StudentInfoField[];
  attemptCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  teacherId: string;
  studentUid: string;
  studentName: string;
  studentCode: string;
  studentInfo?: Record<string, string>;
  answers: Record<string, number>;
  textAnswers?: Record<string, string>;
  manualScores?: Record<string, number>;
  pendingManualCount?: number;
  teacherFeedback?: string;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  totalQuestions: number;
  score: number;
  tabSwitches: number;
  durationSeconds: number;
  status: 'completed' | 'pending_review';
  submittedAt: string;
}

export interface QuestionBankItem {
  id: string;
  teacherId: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  stem: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  createdAt: string;
  updatedAt: string;
}

export type TeacherTab =
  | 'overview'
  | 'classes'
  | 'assignments'
  | 'exams'
  | 'bank';

export type StudentTab =
  | 'dashboard'
  | 'assignments'
  | 'exams'
  | 'results';

export type AppScreen = 'landing' | 'teacher' | 'student';
