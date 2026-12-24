import {
  BookOpen,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { TEACHER_AVATAR, type WorkspaceState } from '../../data/seedData';
import type {
  Assignment,
  Classroom,
  ClassStudent,
  Exam,
  ExamAttempt,
  QuestionBankItem,
  RubricCriterion,
  TeacherTab,
  UserProfile,
} from '../../types';
import { HolidayLightsBar } from '../FestiveDecor';
import { SafeImage } from '../SafeImage';
import { ScoreHistogram } from '../ScoreHistogram';
import { TeacherAssignments } from './TeacherAssignments';
import { TeacherClasses } from './TeacherClasses';
import { TeacherExams } from './TeacherExams';
import { TeacherQuestionBank } from './TeacherQuestionBank';

interface TeacherWorkspaceProps {
  profile: UserProfile;
  isDemo: boolean;
  data: WorkspaceState;
  onSwitchToStudent: () => void;
  onGoHome: () => void;
  onSignOut: () => void;
  onCreateClassroom: (cls: Classroom) => void;
  onDeleteClassroom: (classId: string) => void;
  onAddStudents: (classId: string, newStudents: ClassStudent[]) => void;
  onRemoveStudent: (classId: string, studentId: string) => void;
  onCreateAssignment: (item: Assignment) => void;
  onDeleteAssignment: (assignmentId: string) => void;
  onGradeSubmission: (submissionId: string, score: number, feedback: string, rubricScores?: RubricCriterion[]) => void;
  onCreateExam: (exam: Exam) => Promise<void> | void;
  onDeleteExam: (examId: string) => void;
  onGradeAttempt: (attempt: ExamAttempt) => Promise<void> | void;
  onPreviewExam: (examId: string) => void;
  onAddQuestion: (item: QuestionBankItem) => void;
  onDeleteQuestion: (id: string) => void;
}

const NAV_ITEMS: { id: TeacherTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'classes', label: 'Lớp học', icon: Users },
  { id: 'assignments', label: 'Bài tập', icon: FileText },
  { id: 'exams', label: 'Đề thi online', icon: ClipboardCheck },
  { id: 'bank', label: 'Ngân hàng câu hỏi', icon: BookOpen },
];

export function TeacherWorkspace({
  profile,
  isDemo,
  data,
  onSwitchToStudent,
  onGoHome,
  onSignOut,
  onCreateClassroom,
  onDeleteClassroom,
  onAddStudents,
  onRemoveStudent,
  onCreateAssignment,
  onDeleteAssignment,
  onGradeSubmission,
  onCreateExam,
  onDeleteExam,
  onGradeAttempt,
  onPreviewExam,
  onAddQuestion,
  onDeleteQuestion,
}: TeacherWorkspaceProps) {
  const [tab, setTab] = useState<TeacherTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createExamSignal, setCreateExamSignal] = useState(0);

  const pendingSubs = data.submissions.filter((s) => s.status === 'submitted');
  const activeTabLabel = NAV_ITEMS.find((n) => n.id === tab)?.label ?? 'Tổng quan';

  const selectTab = (next: TeacherTab) => {
    setCreateExamSignal(0);
    setTab(next);
    setMobileMenuOpen(false);
  };

  const openQuickExamCreate = () => {
    setCreateExamSignal((n) => n + 1);
    setTab('exams');
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center justify-between border-b border-pine-100">
        <button
          type="button"
          onClick={onGoHome}
          className="text-lg font-bold tracking-tight text-pine-800 whitespace-nowrap"
        >
          GiaoBài
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng menu"
          className="lg:hidden p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Menu giáo viên">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="flex items-center gap-3">
          <SafeImage
            src={profile.avatarUrl || TEACHER_AVATAR}
            alt={profile.displayName}
            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            fallbackLabel={profile.displayName}
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{profile.displayName}</p>
            <p className="text-xs text-slate-500 truncate">
              {isDemo ? 'Giáo viên (Cục bộ)' : 'Giáo viên'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSwitchToStudent}
          className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
        >
          Chuyển sang góc nhìn Học sinh
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Thoát
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#faf8f4] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 bg-white border-r border-pine-100 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-pine-100">
          <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Mở menu điều hướng"
                className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-sm text-slate-500 truncate">
                <span>Giáo viên</span>
                <span className="mx-2 text-gold-500">/</span>
                <span className="font-medium text-pine-900">{activeTabLabel}</span>
              </div>
            </div>

            {tab !== 'exams' && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openQuickExamCreate}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-cranberry-600 hover:bg-cranberry-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Tạo đề nhanh
                </button>
              </div>
            )}
          </div>
          <HolidayLightsBar />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {tab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Xin chào, {profile.displayName}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Tổng quan tình hình lớp học, bài tập chờ chấm và kết quả kiểm tra gần đây.
                </p>
              </div>

              {/* KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Lớp đang quản lý</p>
                  <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
                    {data.classrooms.length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Tổng số học sinh</p>
                  <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
                    {data.students.length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Đề thi đã phát hành</p>
                  <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
                    {data.exams.length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Bài tập chờ chấm</p>
                  <p className="text-3xl font-bold font-mono text-amber-700 mt-2 tabular-nums">
                    {pendingSubs.length}
                  </p>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Bài nộp chờ chấm</h2>
                    <button
                      type="button"
                      onClick={() => selectTab('assignments')}
                      className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                    >
                      Xem tất cả
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {pendingSubs.length === 0 ? (
                      <p className="p-8 text-sm text-center text-slate-500">
                        Chưa có bài nộp nào chờ chấm.
                      </p>
                    ) : (
                      pendingSubs.slice(0, 5).map((sub) => {
                        const asg = data.assignments.find((a) => a.id === sub.assignmentId);
                        return (
                          <div key={sub.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">{sub.studentName}</p>
                              <p className="text-xs text-slate-500 truncate">
                                {asg?.title ?? 'Bài tập'} · {asg?.classroomName ?? ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => selectTab('assignments')}
                              className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap shrink-0"
                            >
                              Chấm ngay
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <ScoreHistogram
                    scores={data.attempts.map((a) => a.score)}
                    title="Phổ điểm tổng hợp các đề thi"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'classes' && (
            <TeacherClasses
              classrooms={data.classrooms}
              students={data.students}
              teacherId={profile.uid}
              onCreateClassroom={onCreateClassroom}
              onDeleteClassroom={onDeleteClassroom}
              onAddStudents={onAddStudents}
              onRemoveStudent={onRemoveStudent}
            />
          )}

          {tab === 'assignments' && (
            <TeacherAssignments
              classrooms={data.classrooms}
              assignments={data.assignments}
              submissions={data.submissions}
              teacherId={profile.uid}
              onCreateAssignment={onCreateAssignment}
              onDeleteAssignment={onDeleteAssignment}
              onGradeSubmission={onGradeSubmission}
            />
          )}

          {tab === 'exams' && (
            <TeacherExams
              classrooms={data.classrooms}
              exams={data.exams}
              attempts={data.attempts}
              teacherId={profile.uid}
              isDemo={isDemo}
              createSignal={createExamSignal}
              onCreateExam={onCreateExam}
              onDeleteExam={onDeleteExam}
              onGradeAttempt={onGradeAttempt}
              onPreviewExam={onPreviewExam}
            />
          )}

          {tab === 'bank' && (
            <TeacherQuestionBank
              items={data.questionBank}
              teacherId={profile.uid}
              onAddQuestion={onAddQuestion}
              onDeleteQuestion={onDeleteQuestion}
            />
          )}
        </main>
      </div>
    </div>
  );
}
