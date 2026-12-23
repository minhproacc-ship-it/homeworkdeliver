import { Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { DifficultyLevel, QuestionBankItem } from '../../types';

interface TeacherQuestionBankProps {
  items: QuestionBankItem[];
  teacherId: string;
  onAddQuestion: (item: QuestionBankItem) => void;
  onDeleteQuestion: (id: string) => void;
}

const DIFF_LABELS: Record<DifficultyLevel, string> = {
  nhan_biet: 'Nhận biết',
  thong_hieu: 'Thông hiểu',
  van_dung: 'Vận dụng',
  van_dung_cao: 'Vận dụng cao',
};

export function TeacherQuestionBank({
  items,
  teacherId,
  onAddQuestion,
  onDeleteQuestion,
}: TeacherQuestionBankProps) {
  const [query, setQuery] = useState('');
  const [diffFilter, setDiffFilter] = useState<'all' | DifficultyLevel>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('nhan_biet');
  const [stem, setStem] = useState('');
  const [options, setOptions] = useState(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filtered = items.filter((item) => {
    const matchDiff = diffFilter === 'all' || item.difficulty === diffFilter;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.stem.toLowerCase().includes(q) ||
      item.subject.toLowerCase().includes(q) ||
      item.topic.toLowerCase().includes(q);
    return matchDiff && matchQuery;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!stem.trim()) {
      setError('Vui lòng nhập nội dung câu hỏi.');
      return;
    }
    if (trimmedOptions.length < 2) {
      setError('Vui lòng nhập ít nhất 2 phương án trả lời.');
      return;
    }
    const now = new Date().toISOString();
    onAddQuestion({
      id: `qb-${Date.now()}`,
      teacherId,
      subject: subject.trim() || 'Chung',
      topic: topic.trim() || 'Tổng hợp',
      difficulty,
      stem: stem.trim(),
      options: trimmedOptions,
      correctIndex: Math.min(correctIndex, trimmedOptions.length - 1),
      explanation: explanation.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    setStem('');
    setTopic('');
    setOptions(['', '', '', '']);
    setExplanation('');
    setCorrectIndex(0);
    setError(null);
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ngân hàng câu hỏi</h1>
          <p className="text-sm text-slate-500 mt-1">
            Lưu trữ và phân loại câu hỏi trắc nghiệm theo môn học, chuyên đề và mức độ nhận thức.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 self-start sm:self-center px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Thêm câu hỏi
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Câu hỏi mới</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block text-sm">
              <span className="font-medium text-slate-700 block mb-1">Môn học</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700 block mb-1">Chuyên đề</span>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="VD: Nguyên hàm"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700 block mb-1">Mức độ</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none"
              >
                <option value="nhan_biet">Nhận biết</option>
                <option value="thong_hieu">Thông hiểu</option>
                <option value="van_dung">Vận dụng</option>
                <option value="van_dung_cao">Vận dụng cao</option>
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 block mb-1">Nội dung câu hỏi</span>
            <textarea
              rows={2}
              value={stem}
              onChange={(e) => setStem(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="bank-correct"
                  checked={correctIndex === idx}
                  onChange={() => setCorrectIndex(idx)}
                  aria-label={`Chọn phương án ${String.fromCharCode(65 + idx)} là đáp án đúng`}
                  className="accent-blue-600"
                />
                <input
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={`Phương án ${String.fromCharCode(65 + idx)}`}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
                />
              </div>
            ))}
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 block mb-1">Lời giải gợi ý (tùy chọn)</span>
            <input
              type="text"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
            />
          </label>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="flex items-center gap-3">
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg">
              Lưu câu hỏi
            </button>
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900">
              Hủy
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo nội dung, môn học, chuyên đề..."
            aria-label="Tìm kiếm câu hỏi"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['all', 'nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDiffFilter(level)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                diffFilter === level ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {level === 'all' ? 'Tất cả' : DIFF_LABELS[level]}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <p className="p-10 text-sm text-center text-slate-500">
            Không tìm thấy câu hỏi phù hợp.
          </p>
        ) : (
          filtered.map((item, idx) => (
            <div key={item.id} className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{item.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.topic}</span>
                  <span aria-hidden="true">·</span>
                  <span>{DIFF_LABELS[item.difficulty]}</span>
                </div>
                <p className="text-sm font-medium text-slate-900">
                  <span className="font-mono text-blue-700 mr-1.5">{idx + 1}.</span>
                  {item.stem}
                </p>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                  {item.options.map((opt, oIdx) => (
                    <span
                      key={oIdx}
                      className={oIdx === item.correctIndex ? 'text-emerald-700 font-semibold' : ''}
                    >
                      {String.fromCharCode(65 + oIdx)}. {opt}
                    </span>
                  ))}
                </div>
                {item.explanation && (
                  <p className="text-xs text-slate-500">Giải thích: {item.explanation}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDeleteQuestion(item.id)}
                aria-label={`Xóa câu hỏi ${item.stem.slice(0, 30)}`}
                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
