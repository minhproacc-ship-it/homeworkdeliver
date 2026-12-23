import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Assignment,
  Classroom,
  ClassStudent,
  Exam,
  ExamAttempt,
  QuestionBankItem,
  Submission,
  UserProfile,
  UserRole,
} from '../types';
import type { WorkspaceState } from '../data/seedData';
import { FIELD_LIMITS, sanitizeText } from '../utils/validation';

function tsToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function docToClassroom(id: string, data: DocumentData): Classroom {
  return {
    id,
    teacherId: String(data.teacherId ?? ''),
    name: String(data.name ?? ''),
    grade: String(data.grade ?? ''),
    subject: String(data.subject ?? ''),
    academicYear: String(data.academicYear ?? ''),
    joinCode: String(data.joinCode ?? ''),
    studentCount: Number(data.studentCount ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToAssignment(id: string, data: DocumentData): Assignment {
  return {
    id,
    teacherId: String(data.teacherId ?? ''),
    classroomId: String(data.classroomId ?? ''),
    classroomName: String(data.classroomName ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    dueDate: String(data.dueDate ?? ''),
    maxScore: Number(data.maxScore ?? 10),
    status: data.status === 'draft' || data.status === 'closed' ? data.status : 'published',
    allowAttachmentNote: Boolean(data.allowAttachmentNote),
    submissionCount: Number(data.submissionCount ?? 0),
    gradedCount: Number(data.gradedCount ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToExam(id: string, data: DocumentData): Exam {
  const questions = Array.isArray(data.questions) ? data.questions : [];
  return {
    id,
    teacherId: String(data.teacherId ?? ''),
    classroomId: String(data.classroomId ?? ''),
    classroomName: String(data.classroomName ?? ''),
    title: String(data.title ?? ''),
    subject: String(data.subject ?? ''),
    examCode: String(data.examCode ?? ''),
    durationMinutes: Number(data.durationMinutes ?? 15),
    maxScore: Number(data.maxScore ?? 10),
    shuffleQuestions: Boolean(data.shuffleQuestions),
    shuffleOptions: Boolean(data.shuffleOptions),
    showAnswersAfterSubmit: Boolean(data.showAnswersAfterSubmit),
    dueDate: String(data.dueDate ?? ''),
    status: data.status === 'draft' || data.status === 'closed' ? data.status : 'published',
    questionCount: Number(data.questionCount ?? questions.length),
    questions,
    requiredStudentFields: Array.isArray(data.requiredStudentFields) ? data.requiredStudentFields : undefined,
    attemptCount: Number(data.attemptCount ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function docToQuestionBank(id: string, data: DocumentData): QuestionBankItem {
  return {
    id,
    teacherId: String(data.teacherId ?? ''),
    subject: String(data.subject ?? ''),
    topic: String(data.topic ?? ''),
    difficulty: data.difficulty ?? 'nhan_biet',
    stem: String(data.stem ?? ''),
    options: Array.isArray(data.options) ? data.options : [],
    correctIndex: Number(data.correctIndex ?? 0),
    explanation: typeof data.explanation === 'string' ? data.explanation : undefined,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export async function fetchOrCreateUserProfile(
  uid: string,
  displayName: string,
  email: string,
  defaultRole: UserRole = 'teacher',
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        uid: String(d.uid),
        displayName: String(d.displayName),
        email: String(d.email),
        role: d.role === 'student' ? 'student' : 'teacher',
        schoolName: typeof d.schoolName === 'string' ? d.schoolName : undefined,
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    }
    const cleanName = sanitizeText(displayName || 'Người dùng GiaoBài', FIELD_LIMITS.displayNameMax);
    const cleanEmail = sanitizeText(email, 160);
    await setDoc(ref, {
      uid,
      displayName: cleanName,
      email: cleanEmail,
      role: defaultRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return { uid, displayName: cleanName, email: cleanEmail, role: defaultRole, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserRole(uid: string, role: UserRole, displayName: string): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      role,
      displayName: sanitizeText(displayName, FIELD_LIMITS.displayNameMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function loadTeacherWorkspace(teacherId: string): Promise<WorkspaceState> {
  try {
    const [clsSnap, asgSnap, exmSnap, qbSnap] = await Promise.all([
      getDocs(query(collection(db, 'classrooms'), where('teacherId', '==', teacherId), limit(50))),
      getDocs(query(collection(db, 'assignments'), where('teacherId', '==', teacherId), limit(50))),
      getDocs(query(collection(db, 'exams'), where('teacherId', '==', teacherId), limit(50))),
      getDocs(query(collection(db, 'questionBank'), where('teacherId', '==', teacherId), limit(100))),
    ]);

    const classrooms = clsSnap.docs.map((d) => docToClassroom(d.id, d.data()));
    const assignments = asgSnap.docs.map((d) => docToAssignment(d.id, d.data()));
    const exams = exmSnap.docs.map((d) => docToExam(d.id, d.data()));
    const questionBank = qbSnap.docs.map((d) => docToQuestionBank(d.id, d.data()));

    const studentSnaps = await Promise.all(
      classrooms.map((c) => getDocs(query(collection(db, 'classrooms', c.id, 'students'), limit(100)))),
    );
    const students: ClassStudent[] = studentSnaps.flatMap((snap, idx) =>
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          classroomId: classrooms[idx].id,
          teacherId: String(data.teacherId ?? teacherId),
          fullName: String(data.fullName ?? ''),
          studentCode: String(data.studentCode ?? ''),
          contact: typeof data.contact === 'string' ? data.contact : undefined,
          enrolledAt: tsToIso(data.enrolledAt),
        };
      }),
    );

    const subSnaps = await Promise.all(
      assignments.map((a) =>
        getDocs(query(collection(db, 'assignments', a.id, 'submissions'), where('teacherId', '==', teacherId), limit(100))),
      ),
    );
    const submissions: Submission[] = subSnaps.flatMap((snap, idx) =>
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          assignmentId: assignments[idx].id,
          teacherId: String(data.teacherId ?? teacherId),
          studentUid: String(data.studentUid ?? ''),
          studentName: String(data.studentName ?? ''),
          studentCode: String(data.studentCode ?? ''),
          content: String(data.content ?? ''),
          attachmentLabel: typeof data.attachmentLabel === 'string' ? data.attachmentLabel : undefined,
          status: data.status === 'graded' ? 'graded' : 'submitted',
          score: typeof data.score === 'number' ? data.score : undefined,
          feedback: typeof data.feedback === 'string' ? data.feedback : undefined,
          submittedAt: tsToIso(data.submittedAt),
          gradedAt: data.gradedAt ? tsToIso(data.gradedAt) : undefined,
          updatedAt: tsToIso(data.updatedAt),
        };
      }),
    );

    const attSnaps = await Promise.all(
      exams.map((e) =>
        getDocs(query(collection(db, 'exams', e.id, 'attempts'), where('teacherId', '==', teacherId), limit(100))),
      ),
    );
    const attempts: ExamAttempt[] = attSnaps.flatMap((snap, idx) =>
      snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          examId: exams[idx].id,
          teacherId: String(data.teacherId ?? teacherId),
          studentUid: String(data.studentUid ?? ''),
          studentName: String(data.studentName ?? ''),
          studentCode: String(data.studentCode ?? ''),
          studentInfo:
            data.studentInfo && typeof data.studentInfo === 'object'
              ? (data.studentInfo as Record<string, string>)
              : undefined,
          answers: typeof data.answers === 'object' && data.answers ? data.answers : {},
          textAnswers:
            data.textAnswers && typeof data.textAnswers === 'object'
              ? (data.textAnswers as Record<string, string>)
              : undefined,
          manualScores:
            data.manualScores && typeof data.manualScores === 'object'
              ? (data.manualScores as Record<string, number>)
              : undefined,
          pendingManualCount: typeof data.pendingManualCount === 'number' ? data.pendingManualCount : 0,
          teacherFeedback: typeof data.teacherFeedback === 'string' ? data.teacherFeedback : undefined,
          correctCount: Number(data.correctCount ?? 0),
          wrongCount: Number(data.wrongCount ?? 0),
          skippedCount: Number(data.skippedCount ?? 0),
          totalQuestions: Number(data.totalQuestions ?? 1),
          score: Number(data.score ?? 0),
          tabSwitches: Number(data.tabSwitches ?? 0),
          durationSeconds: Number(data.durationSeconds ?? 0),
          status: data.status === 'pending_review' ? 'pending_review' : 'completed',
          submittedAt: tsToIso(data.submittedAt),
        };
      }),
    );

    return { classrooms, students, assignments, submissions, exams, attempts, questionBank };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workspace');
  }
}

export async function saveClassroom(item: Classroom): Promise<void> {
  const path = `classrooms/${item.id}`;
  try {
    await setDoc(doc(db, 'classrooms', item.id), {
      teacherId: item.teacherId,
      name: sanitizeText(item.name, FIELD_LIMITS.classroomNameMax),
      grade: sanitizeText(item.grade, FIELD_LIMITS.gradeMax),
      subject: sanitizeText(item.subject, FIELD_LIMITS.subjectMax),
      academicYear: sanitizeText(item.academicYear, FIELD_LIMITS.academicYearMax),
      joinCode: item.joinCode.toUpperCase().slice(0, FIELD_LIMITS.codeMax),
      studentCount: item.studentCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteClassroomDoc(classId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classrooms', classId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classrooms/${classId}`);
  }
}

export async function saveClassStudent(student: ClassStudent, newCount: number): Promise<void> {
  const path = `classrooms/${student.classroomId}/students/${student.id}`;
  try {
    const payload: Record<string, unknown> = {
      classroomId: student.classroomId,
      teacherId: student.teacherId,
      fullName: sanitizeText(student.fullName, FIELD_LIMITS.displayNameMax),
      studentCode: sanitizeText(student.studentCode, FIELD_LIMITS.studentCodeMax),
      enrolledAt: serverTimestamp(),
    };
    if (student.contact) {
      payload.contact = sanitizeText(student.contact, FIELD_LIMITS.contactMax);
    }
    await setDoc(doc(db, 'classrooms', student.classroomId, 'students', student.id), payload);
    await updateDoc(doc(db, 'classrooms', student.classroomId), {
      studentCount: newCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveAssignmentDoc(item: Assignment): Promise<void> {
  try {
    await setDoc(doc(db, 'assignments', item.id), {
      teacherId: item.teacherId,
      classroomId: item.classroomId,
      classroomName: sanitizeText(item.classroomName, FIELD_LIMITS.classroomNameMax),
      title: sanitizeText(item.title, FIELD_LIMITS.assignmentTitleMax),
      description: sanitizeText(item.description, FIELD_LIMITS.assignmentDescMax),
      dueDate: sanitizeText(item.dueDate, 40),
      maxScore: item.maxScore,
      status: item.status,
      allowAttachmentNote: item.allowAttachmentNote,
      submissionCount: 0,
      gradedCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `assignments/${item.id}`);
  }
}

export async function saveSubmissionGrade(
  assignmentId: string,
  submissionId: string,
  score: number,
  feedback: string,
  gradedCount: number,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'submissions', submissionId), {
      status: 'graded',
      score,
      feedback: sanitizeText(feedback, FIELD_LIMITS.feedbackMax),
      gradedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'assignments', assignmentId), {
      gradedCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `assignments/${assignmentId}/submissions/${submissionId}`);
  }
}

function sanitizeExamQuestionsForFirestore(questions: Exam['questions']) {
  return questions.map((q, idx) => {
    const qType =
      q.type === 'true_false' || q.type === 'short_answer' || q.type === 'essay'
        ? q.type
        : 'mcq';
    const clean: Record<string, unknown> = {
      id: sanitizeText(String(q.id || `q_${idx + 1}`), 64),
      type: qType,
      stem: sanitizeText(String(q.stem ?? ''), FIELD_LIMITS.questionStemMax),
      options: (Array.isArray(q.options) ? q.options : []).slice(0, 6).map((o) => sanitizeText(String(o ?? ''), 500)),
      correctIndex: Number.isFinite(q.correctIndex) ? q.correctIndex : -1,
    };
    if (qType === 'short_answer' && Array.isArray(q.acceptedAnswers)) {
      const cleanedAccepted = q.acceptedAnswers
        .slice(0, 10)
        .map((a) => sanitizeText(String(a ?? ''), 300))
        .filter(Boolean);
      if (cleanedAccepted.length > 0) {
        clean.acceptedAnswers = cleanedAccepted;
      }
    }
    if (qType === 'essay' && typeof q.sampleAnswer === 'string' && q.sampleAnswer.trim()) {
      clean.sampleAnswer = sanitizeText(q.sampleAnswer, 4000);
    }
    if (typeof q.explanation === 'string' && q.explanation.trim()) {
      clean.explanation = sanitizeText(q.explanation, 2000);
    }
    if (typeof q.topic === 'string' && q.topic.trim()) {
      clean.topic = sanitizeText(q.topic, 120);
    }
    if (q.difficulty) {
      clean.difficulty = q.difficulty;
    }
    return clean;
  });
}

function sanitizeRequiredFieldsForFirestore(fields?: Exam['requiredStudentFields']) {
  if (!Array.isArray(fields)) return [];
  return fields
    .slice(0, 10)
    .map((f) => ({
      id: sanitizeText(String(f.id ?? ''), 40).replace(/[^a-zA-Z0-9_-]/g, '_'),
      label: sanitizeText(String(f.label ?? ''), 60),
      required: Boolean(f.required),
    }))
    .filter((f) => f.id && f.label);
}

export async function fetchPublicExamById(examId: string): Promise<Exam | null> {
  try {
    const snap = await getDoc(doc(db, 'exams', examId));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.status !== 'published') return null;
    return docToExam(snap.id, data);
  } catch (error) {
    console.warn('Could not fetch public exam by link:', error);
    return null;
  }
}

export async function saveExamDoc(item: Exam): Promise<void> {
  try {
    const cleanQuestions = sanitizeExamQuestionsForFirestore(item.questions);
    const payload: Record<string, unknown> = {
      teacherId: item.teacherId,
      classroomId: item.classroomId,
      classroomName: sanitizeText(item.classroomName, FIELD_LIMITS.classroomNameMax),
      title: sanitizeText(item.title, FIELD_LIMITS.examTitleMax),
      subject: sanitizeText(item.subject, FIELD_LIMITS.subjectMax),
      examCode: item.examCode.toUpperCase().slice(0, FIELD_LIMITS.codeMax),
      durationMinutes: item.durationMinutes,
      maxScore: item.maxScore,
      shuffleQuestions: Boolean(item.shuffleQuestions),
      shuffleOptions: Boolean(item.shuffleOptions),
      showAnswersAfterSubmit: Boolean(item.showAnswersAfterSubmit),
      dueDate: sanitizeText(item.dueDate, 40),
      status: item.status,
      questionCount: cleanQuestions.length,
      questions: cleanQuestions,
      attemptCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanFields = sanitizeRequiredFieldsForFirestore(item.requiredStudentFields);
    if (cleanFields.length > 0) {
      payload.requiredStudentFields = cleanFields;
    }
    await setDoc(doc(db, 'exams', item.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exams/${item.id}`);
  }
}

export async function saveExamAttemptDoc(attempt: ExamAttempt): Promise<void> {
  try {
    const cleanAnswers: Record<string, number> = {};
    for (const [k, v] of Object.entries(attempt.answers ?? {})) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        cleanAnswers[k.slice(0, 64)] = v;
      }
    }
    const cleanTextAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(attempt.textAnswers ?? {})) {
      if (typeof v === 'string' && v.trim()) {
        cleanTextAnswers[k.slice(0, 64)] = sanitizeText(v, 4000);
      }
    }
    const pendingCount = Number.isFinite(attempt.pendingManualCount)
      ? Math.max(0, attempt.pendingManualCount ?? 0)
      : 0;
    const payload: Record<string, unknown> = {
      examId: attempt.examId,
      teacherId: attempt.teacherId,
      studentUid: attempt.studentUid,
      studentName: sanitizeText(attempt.studentName, FIELD_LIMITS.displayNameMax),
      studentCode: sanitizeText(attempt.studentCode, FIELD_LIMITS.studentCodeMax),
      answers: cleanAnswers,
      correctCount: attempt.correctCount,
      wrongCount: attempt.wrongCount,
      skippedCount: attempt.skippedCount,
      pendingManualCount: pendingCount,
      totalQuestions: attempt.totalQuestions,
      score: attempt.score,
      tabSwitches: attempt.tabSwitches,
      durationSeconds: attempt.durationSeconds,
      status: pendingCount > 0 ? 'pending_review' : 'completed',
      submittedAt: serverTimestamp(),
    };
    if (Object.keys(cleanTextAnswers).length > 0) {
      payload.textAnswers = cleanTextAnswers;
    }
    if (attempt.studentInfo && Object.keys(attempt.studentInfo).length > 0) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(attempt.studentInfo).slice(0, 10)) {
        if (v !== undefined && v !== null && String(v).trim()) {
          cleaned[k.slice(0, 40)] = sanitizeText(String(v), 160);
        }
      }
      if (Object.keys(cleaned).length > 0) {
        payload.studentInfo = cleaned;
      }
    }
    await setDoc(doc(db, 'exams', attempt.examId, 'attempts', attempt.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exams/${attempt.examId}/attempts/${attempt.id}`);
  }
}

export async function gradeExamAttemptDoc(attempt: ExamAttempt): Promise<void> {
  try {
    const cleanManual: Record<string, number> = {};
    for (const [k, v] of Object.entries(attempt.manualScores ?? {})) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100) {
        cleanManual[k.slice(0, 64)] = Math.round(v * 100) / 100;
      }
    }
    const payload: Record<string, unknown> = {
      manualScores: cleanManual,
      pendingManualCount: Math.max(0, attempt.pendingManualCount ?? 0),
      correctCount: attempt.correctCount,
      wrongCount: attempt.wrongCount,
      score: attempt.score,
      status: attempt.status,
      teacherFeedback: sanitizeText(attempt.teacherFeedback ?? '', FIELD_LIMITS.feedbackMax),
    };
    await updateDoc(doc(db, 'exams', attempt.examId, 'attempts', attempt.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exams/${attempt.examId}/attempts/${attempt.id}`);
  }
}

export async function saveQuestionBankDoc(item: QuestionBankItem): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      teacherId: item.teacherId,
      subject: sanitizeText(item.subject, FIELD_LIMITS.subjectMax),
      topic: sanitizeText(item.topic, 120),
      difficulty: item.difficulty,
      stem: sanitizeText(item.stem, FIELD_LIMITS.questionStemMax),
      options: item.options.slice(0, 6),
      correctIndex: item.correctIndex,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.explanation) {
      payload.explanation = sanitizeText(item.explanation, 2000);
    }
    await setDoc(doc(db, 'questionBank', item.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `questionBank/${item.id}`);
  }
}

export async function deleteQuestionBankDoc(questionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'questionBank', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `questionBank/${questionId}`);
  }
}

export async function deleteExamDoc(examId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'exams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `exams/${examId}`);
  }
}

export async function deleteAssignmentDoc(assignmentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'assignments', assignmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `assignments/${assignmentId}`);
  }
}
