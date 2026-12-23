import { FileText, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Assignment, Classroom, RubricCriterion, Submission } from '../../types';
import { computeRubricTotal } from '../../utils/grading';
import { validateAssignmentInput } from '../../utils/validation';

interface TeacherAssignmentsProps {
  classrooms: Classroom[];
  assignments: Assignment[];
  submissions: Submission[];
  teacherId: string;
  onCreateAssignment: (item: Assignment) => void;
  onDeleteAssignment: (assignmentId: string) => void;
  onGradeSubmission: (submissionId: string, score: number, feedback: string, rubricScores?: RubricCriterion[]) => void;
}

const DEFAULT_RUBRIC = (): RubricCriterion[] => [
  { id: 'r1', label: 'Phương pháp giải', maxPoints: 4, awardedPoints: 0 },
  { id: 'r2', label: 'Tính toán chính xác', maxPoints: 4, awardedPoints: 0 },
  { id: 'r3', label: 'Trình bày & kết luận', maxPoints: 2, awardedPoints: 0 },
];

export function TeacherAssignments({
  classrooms,
  assignments,
  submissions,
  teacherId,
  onCreateAssignment,
  onDeleteAssignment,
  onGradeSubmission,
}: TeacherAssignmentsProps) {
  const [selectedId, setSelectedId] = useState<string>(assignments[0]?.id ?? '');
  const [subFilter, setSubFilter] = useState<'all' | 'submitted' | 'graded'>('all');
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id ?? '');
  const [dueDate, setDueDate] = useState('');
  const [maxScore, setMaxScore] = useState('10');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [gradingSubId, setGradingSubId] = useState<string | null>(null);
  const [rubric, setRubric] = useState<RubricCriterion[]>(DEFAULT_RUBRIC());
  const [manualScore, setManualScore] = useState('');
  const [useRubric, setUseRubric] = useState(false);
  const [feedback, setFeedback] = useState('');

  const activeAssignment = assignments.find((a) => a.id === selectedId) ?? assignments[0] ?? null;
  const activeSubs = activeAssignment
    ? submissions
        .filter((s) => s.assignmentId === activeAssignment.id)
        .filter((s) => (subFilter === 'all' ? true : s.status === subFilter))
    : [];

  const gradingSub = submissions.find((s) => s.id === gradingSubId) ?? null;

  const openGrading = (sub: Submission) => {
    setGradingSubId(sub.id);
    if (sub.rubricScores && sub.rubricScores.length > 0) {
      setRubric(sub.rubricScores.map((r) => ({ ...r })));
      setUseRubric(true);
    } else {
      setRubric(DEFAULT_RUBRIC());
      setUseRubric(true);
    }
    setManualScore(sub.score !== undefined ? String(sub.score) : '');
    setFeedback(sub.feedback ?? '');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const numericMax = Number(maxScore);
    const targetClassId = classroomId || classrooms[0]?.id || '';
    const err = validateAssignmentInput({
      title,
      classroomId: targetClassId,
      dueDate,
      maxScore: numericMax,
    });
    if (err) {
      setFormError(err);
      return;
    }
    const cls = classrooms.find((c) => c.id === targetClassId);
    const now = new Date().toISOString();
    const created: Assignment = {
      id: `asg-${Date.now()}`,
      teacherId,
      classroomId: targetClassId,
      classroomName: cls?.name ?? 'Lớp học',
      title: title.trim(),
      description: description.trim() || 'Học sinh trình bày rõ ràng các bước giải và nộp đúng hạn.',
      dueDate,
      maxScore: numericMax,
      status: 'published',
      allowAttachmentNote: true,
      submissionCount: 0,
      gradedCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    onCreateAssignment(created);
    setSelectedId(created.id);
    setTitle('');
    setDescription('');
    setFormError(null);
    setShowCreate(false);
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub || !activeAssignment) return;
    const finalScore = useRubric
      ? computeRubricTotal(rubric, activeAssignment.maxScore)
      : Math.min(activeAssignment.maxScore, Math.max(0, Number(manualScore) || 0));
    onGradeSubmission(gradingSub.id, finalScore, feedback.trim(), useRubric ? rubric : undefined);
    setGradingSubId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bài tập về nhà</h1>
          <p className="text-sm text-slate-500 mt-1">
            Giao bài tự luận cho từng lớp, chấm điểm bằng bảng tiêu chí và gửi nhận xét cho học sinh.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 self-start sm:self-center px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Giao bài mới
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Tạo bài tập mới</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-slate-700 block mb-1">Tiêu đề bài tập</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Giải phương trình mũ và logarit"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700 block mb-1">Lớp áp dụng</span>
              <select
                value={classroomId || classrooms[0]?.id || ''}
                onChange={(e) => setClassroomId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none"
              >
                {classrooms.length === 0 ? (
                  <option value="">Chưa có lớp học</option>
                ) : (
                  classrooms.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))
                )}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium text-slate-700 block mb-1">Hạn nộp</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-slate-700 block mb-1">Thang điểm</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxScore}
                  onChange={(e) => setMaxScore(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:border-blue-600 outline-none"
                />
              </label>
            </div>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 block mb-1">Yêu cầu đề bài</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi rõ nội dung cần làm, hướng dẫn nộp bài hoặc trang sách giáo khoa..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
            />
          </label>
          {formError && <p role="alert" className="text-xs text-red-600">{formError}</p>}
          <div className="flex items-center gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg">
              Phát hành bài tập
            </button>
            <button type="button" onClick={() => { setShowCreate(false); setFormError(null); }} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
              Hủy
            </button>
          </div>
        </form>
      )}

      {assignments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-800 mb-1">Chưa có bài tập nào</p>
          <p className="text-xs text-slate-500">Nhấn "Giao bài mới" để tạo bài tập cho lớp.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Assignment list */}
          <div className="lg:col-span-4 space-y-2">
            {assignments.map((asg) => {
              const allSubs = submissions.filter((s) => s.assignmentId === asg.id);
              const gradedCount = allSubs.filter((s) => s.status === 'graded').length;
              const isSelected = activeAssignment?.id === asg.id;
              return (
                <button
                  key={asg.id}
                  type="button"
                  onClick={() => { setSelectedId(asg.id); setGradingSubId(null); }}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold text-sm text-slate-900 leading-snug">{asg.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <span>{asg.classroomName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Hạn {asg.dueDate}</span>
                  </div>
                  <p className="mt-1 text-xs font-mono text-slate-600 tabular-nums">
                    Đã chấm {gradedCount}/{allSubs.length} bài nộp
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detail & submissions */}
          {activeAssignment && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{activeAssignment.title}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500">
                      <span>{activeAssignment.classroomName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Hạn nộp {activeAssignment.dueDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Thang {activeAssignment.maxScore} điểm</span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-[68ch]">
                      {activeAssignment.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAssignment(activeAssignment.id)}
                    aria-label={`Xóa bài tập ${activeAssignment.title}`}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Filter bar */}
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    {(
                      [
                        { id: 'all', label: 'Tất cả' },
                        { id: 'submitted', label: 'Chờ chấm' },
                        { id: 'graded', label: 'Đã chấm' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSubFilter(tab.id)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          subFilter === tab.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">{activeSubs.length} bài hiển thị</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="py-3 px-5">Học sinh</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4 text-right">Điểm</th>
                        <th className="py-3 px-5 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeSubs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                            Không có bài nộp nào ở bộ lọc này.
                          </td>
                        </tr>
                      ) : (
                        activeSubs.map((sub) => (
                          <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-5">
                              <p className="font-medium text-slate-900">{sub.studentName}</p>
                              <p className="text-xs font-mono text-slate-500 tabular-nums">
                                {sub.studentCode} · {new Date(sub.submittedAt).toLocaleDateString('vi-VN')}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs font-medium">
                              {sub.status === 'graded' ? (
                                <span className="text-emerald-700">✓ Đã chấm</span>
                              ) : (
                                <span className="text-amber-700">● Chờ chấm</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {sub.score !== undefined ? sub.score.toFixed(2) : '—'}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => openGrading(sub)}
                                className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                              >
                                {sub.status === 'graded' ? 'Xem / Sửa' : 'Chấm bài'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Inline grading panel */}
              {gradingSub && (
                <form
                  onSubmit={handleSaveGrade}
                  className="bg-white border border-blue-200 rounded-xl p-6 space-y-5"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Chấm bài: {gradingSub.studentName}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                        Mã HS {gradingSub.studentCode}
                        {gradingSub.attachmentLabel ? ` · Tệp đính kèm: ${gradingSub.attachmentLabel}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGradingSubId(null)}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900"
                    >
                      Đóng
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1.5">Nội dung bài làm của học sinh</p>
                    <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 leading-relaxed whitespace-pre-wrap">
                      {gradingSub.content}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                    <button
                      type="button"
                      onClick={() => setUseRubric(true)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        useRubric ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Chấm theo Rubric
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseRubric(false)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        !useRubric ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Nhập điểm trực tiếp
                    </button>
                  </div>

                  {useRubric ? (
                    <div className="space-y-3">
                      {rubric.map((crit, idx) => (
                        <div key={crit.id} className="grid sm:grid-cols-12 gap-3 items-center">
                          <label htmlFor={`rub-${crit.id}`} className="sm:col-span-5 text-sm text-slate-700">
                            {crit.label} <span className="text-xs text-slate-400">(tối đa {crit.maxPoints}đ)</span>
                          </label>
                          <input
                            id={`rub-${crit.id}`}
                            type="range"
                            min={0}
                            max={crit.maxPoints}
                            step={0.25}
                            value={crit.awardedPoints}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              setRubric((prev) => prev.map((r, i) => (i === idx ? { ...r, awardedPoints: nextVal } : r)));
                            }}
                            className="sm:col-span-5 accent-blue-600"
                          />
                          <span className="sm:col-span-2 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {crit.awardedPoints.toFixed(2)} đ
                          </span>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-700">Tổng điểm tạm tính</span>
                        <span className="font-mono text-lg font-bold text-blue-700 tabular-nums">
                          {computeRubricTotal(rubric, activeAssignment.maxScore).toFixed(2)} / {activeAssignment.maxScore}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <label className="block text-sm max-w-[200px]">
                      <span className="font-medium text-slate-700 block mb-1">
                        Điểm số (0 – {activeAssignment.maxScore})
                      </span>
                      <input
                        type="number"
                        step={0.25}
                        min={0}
                        max={activeAssignment.maxScore}
                        value={manualScore}
                        onChange={(e) => setManualScore(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                      />
                    </label>
                  )}

                  <label className="block text-sm">
                    <span className="font-medium text-slate-700 block mb-1">Nhận xét chi tiết gửi học sinh</span>
                    <textarea
                      rows={3}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Ghi rõ điểm tốt và phần cần khắc phục..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                    />
                  </label>

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                    >
                      Lưu điểm & trả bài
                    </button>
                    <button
                      type="button"
                      onClick={() => setGradingSubId(null)}
                      className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
