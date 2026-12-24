import { ArrowLeft, ClipboardCheck, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Exam } from '../../types';
import { normalizeStudentInfoFields, validateStudentInfoEntry } from '../../utils/examLink';
import { HolidayLightsBar, Snowfall } from '../FestiveDecor';

export interface GuestStudentEntry {
  guestUid: string;
  displayName: string;
  studentCode: string;
  studentInfo: Record<string, string>;
}

interface ExamEntryGateProps {
  exam: Exam;
  isSignedIn?: boolean;
  accountLabel?: string;
  onConfirm: (entry: GuestStudentEntry) => void;
  onOpenGoogleLogin: () => void;
  onExit: () => void;
}

export function ExamEntryGate({
  exam,
  isSignedIn = false,
  accountLabel,
  onConfirm,
  onOpenGoogleLogin,
  onExit,
}: ExamEntryGateProps) {
  const fields = useMemo(
    () => normalizeStudentInfoFields(exam.requiredStudentFields),
    [exam.requiredStudentFields],
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateStudentInfoEntry(fields, values);
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    setErrors({});
    onConfirm({
      guestUid: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      displayName: res.displayName,
      studentCode: res.studentCode,
      studentInfo: res.cleanedValues,
    });
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-pine-50/70 via-snow-50 to-snow-50 flex flex-col overflow-hidden">
      <Snowfall count={18} variant="light" className="fixed inset-0 z-0" />
      <header className="relative z-10 bg-white border-b border-pine-100">
        <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-pine-900 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Quay lại
          </button>
          <span className="text-lg font-bold tracking-tight text-pine-800">GiaoBài</span>
          {isSignedIn ? (
            <span className="text-xs text-slate-500 truncate max-w-[180px]">
              {accountLabel || 'Đã đăng nhập'}
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenGoogleLogin}
              className="text-xs font-medium text-pine-700 hover:underline whitespace-nowrap"
            >
              Đăng nhập Google
            </button>
          )}
        </div>
        <HolidayLightsBar />
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg bg-white border border-pine-100 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2 border-b border-pine-100/70 pb-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-cranberry-700">
              <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thông tin thí sinh</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-pine-900 leading-snug">
              {exam.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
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
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {exam.durationMinutes} phút
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">Mã {exam.examCode}</span>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            {isSignedIn
              ? 'Vui lòng điền đầy đủ thông tin giáo viên yêu cầu bên dưới trước khi bắt đầu làm bài.'
              : 'Vui lòng điền thông tin giáo viên yêu cầu bên dưới để bắt đầu làm bài.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {fields.map((field) => {
              const err = errors[field.id];
              return (
                <label key={field.id} className="block text-sm">
                  <span className="font-medium text-slate-700 block mb-1.5">
                    {field.label}
                    {field.required && <span className="text-red-600 ml-1">*</span>}
                  </span>
                  <input
                    type={field.id === 'phone' ? 'tel' : 'text'}
                    value={values[field.id] ?? ''}
                    onChange={(e) => {
                      const next = e.target.value;
                      setValues((prev) => ({ ...prev, [field.id]: next }));
                      if (err) {
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy[field.id];
                          return copy;
                        });
                      }
                    }}
                    placeholder={`Nhập ${field.label.toLowerCase()}...`}
                    aria-invalid={Boolean(err)}
                    className={`w-full px-3.5 py-2.5 text-sm border rounded-lg outline-none transition-colors ${
                      err
                        ? 'border-red-400 focus:border-red-600 bg-red-50/40'
                        : 'border-slate-300 focus:border-blue-600 bg-white'
                    }`}
                  />
                  {err && <span role="alert" className="block text-xs text-red-600 mt-1">{err}</span>}
                </label>
              );
            })}

            <button
              type="submit"
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-cranberry-600 hover:bg-cranberry-700 rounded-lg transition-colors"
            >
              Bắt đầu làm bài
            </button>
          </form>

          {!isSignedIn && (
            <p className="text-xs text-slate-500 text-center">
              Hoặc{' '}
              <button
                type="button"
                onClick={onOpenGoogleLogin}
                className="text-blue-700 font-medium hover:underline"
              >
                đăng nhập tài khoản Google
              </button>{' '}
              để lưu kết quả theo tài khoản (vẫn cần điền thông tin yêu cầu).
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
