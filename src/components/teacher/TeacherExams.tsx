import { Check, Copy, Download, ExternalLink, FileText, FileUp, Link2, Loader2, Play, Plus, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Classroom, Exam, ExamAttempt, ExamQuestion, QuestionType, StudentInfoField } from '../../types';
import { extractTextFromExamFile } from '../../utils/examFileReader';
import {
  buildCustomFieldId,
  buildExamShareUrl,
  MAX_STUDENT_INFO_FIELDS,
  normalizeStudentInfoFields,
  PRESET_STUDENT_INFO_FIELDS,
} from '../../utils/examLink';
import { generateCode, parseExamText } from '../../utils/examParser';
import {
  buildAttemptsCsv,
  computeAttemptStats,
  formatDuration,
  getQuestionType,
  gradeExam,
  isShortAnswerCorrect,
  QUESTION_TYPE_LABELS,
} from '../../utils/grading';
import { validateExamInput } from '../../utils/validation';
import { ScoreHistogram } from '../ScoreHistogram';

interface TeacherExamsProps {
  classrooms: Classroom[];
  exams: Exam[];
  attempts: ExamAttempt[];
  teacherId: string;
  isDemo?: boolean;
  createSignal?: number;
  onCreateExam: (exam: Exam) => Promise<void> | void;
  onDeleteExam: (examId: string) => void;
  onGradeAttempt: (attempt: ExamAttempt) => Promise<void> | void;
  onPreviewExam: (examId: string) => void;
}

export function TeacherExams({
  classrooms,
  exams,
  attempts,
  teacherId,
  isDemo = false,
  createSignal = 0,
  onCreateExam,
  onDeleteExam,
  onGradeAttempt,
  onPreviewExam,
}: TeacherExamsProps) {
  const [mode, setMode] = useState<'list' | 'create'>(() => (createSignal > 0 ? 'create' : 'list'));
  const [selectedId, setSelectedId] = useState<string>(exams[0]?.id ?? '');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [justPublishedId, setJustPublishedId] = useState<string | null>(null);

  // Exam builder state (blank by default)
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [maxScore, setMaxScore] = useState('10');
  const [dueDate, setDueDate] = useState('');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [showAnswersAfterSubmit, setShowAnswersAfterSubmit] = useState(true);
  const [rawPaste, setRawPaste] = useState('');
  const [parsedQuestions, setParsedQuestions] = useState<ExamQuestion[]>([]);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [requiredFields, setRequiredFields] = useState<StudentInfoField[]>([
    { id: 'fullName', label: 'Họ và tên', required: true },
  ]);
  const [customFieldLabel, setCustomFieldLabel] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotes, setUploadNotes] = useState<string[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [gradingAttempt, setGradingAttempt] = useState<ExamAttempt | null>(null);
  const [draftManualScores, setDraftManualScores] = useState<Record<string, string>>({});
  const [draftFeedback, setDraftFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const togglePresetField = (preset: StudentInfoField) => {
    setRequiredFields((prev) => {
      const exists = prev.find((f) => f.id === preset.id);
      if (exists) {
        if (prev.length === 1) return prev;
        return prev.filter((f) => f.id !== preset.id);
      }
      if (prev.length >= MAX_STUDENT_INFO_FIELDS) return prev;
      return [...prev, { ...preset }];
    });
  };

  const toggleFieldRequired = (fieldId: string) => {
    setRequiredFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, required: !f.required } : f)),
    );
  };

  const handleAddCustomField = () => {
    const label = customFieldLabel.trim().slice(0, 60);
    if (!label || requiredFields.length >= MAX_STUDENT_INFO_FIELDS) return;
    const id = buildCustomFieldId(label, requiredFields.map((f) => f.id));
    setRequiredFields((prev) => [...prev, { id, label, required: true }]);
    setCustomFieldLabel('');
  };

  const handleRemoveField = (fieldId: string) => {
    setRequiredFields((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((f) => f.id !== fieldId);
    });
  };

  const activeExam = exams.find((e) => e.id === selectedId) ?? exams[0] ?? null;
  const activeAttempts = activeExam ? attempts.filter((a) => a.examId === activeExam.id) : [];
  const stats = computeAttemptStats(activeAttempts);

  const handleParse = () => {
    const res = parseExamText(rawPaste);
    setParsedQuestions(res.questions);
    setParseWarnings(res.warnings);
    setFormError(null);
  };

  const handleAddManualQuestion = (qType: QuestionType) => {
    const newId = `q_manual_${Date.now()}_${parsedQuestions.length + 1}`;
    const base: ExamQuestion =
      qType === 'true_false'
        ? { id: newId, type: 'true_false', stem: '', options: ['Đúng', 'Sai'], correctIndex: 0 }
        : qType === 'short_answer'
          ? { id: newId, type: 'short_answer', stem: '', options: [], correctIndex: -1, acceptedAnswers: [] }
          : qType === 'essay'
            ? { id: newId, type: 'essay', stem: '', options: [], correctIndex: -1 }
            : { id: newId, type: 'mcq', stem: '', options: ['', '', '', ''], correctIndex: 0 };
    setParsedQuestions((prev) => [...prev, base]);
    setFormError(null);
  };

  const openGradingModal = (att: ExamAttempt) => {
    const scores: Record<string, string> = {};
    if (att.manualScores) {
      for (const [k, v] of Object.entries(att.manualScores)) {
        scores[k] = String(v);
      }
    }
    setDraftManualScores(scores);
    setDraftFeedback(att.teacherFeedback ?? '');
    setGradeError(null);
    setGradingAttempt(att);
  };

  const handleSaveGradeAttempt = async () => {
    if (!gradingAttempt || !activeExam || savingGrade) return;
    const perQ = activeExam.maxScore / Math.max(1, activeExam.questions.length);
    const parsedScores: Record<string, number> = {};
    for (const q of activeExam.questions) {
      const qType = getQuestionType(q);
      const needsManual =
        qType === 'essay' ||
        (qType === 'short_answer' && (!q.acceptedAnswers || q.acceptedAnswers.length === 0));
      if (!needsManual) continue;
      const raw = draftManualScores[q.id];
      if (raw !== undefined && raw.trim() !== '') {
        const val = Number(raw.replace(',', '.'));
        if (!Number.isFinite(val) || val < 0 || val > perQ + 0.001) {
          setGradeError(`Điểm mỗi câu phải nằm trong khoảng 0 đến ${perQ.toFixed(2)}.`);
          return;
        }
        parsedScores[q.id] = Math.min(perQ, Math.round(val * 100) / 100);
      }
    }
    const summary = gradeExam(
      activeExam.questions,
      gradingAttempt.answers,
      activeExam.maxScore,
      gradingAttempt.textAnswers ?? {},
      parsedScores,
    );
    const updated: ExamAttempt = {
      ...gradingAttempt,
      manualScores: parsedScores,
      pendingManualCount: summary.pendingManualCount,
      correctCount: summary.correctCount,
      wrongCount: summary.wrongCount,
      score: summary.score,
      teacherFeedback: draftFeedback.trim(),
      status: summary.pendingManualCount > 0 ? 'pending_review' : 'completed',
    };
    setSavingGrade(true);
    setGradeError(null);
    try {
      await onGradeAttempt(updated);
      setGradingAttempt(null);
    } catch (err) {
      console.error('Failed to save attempt grade:', err);
      setGradeError('Không thể lưu điểm chấm. Vui lòng thử lại.');
    } finally {
      setSavingGrade(false);
    }
  };

  const handleClearUploadedFile = () => {
    setUploadedFileName(null);
    setUploadError(null);
    setUploadNotes([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileImport = async (file: File) => {
    if (uploadLoading) return;
    setUploadLoading(true);
    setUploadError(null);
    setUploadNotes([]);
    setFormError(null);
    try {
      const extracted = await extractTextFromExamFile(file);
      setRawPaste(extracted.text);
      const parsed = parseExamText(extracted.text);
      setParsedQuestions(parsed.questions);
      setParseWarnings(parsed.warnings);
      setUploadedFileName(file.name);
      setUploadNotes(extracted.notes);
      if (!title.trim()) {
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        if (baseName) setTitle(baseName.slice(0, 120));
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Không thể đọc file đã chọn. Vui lòng thử lại với file .docx, .pdf hoặc .txt.';
      setUploadError(message);
    } finally {
      setUploadLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileImport(file);
    }
  };

  const handleFileDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleFileDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileImport(file);
    }
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishing) return;
    const targetClassId = classroomId.trim();
    const dur = Number(durationMinutes);
    const scale = Number(maxScore);
    const err = validateExamInput({
      title,
      classroomId: targetClassId,
      durationMinutes: dur,
      maxScore: scale,
      questionCount: parsedQuestions.length,
    });
    if (err) {
      setFormError(err);
      return;
    }
    const cls = targetClassId ? classrooms.find((c) => c.id === targetClassId) : undefined;
    const now = new Date().toISOString();
    const created: Exam = {
      id: `exm-${Date.now()}`,
      teacherId,
      classroomId: targetClassId,
      classroomName: cls?.name ?? '',
      title: title.trim(),
      subject: subject.trim(),
      examCode: generateCode(6, subject.slice(0, 2)),
      durationMinutes: dur,
      maxScore: scale,
      shuffleQuestions,
      shuffleOptions: false,
      showAnswersAfterSubmit,
      dueDate,
      status: 'published',
      questionCount: parsedQuestions.length,
      questions: parsedQuestions,
      requiredStudentFields: normalizeStudentInfoFields(requiredFields),
      attemptCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    setPublishing(true);
    setFormError(null);
    try {
      await onCreateExam(created);
      setSelectedId(created.id);
      setJustPublishedId(created.id);
      setTitle('');
      handleClearUploadedFile();
      setMode('list');
    } catch (saveErr) {
      console.error('Failed to publish exam:', saveErr);
      setFormError('Không thể lưu đề thi lên máy chủ Firebase. Vui lòng kiểm tra kết nối/đăng nhập và thử lại.');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportCsv = (exam: Exam, list: ExamAttempt[]) => {
    const csv = buildAttemptsCsv(exam.title, list, exam.requiredStudentFields);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bang-diem-${exam.examCode.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback ignored
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleCopyLink = async (examId: string) => {
    const url = buildExamShareUrl(examId);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback ignored
    }
    setCopiedLink(examId);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  if (mode === 'create') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Tạo đề thi online</h1>
            <p className="text-sm text-slate-500 mt-1">
              Hỗ trợ trắc nghiệm, Đúng/Sai, trả lời ngắn và tự luận — tải Word/PDF, dán đề hoặc thêm câu thủ công.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMode('list')}
            className="self-start sm:self-center px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            Quay lại danh sách
          </button>
        </div>

        <form onSubmit={handleSaveExam} className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: metadata + raw paste parser */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Cấu hình đề thi</h2>
              <label className="block text-sm">
                <span className="font-medium text-slate-700 block mb-1">Tên đề thi</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Kiểm tra 15 phút — Giải tích 12"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700 block mb-1">Môn học</span>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="VD: Toán học"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700 block mb-1">Lớp áp dụng (không bắt buộc)</span>
                  <select
                    value={classroomId}
                    onChange={(e) => setClassroomId(e.target.value)}
                    className="w-full pl-3 pr-8 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none"
                  >
                    <option value="">Không bắt buộc</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700 block mb-1">Phút</span>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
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
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700 block mb-1">Hạn nộp</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                  />
                </label>
              </div>

              <div className="space-y-2 pt-1 text-sm text-slate-700">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Đảo thứ tự câu hỏi theo từng học sinh</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAnswersAfterSubmit}
                    onChange={(e) => setShowAnswersAfterSubmit(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Hiển thị đáp án và lời giải ngay sau khi nộp bài</span>
                </label>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Thông tin học sinh bắt buộc trước khi làm bài
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Tất cả học sinh (kể cả đã đăng nhập Google) đều phải điền các mục bên dưới trước khi bắt đầu làm bài.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {PRESET_STUDENT_INFO_FIELDS.map((preset) => {
                  const active = requiredFields.some((f) => f.id === preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => togglePresetField(preset)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-50 border-blue-300 text-blue-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                {requiredFields.map((field) => (
                  <div
                    key={field.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <span className="font-medium text-slate-800 truncate">{field.label}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={() => toggleFieldRequired(field.id)}
                          className="rounded accent-blue-600"
                        />
                        Bắt buộc
                      </label>
                      {requiredFields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveField(field.id)}
                          aria-label={`Bỏ trường ${field.label}`}
                          className="p-0.5 text-slate-400 hover:text-red-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customFieldLabel}
                  onChange={(e) => setCustomFieldLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomField();
                    }
                  }}
                  placeholder="Thêm mục khác (VD: Email, Nhóm...)"
                  aria-label="Tên trường thông tin tùy chỉnh"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomField}
                  disabled={!customFieldLabel.trim() || requiredFields.length >= MAX_STUDENT_INFO_FIELDS}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg whitespace-nowrap"
                >
                  Thêm
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">Tải file Word/PDF hoặc dán đề</h2>
                <button
                  type="button"
                  onClick={handleParse}
                  className="px-3.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  Tách câu hỏi
                </button>
              </div>

              <div
                onDragOver={handleFileDragOver}
                onDragLeave={handleFileDragLeave}
                onDrop={handleFileDrop}
                className={`rounded-xl border border-dashed p-4 transition-colors ${
                  isDraggingFile
                    ? 'border-blue-500 bg-blue-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-blue-400'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,.pdf,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,text/plain"
                  onChange={handleFileInputChange}
                  aria-label="Chọn file Word, PDF hoặc TXT"
                  className="sr-only"
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-blue-600">
                      {uploadLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <FileUp className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {uploadLoading
                          ? 'Đang đọc và tách câu hỏi từ file...'
                          : 'Kéo thả hoặc chọn file Word (.docx), PDF, TXT'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Xử lý trực tiếp trên trình duyệt (tối đa 10 MB). File Word in đậm hoặc gạch chân đáp án đúng sẽ được tự nhận diện.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={uploadLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="self-start sm:self-center px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {uploadLoading ? 'Đang xử lý...' : 'Chọn file'}
                  </button>
                </div>

                {uploadedFileName && !uploadLoading && (
                  <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-700 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="font-medium truncate">{uploadedFileName}</span>
                      <span className="text-emerald-700 whitespace-nowrap tabular-nums">
                        · {parsedQuestions.length} câu
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearUploadedFile}
                      aria-label="Xóa thông tin file đã tải"
                      className="p-1 text-slate-400 hover:text-slate-700 rounded shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {uploadError && (
                <p
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 leading-relaxed"
                >
                  {uploadError}
                </p>
              )}

              {uploadNotes.length > 0 && (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 space-y-0.5">
                  {uploadNotes.map((note, i) => (
                    <p key={i}>{note}</p>
                  ))}
                </div>
              )}

              <p className="text-xs text-slate-500 leading-relaxed">
                Hỗ trợ nhanh: trắc nghiệm (<span className="font-mono text-slate-800">*B. Hà Nội</span>), Đúng/Sai (<span className="font-mono text-slate-800">[Đ/S]</span> + <span className="font-mono text-slate-800">Đáp án: Đúng</span>), trả lời ngắn (<span className="font-mono text-slate-800">[TLN]</span> + <span className="font-mono text-slate-800">Đáp án: 4 | bốn</span>), tự luận (<span className="font-mono text-slate-800">[TL]</span>).
              </p>
              <textarea
                rows={12}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder={'Câu 1: Thủ đô Việt Nam là?\nA. TP. HCM\n*B. Hà Nội\n\nCâu 2 [Đ/S]: 2 + 2 = 4.\nĐáp án: Đúng\n\nCâu 3 [TLN]: 10 - 3 bằng mấy?\nĐáp án: 7 | bảy\n\nCâu 4 [TL]: Trình bày cảm nhận của em.'}
                aria-label="Nội dung đề thi thô"
                className="w-full px-3 py-2.5 text-xs font-mono leading-relaxed border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
              {parseWarnings.length > 0 && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                  {parseWarnings.map((w, i) => <p key={i}>{w}</p>)}
                </div>
              )}
            </div>
          </div>

          {/* Right: live parsed preview */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Xem trước câu hỏi</h2>
                  <p className="text-xs text-slate-500 tabular-nums">{parsedQuestions.length} câu hỏi hợp lệ</p>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {publishing ? 'Đang xuất bản...' : 'Xuất bản đề thi'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['mcq', 'true_false', 'short_answer', 'essay'] as QuestionType[]).map((qt) => (
                  <button
                    key={qt}
                    type="button"
                    onClick={() => handleAddManualQuestion(qt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    {QUESTION_TYPE_LABELS[qt]}
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p role="alert" className="mx-5 mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {parsedQuestions.length === 0 ? (
                <p className="p-8 text-sm text-center text-slate-500">
                  Chưa có câu hỏi nào. Tải file, dán đề bên trái hoặc bấm nút thêm câu hỏi phía trên.
                </p>
              ) : (
                parsedQuestions.map((q, idx) => {
                  const qType = getQuestionType(q);
                  return (
                    <div key={q.id} className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-blue-700">Câu {idx + 1}</span>
                            <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                              {QUESTION_TYPE_LABELS[qType]}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={q.stem}
                            onChange={(e) =>
                              setParsedQuestions((prev) =>
                                prev.map((item) => (item.id === q.id ? { ...item, stem: e.target.value } : item)),
                              )
                            }
                            placeholder={`Nhập nội dung câu ${idx + 1}...`}
                            aria-label={`Nội dung câu ${idx + 1}`}
                            className="w-full px-3 py-1.5 text-sm font-medium text-slate-900 border border-slate-200 hover:border-slate-300 focus:border-blue-600 rounded-lg outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setParsedQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                          aria-label={`Xóa câu ${idx + 1}`}
                          className="p-1 text-slate-400 hover:text-red-600 rounded shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {qType === 'mcq' && (
                        <div className="grid sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = optIdx === q.correctIndex;
                            const label = String.fromCharCode(65 + optIdx);
                            return (
                              <div
                                key={`${q.id}-${optIdx}`}
                                className={`flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
                                  isCorrect
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                                    : 'bg-white border-slate-200 text-slate-700'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setParsedQuestions((prev) =>
                                      prev.map((item) => (item.id === q.id ? { ...item, correctIndex: optIdx } : item)),
                                    )
                                  }
                                  title="Chọn làm đáp án đúng"
                                  className={`w-5 h-5 rounded font-mono text-[11px] font-semibold flex items-center justify-center shrink-0 border ${
                                    isCorrect
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-slate-50 border-slate-300 text-slate-600 hover:border-emerald-500'
                                  }`}
                                >
                                  {label}
                                </button>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) =>
                                    setParsedQuestions((prev) =>
                                      prev.map((item) =>
                                        item.id === q.id
                                          ? {
                                              ...item,
                                              options: item.options.map((o, i) => (i === optIdx ? e.target.value : o)),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder={`Phương án ${label}`}
                                  className="flex-1 min-w-0 bg-transparent outline-none text-xs"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {qType === 'true_false' && (
                        <div className="grid grid-cols-2 gap-2">
                          {['Đúng', 'Sai'].map((label, optIdx) => {
                            const isCorrect = optIdx === q.correctIndex;
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() =>
                                  setParsedQuestions((prev) =>
                                    prev.map((item) => (item.id === q.id ? { ...item, correctIndex: optIdx } : item)),
                                  )
                                }
                                className={`text-xs px-3 py-2 rounded-lg border font-medium transition-colors ${
                                  isCorrect
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {label} {isCorrect && '(Đáp án đúng)'}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {qType === 'short_answer' && (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={(q.acceptedAnswers ?? []).join(' | ')}
                            onChange={(e) => {
                              const arr = e.target.value
                                .split(/\s*[|;]\s*/)
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .slice(0, 10);
                              setParsedQuestions((prev) =>
                                prev.map((item) => (item.id === q.id ? { ...item, acceptedAnswers: arr } : item)),
                              );
                            }}
                            placeholder="Đáp án chấp nhận, cách nhau bởi dấu | (VD: 4 | bốn). Để trống nếu chấm thủ công."
                            aria-label={`Đáp án câu ${idx + 1}`}
                            className="w-full px-3 py-2 text-xs border border-slate-200 focus:border-blue-600 rounded-lg outline-none"
                          />
                        </div>
                      )}

                      {qType === 'essay' && (
                        <div className="space-y-1">
                          <textarea
                            rows={2}
                            value={q.sampleAnswer ?? ''}
                            onChange={(e) =>
                              setParsedQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id ? { ...item, sampleAnswer: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="Đáp án mẫu / gợi ý chấm (không bắt buộc)..."
                            aria-label={`Đáp án mẫu câu ${idx + 1}`}
                            className="w-full px-3 py-2 text-xs border border-slate-200 focus:border-blue-600 rounded-lg outline-none"
                          />
                        </div>
                      )}

                      {q.explanation && (
                        <p className="text-xs text-slate-500">
                          <span className="font-medium text-slate-700">Lời giải:</span> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Đề thi online</h1>
          <p className="text-sm text-slate-500 mt-1">
            Hỗ trợ trắc nghiệm, Đúng/Sai, trả lời ngắn và tự luận — tạo nhanh, gửi link và chấm điểm ngay.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMode('create')}
          className="inline-flex items-center gap-2 self-start sm:self-center px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tạo đề thi mới
        </button>
      </div>

      {exams.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-800 mb-1">Chưa có đề thi nào</p>
          <p className="text-xs text-slate-500 mb-4">Tạo đề thi đầu tiên bằng trình tách câu hỏi nhanh.</p>
          <button
            type="button"
            onClick={() => setMode('create')}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Tạo đề thi
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Exam list */}
          <div className="lg:col-span-4 space-y-2">
            {exams.map((exam) => {
              const count = attempts.filter((a) => a.examId === exam.id).length;
              const isSelected = activeExam?.id === exam.id;
              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => setSelectedId(exam.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-200'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold text-sm text-slate-900 leading-snug">{exam.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    {exam.classroomName && (
                      <>
                        <span>{exam.classroomName}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-mono text-blue-700">{exam.examCode}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {exam.questionCount} câu · {exam.durationMinutes} phút · {count} lượt nộp
                  </p>
                </button>
              );
            })}
          </div>

          {/* Analytics & attempts */}
          {activeExam && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                {justPublishedId === activeExam.id && (
                  <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
                    Đã xuất bản đề thi. Hãy sao chép liên kết bên dưới để gửi cho học sinh vào làm bài.
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{activeExam.title}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                      {activeExam.subject && (
                        <>
                          <span>{activeExam.subject}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      {activeExam.classroomName && (
                        <>
                          <span>{activeExam.classroomName}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="tabular-nums">{activeExam.questionCount} câu</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{activeExam.durationMinutes} phút</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-800">Mã đề {activeExam.examCode}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeExam.examCode)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                    >
                      {copiedCode === activeExam.examCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode === activeExam.examCode ? 'Đã chép' : 'Chép mã'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewExam(activeExam.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Làm thử đề
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportCsv(activeExam, activeAttempts)}
                      disabled={activeAttempts.length === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Xuất CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExam(activeExam.id)}
                      aria-label={`Xóa đề ${activeExam.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Shareable link panel */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Link2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                      Liên kết gửi học sinh làm bài
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Yêu cầu: {normalizeStudentInfoFields(activeExam.requiredStudentFields).map((f) => f.label).join(', ')}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      aria-label="Liên kết bài thi"
                      value={buildExamShareUrl(activeExam.id)}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-700 outline-none"
                    />
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(activeExam.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                      >
                        {copiedLink === activeExam.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedLink === activeExam.id ? 'Đã chép link' : 'Sao chép link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          window.history.pushState({}, '', buildExamShareUrl(activeExam.id));
                          window.location.reload();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Mở
                      </button>
                    </div>
                  </div>
                  {isDemo && (
                    <p className="text-[11px] text-amber-800">
                      Chế độ cục bộ chỉ mở được liên kết trên trình duyệt này. Đăng nhập Google để gửi link cho người khác làm bài qua mạng.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Điểm trung bình</p>
                  <p className="text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                    {stats.count > 0 ? stats.average.toFixed(2) : '—'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Cao nhất</p>
                  <p className="text-2xl font-bold font-mono text-emerald-700 mt-1 tabular-nums">
                    {stats.count > 0 ? stats.highest.toFixed(2) : '—'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Thấp nhất</p>
                  <p className="text-2xl font-bold font-mono text-slate-700 mt-1 tabular-nums">
                    {stats.count > 0 ? stats.lowest.toFixed(2) : '—'}
                  </p>
                </div>
              </div>

              <ScoreHistogram
                scores={activeAttempts.map((a) => a.score)}
                maxScore={activeExam.maxScore}
                title="Phổ điểm đề thi này"
              />

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Bảng điểm học sinh</h3>
                  <span className="text-xs text-slate-500 tabular-nums">{activeAttempts.length} lượt thi</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="py-3 px-5">Học sinh</th>
                        <th className="py-3 px-4 text-right">Đúng/Tổng</th>
                        <th className="py-3 px-4 text-right">Thời gian</th>
                        <th className="py-3 px-4 text-right">Rời tab</th>
                        <th className="py-3 px-4 text-right">Điểm</th>
                        <th className="py-3 px-5 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeAttempts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                            Chưa có học sinh nào nộp bài thi này.
                          </td>
                        </tr>
                      ) : (
                        activeAttempts.map((att) => {
                          const isPending = att.status === 'pending_review' || (att.pendingManualCount ?? 0) > 0;
                          return (
                            <tr key={att.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-medium text-slate-900">{att.studentName}</p>
                                  {isPending && (
                                    <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                      Chờ chấm
                                    </span>
                                  )}
                                </div>
                                {att.studentCode && (
                                  <p className="text-xs font-mono text-slate-500 tabular-nums">{att.studentCode}</p>
                                )}
                                {att.studentInfo && (
                                  <p className="text-xs text-slate-500 mt-0.5">
                                    {normalizeStudentInfoFields(activeExam.requiredStudentFields)
                                      .filter((f) => f.id !== 'fullName' && f.id !== 'studentCode' && att.studentInfo?.[f.id])
                                      .map((f) => `${f.label}: ${att.studentInfo?.[f.id]}`)
                                      .join(' · ')}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                                {att.correctCount}/{att.totalQuestions}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                                {formatDuration(att.durationSeconds)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                                <span className={att.tabSwitches > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
                                  {att.tabSwitches} lần
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                                {att.score.toFixed(2)}
                              </td>
                              <td className="py-3 px-5 text-right">
                                <button
                                  type="button"
                                  onClick={() => openGradingModal(att)}
                                  className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                                >
                                  {isPending ? 'Chấm bài' : 'Xem bài'}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {gradingAttempt && activeExam && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="grade-attempt-title"
        >
          <div className="max-w-2xl w-full max-h-[88vh] flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 id="grade-attempt-title" className="text-base font-semibold text-slate-900">
                  Bài làm của {gradingAttempt.studentName}
                </h2>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  Điểm hiện tại: {gradingAttempt.score.toFixed(2)}/{activeExam.maxScore} · Tối đa {(activeExam.maxScore / Math.max(1, activeExam.questions.length)).toFixed(2)} đ/câu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradingAttempt(null)}
                aria-label="Đóng cửa sổ chấm bài"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-6">
              {activeExam.questions.map((q, idx) => {
                const qType = getQuestionType(q);
                const perQ = activeExam.maxScore / Math.max(1, activeExam.questions.length);
                const needsManual =
                  qType === 'essay' ||
                  (qType === 'short_answer' && (!q.acceptedAnswers || q.acceptedAnswers.length === 0));
                const picked = gradingAttempt.answers[q.id];
                const studentText = (gradingAttempt.textAnswers?.[q.id] ?? '').trim();
                const isAutoCorrect =
                  (qType === 'mcq' || qType === 'true_false')
                    ? picked === q.correctIndex
                    : qType === 'short_answer' && !needsManual
                      ? isShortAnswerCorrect(studentText, q.acceptedAnswers)
                      : false;

                return (
                  <div key={q.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-slate-900">
                        <span className="font-mono text-blue-700 mr-1.5">Câu {idx + 1}:</span>
                        <span className="text-[11px] font-normal text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded mr-1.5">
                          {QUESTION_TYPE_LABELS[qType]}
                        </span>
                        {q.stem}
                      </p>
                      {!needsManual && (
                        <span className={`text-xs font-medium shrink-0 ${isAutoCorrect ? 'text-emerald-700' : 'text-red-600'}`}>
                          {isAutoCorrect ? `+${perQ.toFixed(2)} đ` : '0 đ'}
                        </span>
                      )}
                    </div>

                    {(qType === 'mcq' || qType === 'true_false') && (
                      <p className="text-xs text-slate-600">
                        Học sinh chọn:{' '}
                        <strong>
                          {picked !== undefined && q.options[picked] !== undefined
                            ? qType === 'mcq'
                              ? `${String.fromCharCode(65 + picked)}. ${q.options[picked]}`
                              : q.options[picked]
                            : 'Bỏ trống'}
                        </strong>
                        {' · '}Đáp án đúng:{' '}
                        <strong className="text-emerald-700">
                          {qType === 'mcq'
                            ? `${String.fromCharCode(65 + q.correctIndex)}. ${q.options[q.correctIndex] ?? ''}`
                            : q.options[q.correctIndex] ?? ''}
                        </strong>
                      </p>
                    )}

                    {(qType === 'short_answer' || qType === 'essay') && (
                      <div className="space-y-2">
                        <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 whitespace-pre-wrap">
                          <span className="font-medium text-slate-700">Bài làm: </span>
                          <span className="text-slate-900">{studentText || '— (Bỏ trống)'}</span>
                        </div>
                        {qType === 'short_answer' && q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                          <p className="text-xs text-emerald-800">
                            Đáp án chấp nhận: {q.acceptedAnswers.join(' / ')}
                          </p>
                        )}
                        {qType === 'essay' && q.sampleAnswer && (
                          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                            Gợi ý: {q.sampleAnswer}
                          </p>
                        )}
                        {needsManual && (
                          <div className="flex items-center gap-2 pt-1">
                            <label htmlFor={`grade-${q.id}`} className="text-xs font-medium text-slate-700">
                              Chấm điểm (0 – {perQ.toFixed(2)}):
                            </label>
                            <input
                              id={`grade-${q.id}`}
                              type="number"
                              step="0.05"
                              min={0}
                              max={perQ}
                              value={draftManualScores[q.id] ?? ''}
                              onChange={(e) =>
                                setDraftManualScores((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              className="w-24 px-2.5 py-1 text-xs font-mono border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="py-4 space-y-1.5">
                <label htmlFor="attempt-feedback" className="block text-xs font-medium text-slate-700">
                  Nhận xét giáo viên (tùy chọn)
                </label>
                <textarea
                  id="attempt-feedback"
                  rows={2}
                  maxLength={2000}
                  value={draftFeedback}
                  onChange={(e) => setDraftFeedback(e.target.value)}
                  placeholder="Nhận xét chung cho bài làm..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            {gradeError && (
              <p role="alert" className="mx-6 mb-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {gradeError}
              </p>
            )}

            <div className="px-6 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setGradingAttempt(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={savingGrade}
                onClick={handleSaveGradeAttempt}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
              >
                {savingGrade ? 'Đang lưu...' : 'Lưu điểm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
