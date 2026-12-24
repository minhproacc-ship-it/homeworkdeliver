import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { ExamEntryGate, type GuestStudentEntry } from './components/student/ExamEntryGate';
import { ExamPlayer } from './components/student/ExamPlayer';
import { StudentWorkspace } from './components/student/StudentWorkspace';
import { TeacherWorkspace } from './components/teacher/TeacherWorkspace';
import {
  createEmptyWorkspace,
  STUDENT_AVATAR,
  TEACHER_AVATAR,
  type WorkspaceState,
} from './data/seedData';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  deleteAssignmentDoc,
  deleteClassroomDoc,
  deleteExamDoc,
  deleteQuestionBankDoc,
  fetchOrCreateUserProfile,
  fetchPublicExamById,
  loadTeacherWorkspace,
  saveAssignmentDoc,
  saveClassroom,
  saveClassStudent,
  saveExamAttemptDoc,
  gradeExamAttemptDoc,
  saveExamDoc,
  saveQuestionBankDoc,
  saveSubmissionGrade,
  updateUserRole,
} from './services/firestoreService';
import type {
  AppScreen,
  Assignment,
  Classroom,
  ClassStudent,
  Exam,
  ExamAttempt,
  QuestionBankItem,
  RubricCriterion,
  Submission,
  UserProfile,
  UserRole,
} from './types';
import { extractExamIdFromSearch } from './utils/examLink';

const DEMO_STORAGE_KEY = 'giaobai_workspace_v2';
const DEMO_SCREEN_KEY = 'giaobai_screen_v2';

function loadLocalWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.classrooms) && Array.isArray(parsed.exams)) {
        return parsed;
      }
    }
  } catch {
    // Corrupted localStorage falls back cleanly to blank workspace
  }
  return createEmptyWorkspace();
}

function makeDemoProfile(role: UserRole): UserProfile {
  const now = new Date().toISOString();
  return role === 'teacher'
    ? {
        uid: 'local-teacher',
        displayName: 'Giáo viên',
        email: '',
        role: 'teacher',
        schoolName: '',
        avatarUrl: TEACHER_AVATAR,
        createdAt: now,
        updatedAt: now,
      }
    : {
        uid: 'local-student',
        displayName: 'Học sinh',
        email: '',
        role: 'student',
        schoolName: '',
        avatarUrl: STUDENT_AVATAR,
        createdAt: now,
        updatedAt: now,
      };
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'teacher';
    try {
      const saved = localStorage.getItem(DEMO_SCREEN_KEY);
      if (saved === 'teacher' || saved === 'student') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'landing';
  });

  const [workspace, setWorkspace] = useState<WorkspaceState>(loadLocalWorkspace);
  const [profile, setProfile] = useState<UserProfile>(() =>
    screen === 'student' ? makeDemoProfile('student') : makeDemoProfile('teacher'),
  );
  const [isDemo, setIsDemo] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeExamId, setActiveExamId] = useState<string | null>(() =>
    extractExamIdFromSearch(window.location.search),
  );
  const [sharedExam, setSharedExam] = useState<Exam | null>(null);
  const [sharedExamFromCloud, setSharedExamFromCloud] = useState(false);
  const [sharedExamLoading, setSharedExamLoading] = useState(false);
  const [sharedExamError, setSharedExamError] = useState<string | null>(null);
  const [guestEntry, setGuestEntry] = useState<GuestStudentEntry | null>(null);
  const [bypassEntryGate, setBypassEntryGate] = useState(false);

  // Startup connection check (non-blocking)
  useEffect(() => {
    void testConnection();
  }, []);

  // Resolve shared exam link (?exam=<id>) from local workspace or Firestore
  useEffect(() => {
    const linkExamId = extractExamIdFromSearch(window.location.search);
    if (!linkExamId) return;
    if (sharedExam?.id === linkExamId) return;
    const localFound = workspace.exams.find((e) => e.id === linkExamId);
    if (localFound) {
      setSharedExam(localFound);
      setSharedExamError(null);
      return;
    }
    let cancelled = false;
    setSharedExamLoading(true);
    setSharedExamError(null);
    void fetchPublicExamById(linkExamId).then((fetched) => {
      if (cancelled) return;
      if (fetched) {
        setSharedExam(fetched);
        setSharedExamFromCloud(true);
      } else {
        setSharedExamError('Không tìm thấy đề thi hoặc đề thi đã ngừng nhận bài.');
      }
      setSharedExamLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activeExamId, sharedExam?.id, workspace.exams]);

  // Persist demo workspace locally across reloads
  useEffect(() => {
    if (!isDemo) return;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Quota or privacy mode
    }
  }, [workspace, isDemo]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      try {
        const fetched = await fetchOrCreateUserProfile(
          user.uid,
          user.displayName || 'Giáo viên',
          user.email || '',
          'teacher',
        );
        setProfile({
          ...fetched,
          avatarUrl: user.photoURL || (fetched.role === 'teacher' ? TEACHER_AVATAR : STUDENT_AVATAR),
        });
        setIsDemo(false);
        const cloud = await loadTeacherWorkspace(user.uid);
        if (cloud.classrooms.length > 0 || cloud.exams.length > 0 || cloud.assignments.length > 0) {
          setWorkspace(cloud);
        }
      } catch (err) {
        console.error('Failed loading Firebase session:', err);
      }
    });
    return unsub;
  }, []);

  const persistScreen = (next: AppScreen) => {
    setScreen(next);
    try {
      if (next === 'landing') localStorage.removeItem(DEMO_SCREEN_KEY);
      else localStorage.setItem(DEMO_SCREEN_KEY, next);
    } catch {
      // Ignore
    }
  };

  const handleGoogleLogin = async (role: UserRole) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      const userProfile = await fetchOrCreateUserProfile(
        user.uid,
        user.displayName || 'Người dùng',
        user.email || '',
        role,
      );
      if (userProfile.role !== role) {
        await updateUserRole(user.uid, role, userProfile.displayName);
      }
      setProfile({
        ...userProfile,
        role,
        avatarUrl: user.photoURL || (role === 'teacher' ? TEACHER_AVATAR : STUDENT_AVATAR),
      });
      setIsDemo(false);
      const cloud = await loadTeacherWorkspace(user.uid);
      if (cloud.classrooms.length > 0 || cloud.exams.length > 0 || cloud.assignments.length > 0) {
        setWorkspace(cloud);
      } else {
        setWorkspace(createEmptyWorkspace());
      }
      setAuthModalOpen(false);
      if (!activeExamId) persistScreen(role);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? 'Không thể mở cửa sổ đăng nhập Google. Bạn có thể chọn "Tiếp tục cục bộ" để bắt đầu ngay.'
          : 'Đăng nhập không thành công.',
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterDemo = (role: UserRole) => {
    setIsDemo(true);
    setProfile(makeDemoProfile(role));
    setAuthModalOpen(false);
    setActiveExamId(null);
    setGuestEntry(null);
    setBypassEntryGate(false);
    persistScreen(role);
  };

  const handleSignOut = async () => {
    if (!isDemo) {
      try {
        await signOut(auth);
      } catch {
        // Ignore
      }
    }
    setIsDemo(true);
    setProfile(makeDemoProfile('teacher'));
    setActiveExamId(null);
    persistScreen('landing');
  };

  // --- CRUD Handlers ---
  const handleCreateClassroom = (cls: Classroom) => {
    setWorkspace((prev) => ({ ...prev, classrooms: [cls, ...prev.classrooms] }));
    if (!isDemo) void saveClassroom(cls);
  };

  const handleDeleteClassroom = (classId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      classrooms: prev.classrooms.filter((c) => c.id !== classId),
      students: prev.students.filter((s) => s.classroomId !== classId),
    }));
    if (!isDemo) void deleteClassroomDoc(classId);
  };

  const handleAddStudents = (classId: string, newStudents: ClassStudent[]) => {
    setWorkspace((prev) => {
      const merged = [...prev.students, ...newStudents];
      const count = merged.filter((s) => s.classroomId === classId).length;
      if (!isDemo) {
        for (const st of newStudents) void saveClassStudent(st, count);
      }
      return {
        ...prev,
        students: merged,
        classrooms: prev.classrooms.map((c) => (c.id === classId ? { ...c, studentCount: count } : c)),
      };
    });
  };

  const handleRemoveStudent = (classId: string, studentId: string) => {
    setWorkspace((prev) => {
      const nextStudents = prev.students.filter((s) => s.id !== studentId);
      const count = nextStudents.filter((s) => s.classroomId === classId).length;
      return {
        ...prev,
        students: nextStudents,
        classrooms: prev.classrooms.map((c) => (c.id === classId ? { ...c, studentCount: count } : c)),
      };
    });
  };

  const handleCreateAssignment = (item: Assignment) => {
    setWorkspace((prev) => ({ ...prev, assignments: [item, ...prev.assignments] }));
    if (!isDemo) void saveAssignmentDoc(item);
  };

  const handleDeleteAssignment = (assignmentId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== assignmentId),
      submissions: prev.submissions.filter((s) => s.assignmentId !== assignmentId),
    }));
    if (!isDemo) void deleteAssignmentDoc(assignmentId);
  };

  const handleGradeSubmission = (
    submissionId: string,
    score: number,
    feedback: string,
    rubricScores?: RubricCriterion[],
  ) => {
    const now = new Date().toISOString();
    setWorkspace((prev) => {
      const target = prev.submissions.find((s) => s.id === submissionId);
      const nextSubmissions = prev.submissions.map((s) =>
        s.id === submissionId
          ? { ...s, status: 'graded' as const, score, feedback, rubricScores, gradedAt: now, updatedAt: now }
          : s,
      );
      if (target) {
        const gradedCount = nextSubmissions.filter(
          (s) => s.assignmentId === target.assignmentId && s.status === 'graded',
        ).length;
        if (!isDemo) {
          void saveSubmissionGrade(target.assignmentId, submissionId, score, feedback, gradedCount);
        }
        return {
          ...prev,
          submissions: nextSubmissions,
          assignments: prev.assignments.map((a) =>
            a.id === target.assignmentId ? { ...a, gradedCount } : a,
          ),
        };
      }
      return { ...prev, submissions: nextSubmissions };
    });
  };

  const handleSubmitAssignment = (submission: Submission) => {
    setWorkspace((prev) => ({
      ...prev,
      submissions: [submission, ...prev.submissions],
      assignments: prev.assignments.map((a) =>
        a.id === submission.assignmentId
          ? { ...a, submissionCount: a.submissionCount + 1 }
          : a,
      ),
    }));
  };

  const handleCreateExam = async (exam: Exam) => {
    if (!isDemo) {
      await saveExamDoc(exam);
    }
    setWorkspace((prev) => ({ ...prev, exams: [exam, ...prev.exams] }));
  };

  const handleDeleteExam = (examId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== examId),
      attempts: prev.attempts.filter((a) => a.examId !== examId),
    }));
    if (!isDemo) void deleteExamDoc(examId);
  };

  const handleExitExam = () => {
    setActiveExamId(null);
    setGuestEntry(null);
    setBypassEntryGate(false);
    setSharedExam(null);
    setSharedExamFromCloud(false);
    setSharedExamError(null);
    if (extractExamIdFromSearch(window.location.search)) {
      const url = new URL(window.location.href);
      url.searchParams.delete('exam');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  const handleSubmitAttempt = (attempt: ExamAttempt) => {
    setWorkspace((prev) => ({
      ...prev,
      attempts: [attempt, ...prev.attempts],
      exams: prev.exams.map((e) =>
        e.id === attempt.examId ? { ...e, attemptCount: e.attemptCount + 1 } : e,
      ),
    }));
    if (!isDemo || sharedExamFromCloud) {
      void saveExamAttemptDoc(attempt);
    }
  };

  const handleGradeAttempt = async (updated: ExamAttempt) => {
    if (!isDemo) {
      await gradeExamAttemptDoc(updated);
    }
    setWorkspace((prev) => ({
      ...prev,
      attempts: prev.attempts.map((a) => (a.id === updated.id ? updated : a)),
    }));
  };

  const handleAddQuestion = (item: QuestionBankItem) => {
    setWorkspace((prev) => ({ ...prev, questionBank: [item, ...prev.questionBank] }));
    if (!isDemo) void saveQuestionBankDoc(item);
  };

  const handleDeleteQuestion = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      questionBank: prev.questionBank.filter((q) => q.id !== id),
    }));
    if (!isDemo) void deleteQuestionBankDoc(id);
  };

  const activeExam = activeExamId
    ? (workspace.exams.find((e) => e.id === activeExamId) ??
      (sharedExam?.id === activeExamId ? sharedExam : null))
    : null;
  const needsStudentInfo = Boolean(activeExam && !bypassEntryGate && !guestEntry);

  return (
    <ErrorBoundary>
      {sharedExamLoading ? (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2 max-w-sm w-full">
            <p className="text-sm font-semibold text-slate-900">Đang tải đề thi...</p>
            <p className="text-xs text-slate-500">Vui lòng chờ trong giây lát.</p>
          </div>
        </div>
      ) : activeExamId && sharedExamError && !activeExam ? (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4 max-w-md w-full">
            <h1 className="text-lg font-semibold text-slate-900">Không thể mở đề thi</h1>
            <p className="text-sm text-slate-600">{sharedExamError}</p>
            <button
              type="button"
              onClick={handleExitExam}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      ) : activeExam && needsStudentInfo ? (
        <ExamEntryGate
          exam={activeExam}
          isSignedIn={!isDemo}
          accountLabel={profile.email || profile.displayName}
          onConfirm={(entry) => setGuestEntry(entry)}
          onOpenGoogleLogin={() => setAuthModalOpen(true)}
          onExit={handleExitExam}
        />
      ) : activeExam ? (
        <ExamPlayer
          exam={activeExam}
          profile={profile}
          isSignedIn={!isDemo}
          guestEntry={guestEntry}
          onExit={handleExitExam}
          onSubmitAttempt={handleSubmitAttempt}
        />
      ) : screen === 'teacher' ? (
        <TeacherWorkspace
          profile={profile}
          isDemo={isDemo}
          data={workspace}
          onSwitchToStudent={() => {
            if (isDemo) setProfile(makeDemoProfile('student'));
            persistScreen('student');
          }}
          onGoHome={() => persistScreen('landing')}
          onSignOut={handleSignOut}
          onCreateClassroom={handleCreateClassroom}
          onDeleteClassroom={handleDeleteClassroom}
          onAddStudents={handleAddStudents}
          onRemoveStudent={handleRemoveStudent}
          onCreateAssignment={handleCreateAssignment}
          onDeleteAssignment={handleDeleteAssignment}
          onGradeSubmission={handleGradeSubmission}
          onCreateExam={handleCreateExam}
          onDeleteExam={handleDeleteExam}
          onGradeAttempt={handleGradeAttempt}
          onPreviewExam={(id) => {
            setGuestEntry(null);
            setBypassEntryGate(true);
            setActiveExamId(id);
          }}
          onAddQuestion={handleAddQuestion}
          onDeleteQuestion={handleDeleteQuestion}
        />
      ) : screen === 'student' ? (
        <StudentWorkspace
          profile={profile}
          isDemo={isDemo}
          data={workspace}
          onStartExam={(id) => {
            setGuestEntry(null);
            setBypassEntryGate(false);
            setActiveExamId(id);
          }}
          onSubmitAssignment={handleSubmitAssignment}
          onSwitchToTeacher={() => {
            if (isDemo) setProfile(makeDemoProfile('teacher'));
            persistScreen('teacher');
          }}
          onGoHome={() => persistScreen('landing')}
          onSignOut={handleSignOut}
        />
      ) : (
        <LandingPage
          onOpenAuth={() => setAuthModalOpen(true)}
          onStartTeacher={() => handleEnterDemo('teacher')}
          onStartStudent={() => handleEnterDemo('student')}
        />
      )}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
        onEnterDemo={handleEnterDemo}
        loading={authLoading}
        error={authError}
      />
    </ErrorBoundary>
  );
}
