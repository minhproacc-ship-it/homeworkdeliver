import type {
  Assignment,
  Classroom,
  ClassStudent,
  Exam,
  ExamAttempt,
  QuestionBankItem,
  Submission,
} from '../types';

export const HERO_IMAGE = '/src/assets/images/hero_christmas_desk_1798120879149.jpg';
export const EXAM_SHEET_IMAGE = '/src/assets/images/feature_christmas_exam_1798120876722.jpg';
export const GRADING_TABLET_IMAGE = '/src/assets/images/feature_christmas_grading_1798120878056.jpg';
export const TEACHER_AVATAR = '/src/assets/images/avatar_teacher_1797993124689.jpg';
export const STUDENT_AVATAR = '/src/assets/images/avatar_student_1797993124862.jpg';

export interface WorkspaceState {
  classrooms: Classroom[];
  students: ClassStudent[];
  assignments: Assignment[];
  submissions: Submission[];
  exams: Exam[];
  attempts: ExamAttempt[];
  questionBank: QuestionBankItem[];
}

export function createEmptyWorkspace(): WorkspaceState {
  return {
    classrooms: [],
    students: [],
    assignments: [],
    submissions: [],
    exams: [],
    attempts: [],
    questionBank: [],
  };
}
