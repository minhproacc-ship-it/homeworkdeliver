import { X } from 'lucide-react';
import { useState } from 'react';
import type { UserRole } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleLogin: (role: UserRole) => Promise<void>;
  onEnterDemo: (role: UserRole) => void;
  loading?: boolean;
  error?: string | null;
}

export function AuthModal({
  open,
  onClose,
  onGoogleLogin,
  onEnterDemo,
  loading = false,
  error,
}: AuthModalProps) {
  const [role, setRole] = useState<UserRole>('teacher');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-lg">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại đăng nhập"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 id="auth-modal-title" className="text-xl font-semibold text-slate-900 mb-1.5">
          Đăng nhập GiaoBài
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Chọn vai trò để đồng bộ dữ liệu qua tài khoản Google hoặc bắt đầu ngay trên trình duyệt.
        </p>

        <fieldset className="mb-6">
          <legend className="text-xs font-medium text-slate-500 mb-2">Bạn đăng nhập với vai trò</legend>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setRole('teacher')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                role === 'teacher'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Giáo viên
            </button>
            <button
              type="button"
              onClick={() => setRole('student')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                role === 'student'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Học sinh
            </button>
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="mb-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => onGoogleLogin(role)}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {loading ? 'Đang kết nối Google...' : 'Tiếp tục với tài khoản Google'}
          </button>

          <button
            type="button"
            onClick={() => onEnterDemo(role)}
            className="w-full py-2.5 px-4 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            {role === 'teacher' ? 'Tiếp tục cục bộ (Giáo viên)' : 'Tiếp tục cục bộ (Học sinh)'}
          </button>
        </div>

        <p className="mt-5 text-xs text-slate-500 text-center leading-relaxed">
          Chế độ cục bộ lưu dữ liệu trên trình duyệt này. Đăng nhập Google để lưu lâu dài trên đám mây Firebase.
        </p>
      </div>
    </div>
  );
}
