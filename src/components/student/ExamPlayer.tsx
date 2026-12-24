import { ArrowLeft, CheckCircle2, Clock, Flag, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Exam, ExamAttempt, UserProfile } from '../../types';
import {
  deterministicShuffle,
  formatDuration,
  getQuestionType,
  gradeExam,
  isShortAnswerCorrect,
  QUESTION_TYPE_LABELS,
} from '../../utils/grading';

import type { GuestStudentEntry } from './ExamEntryGate';

interface ExamPlayerProps {
  exam: Exam;
  profile: UserProfile;
  isSignedIn?: boolean;
  guestEntry?: GuestStudentEntry | null;
  onExit: () => void;
  onSubmitAttempt: (attempt: ExamAttempt) => void;
}

export function ExamPlayer({ exam, profile, isSignedIn = false, guestEntry, onExit, onSubmitAttempt }: ExamPlayerProps) {
  const orderedQuestions = useMemo(
    () =>
      exam.shuffleQuestions
        ? deterministicShuffle(exam.questions, `${exam.id}-${profile.uid}`)
        : exam.questions,
    [exam, profile.uid],
  );

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(exam.durationMinutes * 60);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState<ExamAttempt | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  const finalizeExam = (
    forcedAnswers: Record<string, number>,
    forcedTextAnswers: Record<string, string>,
  ) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const summary = gradeExam(orderedQuestions, forcedAnswers, exam.maxScore, forcedTextAnswers);
    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const studentUid = isSignedIn ? profile.uid : (guestEntry?.guestUid ?? profile.uid);
    const studentName = guestEntry?.displayName ?? profile.displayName;
    const studentCode = guestEntry ? guestEntry.studentCode : (profile.role === 'student' ? '' : 'GV');
    const cleanTextAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(forcedTextAnswers)) {
      if (v.trim()) cleanTextAnswers[k] = v.trim();
    }
    const attempt: ExamAttempt = {
      id: `att-${Date.now()}`,
      examId: exam.id,
      teacherId: exam.teacherId,
      studentUid,
      studentName,
      studentCode,
      studentInfo: guestEntry?.studentInfo,
      answers: forcedAnswers,
      textAnswers: Object.keys(cleanTextAnswers).length > 0 ? cleanTextAnswers : undefined,
      pendingManualCount: summary.pendingManualCount,
      correctCount: summary.correctCount,
      wrongCount: summary.wrongCount,
      skippedCount: summary.skippedCount,
      totalQuestions: summary.totalQuestions,
      score: summary.score,
      tabSwitches,
      durationSeconds: Math.min(elapsed, exam.durationMinutes * 60),
      status: summary.pendingManualCount > 0 ? 'pending_review' : 'completed',
      submittedAt: new Date().toISOString(),
    };
    setSubmittedAttempt(attempt);
    setConfirmOpen(false);
    onSubmitAttempt(attempt);
  };

  useEffect(() => {
    if (submittedAttempt) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finalizeExam(answers, textAnswers);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submittedAttempt, answers, textAnswers]);

  useEffect(() => {
    if (submittedAttempt) return;
    const onVisibility = () => {
      if (document.hidden) {
        setTabSwitches((c) => c + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [submittedAttempt]);

  const isQuestionAnswered = (qId: string, qType: ReturnType<typeof getQuestionType>): boolean => {
    if (qType === 'short_answer' || qType === 'essay') {
      return Boolean((textAnswers[qId] ?? '').trim());
    }
    return answers[qId] !== undefined;
  };

  const currentQ = orderedQuestions[currentIdx];
  const currentType = currentQ ? getQuestionType(currentQ) : 'mcq';
  const answeredCount = orderedQuestions.filter((q) =>
    isQuestionAnswered(q.id, getQuestionType(q)),
  ).length;
  const flaggedCount = orderedQuestions.filter((q) => flagged[q.id]).length;

  // --- Result Review Screen ---
  if (submittedAttempt) {
    const summary = gradeExam(
      orderedQuestions,
      submittedAttempt.answers,
      exam.maxScore,
      submittedAttempt.textAnswers ?? {},
      submittedAttempt.manualScores ?? {},
    );
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
          <p className="text-sm font-semibold text-slate-900 truncate">{exam.title}</p>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap">Mã đề {exam.examCode}</span>
        </header>

        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-200">
              <div>
                <p className="text-xs font-medium text-emerald-700 mb-1">✓ Đã nộp bài thành công</p>
                <h1 className="text-2xl font-bold text-slate-900">{exam.title}</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Học sinh: {submittedAttempt.studentName} · Thời gian làm: {formatDuration(submittedAttempt.durationSeconds)} · Rời tab: {submittedAttempt.tabSwitches} lần
                </p>
              </div>
              <div className="sm:text-right shrink-0">
                <p className="text-xs text-slate-500">
                  {summary.pendingManualCount > 0 ? 'Điểm tạm tính' : 'Điểm số'}
                </p>
                <p className="text-4xl font-bold font-mono text-blue-700 tabular-nums">
                  {submittedAttempt.score.toFixed(2)}
                  <span className="text-lg font-normal text-slate-400">/{exam.maxScore}</span>
                </p>
                <p className="text-xs font-medium text-slate-700 mt-1">{summary.classification}</p>
              </div>
            </div>

            {summary.pendingManualCount > 0 && (
              <p className="mt-5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                Có <strong>{summary.pendingManualCount}</strong> câu tự luận / trả lời ngắn đang chờ giáo viên chấm điểm. Điểm cuối cùng sẽ được cập nhật sau khi chấm xong.
              </p>
            )}

            <div className={`grid gap-4 pt-6 text-center ${summary.pendingManualCount > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
              <div>
                <p className="text-2xl font-bold font-mono text-emerald-700 tabular-nums">{summary.correctCount}</p>
                <p className="text-xs text-slate-500 mt-0.5">Câu đúng</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-red-600 tabular-nums">{summary.wrongCount}</p>
                <p className="text-xs text-slate-500 mt-0.5">Câu sai</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-slate-600 tabular-nums">{summary.skippedCount}</p>
                <p className="text-xs text-slate-500 mt-0.5">Chưa trả lời</p>
              </div>
              {summary.pendingManualCount > 0 && (
                <div>
                  <p className="text-2xl font-bold font-mono text-amber-700 tabular-nums">{summary.pendingManualCount}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Chờ chấm</p>
                </div>
              )}
            </div>
          </section>

          {exam.showAnswersAfterSubmit && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Chi tiết đáp án và lời giải</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {orderedQuestions.map((q, idx) => {
                  const qType = getQuestionType(q);
                  const picked = submittedAttempt.answers[q.id];
                  const studentText = (submittedAttempt.textAnswers?.[q.id] ?? '').trim();

                  let statusNode;
                  if (qType === 'mcq' || qType === 'true_false') {
                    const isCorrect = picked === q.correctIndex;
                    const isSkipped = picked === undefined;
                    statusNode = isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> Đúng
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-600">
                        <XCircle className="w-4 h-4" /> {isSkipped ? 'Bỏ trống' : 'Chưa đúng'}
                      </span>
                    );
                  } else if (qType === 'short_answer' && q.acceptedAnswers && q.acceptedAnswers.length > 0) {
                    const isCorrect = isShortAnswerCorrect(studentText, q.acceptedAnswers);
                    statusNode = isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> Đúng
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-600">
                        <XCircle className="w-4 h-4" /> {!studentText ? 'Bỏ trống' : 'Chưa đúng'}
                      </span>
                    );
                  } else {
                    statusNode = !studentText ? (
                      <span className="text-slate-500">Bỏ trống</span>
                    ) : (
                      <span className="text-amber-700">Chờ giáo viên chấm</span>
                    );
                  }

                  return (
                    <div key={q.id} className="p-6 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="inline-block text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                            {QUESTION_TYPE_LABELS[qType]}
                          </span>
                          <p className="text-sm font-medium text-slate-900 leading-relaxed">
                            <span className="font-mono text-blue-700 mr-1.5">Câu {idx + 1}:</span>
                            {q.stem}
                          </p>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap">
                          {statusNode}
                        </span>
                      </div>

                      {(qType === 'mcq' || qType === 'true_false') && (
                        <div className="grid sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const prefix = qType === 'mcq' ? `${String.fromCharCode(65 + oIdx)}.` : '';
                            const isKey = oIdx === q.correctIndex;
                            const isPicked = oIdx === picked;
                            let cls = 'bg-white border-slate-200 text-slate-700';
                            if (isKey) cls = 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium';
                            else if (isPicked) cls = 'bg-red-50 border-red-300 text-red-900';
                            return (
                              <div key={oIdx} className={`text-xs px-3 py-2.5 rounded-lg border ${cls}`}>
                                {prefix && <span className="font-mono mr-1.5">{prefix}</span>}
                                {opt}
                                {isKey && <span className="ml-1.5 text-emerald-700">(Đáp án đúng)</span>}
                                {isPicked && !isKey && <span className="ml-1.5 text-red-700">(Bạn chọn)</span>}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {qType === 'short_answer' && (
                        <div className="space-y-2 text-xs">
                          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                            <span className="font-semibold text-slate-700">Bài làm của bạn: </span>
                            <span className="text-slate-900">{studentText || '— (Bỏ trống)'}</span>
                          </div>
                          {q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-emerald-900">
                              <span className="font-semibold">Đáp án chấp nhận: </span>
                              {q.acceptedAnswers.join(' / ')}
                            </div>
                          )}
                        </div>
                      )}

                      {qType === 'essay' && (
                        <div className="space-y-2 text-xs">
                          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap">
                            <p className="font-semibold text-slate-700 mb-1">Bài làm của bạn:</p>
                            <p className="text-slate-900 leading-relaxed">{studentText || '— (Bỏ trống)'}</p>
                          </div>
                          {q.sampleAnswer && (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-emerald-900 whitespace-pre-wrap">
                              <p className="font-semibold mb-1">Đáp án mẫu / Gợi ý:</p>
                              <p className="leading-relaxed">{q.sampleAnswer}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {q.explanation && (
                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                          <span className="font-semibold text-slate-800">Lời giải:</span> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onExit}
              className="px-6 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Hoàn tất và quay lại
            </button>
          </div>
        </main>
      </div>
    );
  }

  // --- Active Exam Taking Screen ---
  const lowTime = remainingSeconds <= 60;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label="Thoát bài thi"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{exam.title}</p>
            <p className="text-xs text-slate-500 truncate">
              {exam.subject ? `${exam.subject} · ` : ''}Mã đề {exam.examCode}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums px-3 py-1.5 rounded-lg border ${
              lowTime
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-slate-100 border-slate-200 text-slate-800'
            }`}
            aria-label={`Thời gian còn lại ${formatDuration(remainingSeconds)}`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            {formatDuration(remainingSeconds)}
          </div>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            Nộp bài
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid lg:grid-cols-12 gap-6 items-start">
        {/* Question stage */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {currentQ && (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-mono text-blue-700 font-medium tabular-nums">
                      Câu {currentIdx + 1} / {orderedQuestions.length}
                    </p>
                    <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      {QUESTION_TYPE_LABELS[currentType]}
                    </span>
                  </div>
                  <h1 className="text-lg font-semibold text-slate-900 mt-2 leading-relaxed">
                    {currentQ.stem}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors shrink-0 whitespace-nowrap ${
                    flagged[currentQ.id]
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  {flagged[currentQ.id] ? 'Đã đánh dấu' : 'Đánh dấu'}
                </button>
              </div>

              {currentType === 'mcq' && (
                <fieldset className="space-y-3">
                  <legend className="sr-only">Chọn đáp án cho câu {currentIdx + 1}</legend>
                  {currentQ.options.map((opt, optIdx) => {
                    const selected = answers[currentQ.id] === optIdx;
                    const letter = String.fromCharCode(65 + optIdx);
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentQ.id]: optIdx }))
                        }
                        aria-pressed={selected}
                        className={`w-full text-left flex items-start gap-3.5 px-4 py-3.5 rounded-xl border transition-colors ${
                          selected
                            ? 'bg-blue-50 border-blue-500 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-md font-mono text-xs font-semibold flex items-center justify-center shrink-0 border ${
                            selected
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-slate-50 border-slate-300 text-slate-700'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="text-sm leading-relaxed pt-0.5">{opt}</span>
                      </button>
                    );
                  })}
                </fieldset>
              )}

              {currentType === 'true_false' && (
                <fieldset className="grid sm:grid-cols-2 gap-3">
                  <legend className="sr-only">Chọn Đúng hoặc Sai cho câu {currentIdx + 1}</legend>
                  {['Đúng', 'Sai'].map((label, optIdx) => {
                    const selected = answers[currentQ.id] === optIdx;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentQ.id]: optIdx }))
                        }
                        aria-pressed={selected}
                        className={`px-5 py-5 rounded-xl border text-center text-base font-semibold transition-colors ${
                          selected
                            ? optIdx === 0
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                              : 'bg-red-50 border-red-500 text-red-800'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </fieldset>
              )}

              {currentType === 'short_answer' && (
                <div className="space-y-2">
                  <label htmlFor={`short-${currentQ.id}`} className="block text-xs font-medium text-slate-700">
                    Câu trả lời của bạn
                  </label>
                  <input
                    id={`short-${currentQ.id}`}
                    type="text"
                    maxLength={300}
                    value={textAnswers[currentQ.id] ?? ''}
                    onChange={(e) =>
                      setTextAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                    }
                    placeholder="Nhập câu trả lời ngắn..."
                    className="w-full px-4 py-3 text-sm border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                  <p className="text-xs text-slate-500">
                    Hệ thống tự động bỏ qua khoảng trắng thừa và chấp nhận cả dấu phẩy hoặc dấu chấm với số thập phân (ví dụ: 3,5 hoặc 3.5).
                  </p>
                </div>
              )}

              {currentType === 'essay' && (
                <div className="space-y-2">
                  <label htmlFor={`essay-${currentQ.id}`} className="block text-xs font-medium text-slate-700">
                    Bài làm tự luận
                  </label>
                  <textarea
                    id={`essay-${currentQ.id}`}
                    rows={8}
                    maxLength={4000}
                    value={textAnswers[currentQ.id] ?? ''}
                    onChange={(e) =>
                      setTextAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                    }
                    placeholder="Nhập nội dung trình bày câu trả lời tự luận của bạn..."
                    className="w-full px-4 py-3 text-sm leading-relaxed border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                  />
                  <p className="text-xs text-slate-500 text-right tabular-nums">
                    {(textAnswers[currentQ.id] ?? '').length}/4000 ký tự
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg whitespace-nowrap"
                >
                  Câu trước
                </button>
                <button
                  type="button"
                  disabled={currentIdx === orderedQuestions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(orderedQuestions.length - 1, i + 1))}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg whitespace-nowrap"
                >
                  Câu tiếp theo
                </button>
              </div>
            </>
          )}
        </section>

        {/* Right palette */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bảng câu hỏi</h2>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Đã làm {answeredCount}/{orderedQuestions.length} · Đánh dấu {flaggedCount}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {orderedQuestions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = isQuestionAnswered(q.id, getQuestionType(q));
              const isFlagged = Boolean(flagged[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Chuyển đến câu ${idx + 1}${isAnswered ? ', đã làm' : ', chưa làm'}${isFlagged ? ', đã đánh dấu' : ''}`}
                  className={`h-10 rounded-lg font-mono text-xs font-semibold tabular-nums border transition-colors relative ${
                    isCurrent && isAnswered
                      ? 'ring-2 ring-blue-600 ring-offset-2 border-blue-600 bg-blue-600 text-white'
                      : isCurrent
                        ? 'ring-2 ring-blue-600 ring-offset-1 border-blue-600 bg-white text-blue-700'
                        : isAnswered
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span className="absolute -top-1 -right-1 text-[9px] leading-none bg-amber-500 text-white rounded-sm px-1">
                      !
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-600 space-y-1.5 border-t border-slate-100 pt-4">
            <p className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-blue-600 shrink-0" aria-hidden="true" />
              <span>Đã trả lời</span>
            </p>
            <p className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-slate-100 border border-slate-300 shrink-0" aria-hidden="true" />
              <span>Chưa trả lời</span>
            </p>
            <p className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-3 h-3 rounded-sm bg-amber-500 text-white text-[9px] font-bold shrink-0" aria-hidden="true">!</span>
              <span>Đánh dấu xem lại</span>
            </p>
            <p className="pt-1 text-slate-500 tabular-nums">Số lần rời màn hình: {tabSwitches}</p>
          </div>
        </aside>
      </main>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-submit-title"
        >
          <div className="max-w-sm w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 id="confirm-submit-title" className="text-lg font-semibold text-slate-900">
              Xác nhận nộp bài?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed tabular-nums">
              Bạn đã trả lời <strong>{answeredCount}/{orderedQuestions.length}</strong> câu hỏi.
              {answeredCount < orderedQuestions.length &&
                ` Còn ${orderedQuestions.length - answeredCount} câu chưa trả lời.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={() => finalizeExam(answers, textAnswers)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Nộp bài ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
