import { ClipboardCheck, FileText, History, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { STUDENT_AVATAR, type WorkspaceState } from '../../data/seedData';
import type { StudentTab, Submission, UserProfile } from '../../types';
import { formatDuration } from '../../utils/grading';
import { HolidayLightsBar } from '../FestiveDecor';
import { SafeImage } from '../SafeImage';

interface StudentWorkspaceProps {
  profile: UserProfile;
  isDemo: boolean;
  data: WorkspaceState;
  onStartExam: (examId: string) => void;
  onSubmitAssignment: (submission: Submission) => void;
  onSwitchToTeacher: () => void;
  onGoHome: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: StudentTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Trang học tập', icon: LayoutDashboard },
  { id: 'exams', label: 'Đề thi của tôi', icon: ClipboardCheck },
  { id: 'assignments', label: 'Bài tập được giao', icon: FileText },
  { id: 'results', label: 'Kết quả & điểm số', icon: History },
];

export function StudentWorkspace({
  profile,
  isDemo,
  data,
  onStartExam,
  onSubmitAssignment,
  onSwitchToTeacher,
  onGoHome,
  onSignOut,
}: StudentWorkspaceProps) {
  const [tab, setTab] = useState<StudentTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const [activeAsgId, setActiveAsgId] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [attachmentLabel, setAttachmentLabel] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const publishedExams = data.exams.filter((e) => e.status === 'published');
  const publishedAssignments = data.assignments.filter((a) => a.status === 'published');
  const myAttempts = data.attempts.filter(
    (a) => a.studentUid === profile.uid || a.studentName === profile.displayName,
  );
  const mySubmissions = data.submissions.filter(
    (s) => s.studentUid === profile.uid || s.studentName === profile.displayName,
  );

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    const found = publishedExams.find((ex) => ex.examCode.toUpperCase() === clean);
    if (!found) {
      setJoinError(
        publishedExams.length > 0
          ? `Không tìm thấy đề thi với mã "${clean}". Mã hiện có: ${publishedExams.map((x) => x.examCode).join(', ')}`
          : 'Hiện chưa có đề thi nào được phát hành.',
      );
      return;
    }
    setJoinError(null);
    onStartExam(found.id);
  };

  const handleSubmitHomework = (e: React.FormEvent, assignmentId: string, teacherId: string) => {
    e.preventDefault();
    if (!content.trim()) {
      setSubmitError('Vui lòng nhập nội dung bài làm trước khi nộp.');
      return;
    }
    const now = new Date().toISOString();
    onSubmitAssignment({
      id: `sub-${Date.now()}`,
      assignmentId,
      teacherId,
      studentUid: profile.uid,
      studentName: profile.displayName,
      studentCode: '',
      content: content.trim(),
      attachmentLabel: attachmentLabel.trim() || undefined,
      status: 'submitted',
      submittedAt: now,
      updatedAt: now,
    });
    setContent('');
    setAttachmentLabel('');
    setSubmitError(null);
    setActiveAsgId(null);
  };

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center justify-between border-b border-pine-100">
        <button type="button" onClick={onGoHome} className="text-lg font-bold tracking-tight text-pine-800">
          GiaoBài
        </button>
        <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Đóng menu" className="lg:hidden p-1.5 text-slate-500 rounded-lg">
          <X className="w-4 h-4" />
        </button>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Menu học sinh">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => { setTab(item.id); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === item.id ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
            src={profile.avatarUrl || STUDENT_AVATAR}
            alt={profile.displayName}
            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            fallbackLabel={profile.displayName}
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{profile.displayName}</p>
            <p className="text-xs text-slate-500 truncate">{isDemo ? 'Học sinh (Cục bộ)' : 'Học sinh'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSwitchToTeacher}
          className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
        >
          Chuyển sang góc nhìn Giáo viên
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Thoát
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#faf8f4] flex">
      <aside className="hidden lg:block w-60 bg-white border-r border-pine-100 shrink-0 sticky top-0 h-screen">
        {sidebar}
      </aside>
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-pine-100 z-10">{sidebar}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-pine-100">
          <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Mở menu" className="lg:hidden p-2 text-slate-600 rounded-lg">
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-sm text-slate-500 truncate">
                <span>Học sinh</span>
                <span className="mx-2 text-gold-500">/</span>
                <span className="font-medium text-pine-900">
                  {NAV_ITEMS.find((i) => i.id === tab)?.label}
                </span>
              </div>
            </div>
          </div>
          <HolidayLightsBar />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-8">
          {(tab === 'dashboard' || tab === 'exams') && (
            <>
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <h1 className="text-xl font-bold text-slate-900 mb-1">
                  Vào phòng thi bằng mã đề
                </h1>
                <p className="text-sm text-slate-500 mb-4">
                  Nhập mã 6 ký tự do giáo viên cung cấp để mở đề thi ngay.
                </p>
                <form onSubmit={handleJoinByCode} className="flex flex-col sm:flex-row gap-3 max-w-md">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Nhập mã đề thi..."
                    aria-label="Mã đề thi"
                    className="flex-1 px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                  >
                    Vào làm bài
                  </button>
                </form>
                {joinError && <p role="alert" className="text-xs text-red-600 mt-2">{joinError}</p>}
              </section>

              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-base font-semibold text-slate-900">Đề thi đang mở</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {publishedExams.length === 0 ? (
                    <p className="p-8 text-sm text-center text-slate-500">
                      Chưa có đề thi nào được phát hành.
                    </p>
                  ) : (
                    publishedExams.map((exam) => (
                      <div key={exam.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-sm text-slate-900">{exam.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                            {exam.subject && (
                              <>
                                <span>{exam.subject}</span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            {exam.classroomName && (
                              <>
                                <span>{exam.classroomName}</span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="tabular-nums">{exam.questionCount} câu</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{exam.durationMinutes} phút</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-blue-700">Mã {exam.examCode}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onStartExam(exam.id)}
                          className="self-start sm:self-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                        >
                          Bắt đầu làm bài
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          {(tab === 'dashboard' || tab === 'assignments') && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Bài tập về nhà</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {publishedAssignments.length === 0 ? (
                  <p className="p-8 text-sm text-center text-slate-500">
                    Chưa có bài tập nào được giao.
                  </p>
                ) : (
                  publishedAssignments.map((asg) => {
                  const sub = mySubmissions.find((s) => s.assignmentId === asg.id);
                  const isOpen = activeAsgId === asg.id;
                  return (
                    <div key={asg.id} className="p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900">{asg.title}</p>
                          <p className="text-xs text-slate-500 mt-1">
                            {asg.classroomName} · Hạn nộp {asg.dueDate} · Thang {asg.maxScore} điểm
                          </p>
                          <p className="text-sm text-slate-600 mt-2 leading-relaxed">{asg.description}</p>
                        </div>
                        <div className="shrink-0 flex items-center gap-3">
                          {sub ? (
                            <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                              {sub.status === 'graded'
                                ? `✓ Đã chấm: ${sub.score?.toFixed(2)} đ`
                                : '✓ Đã nộp bài'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveAsgId(isOpen ? null : asg.id)}
                              className="px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                            >
                              {isOpen ? 'Đóng' : 'Nộp bài'}
                            </button>
                          )}
                        </div>
                      </div>

                      {sub && sub.feedback && (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs text-emerald-900">
                          <span className="font-semibold">Nhận xét của giáo viên:</span> {sub.feedback}
                        </div>
                      )}

                      {isOpen && !sub && (
                        <form
                          onSubmit={(e) => handleSubmitHomework(e, asg.id, asg.teacherId)}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
                        >
                          <label className="block text-sm">
                            <span className="font-medium text-slate-700 block mb-1">Lời giải / Nội dung nộp</span>
                            <textarea
                              rows={4}
                              value={content}
                              onChange={(e) => setContent(e.target.value)}
                              placeholder="Trình bày lời giải của bạn..."
                              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                            />
                          </label>
                          {asg.allowAttachmentNote && (
                            <label className="block text-sm">
                              <span className="font-medium text-slate-700 block mb-1">Tên tệp / Liên kết ảnh bài làm (tùy chọn)</span>
                              <input
                                type="text"
                                value={attachmentLabel}
                                onChange={(e) => setAttachmentLabel(e.target.value)}
                                placeholder="VD: bai_giai_trang_18.jpg"
                                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                              />
                            </label>
                          )}
                          {submitError && <p role="alert" className="text-xs text-red-600">{submitError}</p>}
                          <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg">
                            Gửi bài làm
                          </button>
                        </form>
                      )}
                    </div>
                  );
                  })
                )}
              </div>
            </section>
          )}

          {tab === 'results' && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Lịch sử làm đề thi</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="py-3 px-5">Đề thi</th>
                      <th className="py-3 px-4 text-right">Đúng/Tổng</th>
                      <th className="py-3 px-4 text-right">Thời gian</th>
                      <th className="py-3 px-5 text-right">Điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myAttempts.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                          Bạn chưa hoàn thành bài kiểm tra nào.
                        </td>
                      </tr>
                    ) : (
                      myAttempts.map((att) => {
                        const exam = data.exams.find((e) => e.id === att.examId);
                        return (
                          <tr key={att.id}>
                            <td className="py-3 px-5 font-medium text-slate-900">{exam?.title ?? att.examId}</td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{att.correctCount}/{att.totalQuestions}</td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatDuration(att.durationSeconds)}</td>
                            <td className="py-3 px-5 text-right font-mono font-bold text-blue-700 tabular-nums">{att.score.toFixed(2)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
