import { Check, Copy, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import type { Classroom, ClassStudent } from '../../types';
import { generateCode, parseStudentRoster } from '../../utils/examParser';
import { validateClassroomInput } from '../../utils/validation';

interface TeacherClassesProps {
  classrooms: Classroom[];
  students: ClassStudent[];
  teacherId: string;
  onCreateClassroom: (cls: Classroom) => void;
  onDeleteClassroom: (classId: string) => void;
  onAddStudents: (classId: string, newStudents: ClassStudent[]) => void;
  onRemoveStudent: (classId: string, studentId: string) => void;
}

export function TeacherClasses({
  classrooms,
  students,
  teacherId,
  onCreateClassroom,
  onDeleteClassroom,
  onAddStudents,
  onRemoveStudent,
}: TeacherClassesProps) {
  const [selectedId, setSelectedId] = useState<string>(classrooms[0]?.id ?? '');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [subject, setSubject] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [showImport, setShowImport] = useState(false);
  const [rosterText, setRosterText] = useState('');
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const activeClass = classrooms.find((c) => c.id === selectedId) ?? classrooms[0] ?? null;
  const activeStudents = activeClass ? students.filter((s) => s.classroomId === activeClass.id) : [];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateClassroomInput({ name, grade, subject, academicYear });
    if (err) {
      setFormError(err);
      return;
    }
    const now = new Date().toISOString();
    const prefix = subject.slice(0, 2).toUpperCase().replace(/[^A-Z]/g, 'L');
    const newCls: Classroom = {
      id: `cls-${Date.now()}`,
      teacherId,
      name: name.trim(),
      grade,
      subject: subject.trim(),
      academicYear: academicYear.trim(),
      joinCode: generateCode(6, prefix),
      studentCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    onCreateClassroom(newCls);
    setSelectedId(newCls.id);
    setName('');
    setFormError(null);
    setShowCreateForm(false);
  };

  const handleImportRoster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    const rows = parseStudentRoster(rosterText, activeStudents.length);
    if (rows.length === 0) {
      setRosterError('Vui lòng nhập ít nhất 1 dòng tên học sinh.');
      return;
    }
    const now = new Date().toISOString();
    const created: ClassStudent[] = rows.map((row, idx) => ({
      id: `st-${Date.now()}-${idx}`,
      classroomId: activeClass.id,
      teacherId,
      fullName: row.fullName,
      studentCode: row.studentCode,
      contact: row.contact,
      enrolledAt: now,
    }));
    onAddStudents(activeClass.id, created);
    setRosterText('');
    setRosterError(null);
    setShowImport(false);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý lớp học</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tạo lớp, chia sẻ mã tham gia và nhập danh sách học sinh nhanh từ Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-2 self-start sm:self-center px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tạo lớp mới
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Thông tin lớp học mới</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block text-sm">
              <span className="text-slate-700 font-medium block mb-1">Tên lớp</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: 12A2 — Toán nâng cao"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="text-slate-700 font-medium block mb-1">Khối lớp</span>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none"
              >
                <option value="">Chọn khối lớp</option>
                <option value="Khối 12">Khối 12</option>
                <option value="Khối 11">Khối 11</option>
                <option value="Khối 10">Khối 10</option>
                <option value="Khối 9">Khối 9</option>
                <option value="Khối 8">Khối 8</option>
                <option value="Khối 7">Khối 7</option>
                <option value="Khối 6">Khối 6</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-700 font-medium block mb-1">Môn học</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Toán học"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="text-slate-700 font-medium block mb-1">Năm học</span>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026-2027"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-600 outline-none"
              />
            </label>
          </div>
          {formError && <p role="alert" className="text-xs text-red-600">{formError}</p>}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              Lưu lớp học
            </button>
            <button
              type="button"
              onClick={() => { setShowCreateForm(false); setFormError(null); }}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {classrooms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-800 mb-1">Chưa có lớp học nào</p>
          <p className="text-xs text-slate-500 mb-4">Bắt đầu bằng việc tạo lớp học đầu tiên để giao bài và quản lý học sinh.</p>
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Tạo lớp đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Class selector column */}
          <div className="lg:col-span-4 space-y-2">
            {classrooms.map((cls) => {
              const isSelected = activeClass?.id === cls.id;
              const count = students.filter((s) => s.classroomId === cls.id).length;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedId(cls.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900 truncate">{cls.name}</span>
                    <span className="font-mono text-xs text-blue-700 shrink-0">{cls.joinCode}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                    <span>{cls.grade}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cls.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{count} học sinh</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active class roster */}
          {activeClass && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{activeClass.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500">
                    <span>{activeClass.grade}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeClass.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>Năm học {activeClass.academicYear}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700">Mã lớp {activeClass.joinCode}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeClass.joinCode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {copiedCode === activeClass.joinCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        Đã sao chép
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Chép mã
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImport((v) => !v)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Nhập học sinh
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteClassroom(activeClass.id)}
                    aria-label={`Xóa lớp ${activeClass.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showImport && (
                <form onSubmit={handleImportRoster} className="p-5 bg-slate-50 border-b border-slate-200 space-y-3">
                  <label className="block text-sm">
                    <span className="font-medium text-slate-800 block mb-1">
                      Dán danh sách học sinh (mỗi dòng một học sinh: Họ và tên | Mã HS | Email/SĐT)
                    </span>
                    <textarea
                      rows={4}
                      value={rosterText}
                      onChange={(e) => setRosterText(e.target.value)}
                      placeholder={'Nguyễn Văn An | HS1207 | vanan@thpt.edu.vn\nLê Thị Bình | HS1208 | 0901234567'}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none font-mono"
                    />
                  </label>
                  {rosterError && <p role="alert" className="text-xs text-red-600">{rosterError}</p>}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                    >
                      Thêm vào lớp
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowImport(false); setRosterError(null); }}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Đóng
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="py-3 px-5 w-14">STT</th>
                      <th className="py-3 px-4">Họ và tên</th>
                      <th className="py-3 px-4">Mã học sinh</th>
                      <th className="py-3 px-4">Liên hệ</th>
                      <th className="py-3 px-5 text-right w-20">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeStudents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                          Lớp chưa có học sinh. Nhấn "Nhập học sinh" để thêm nhanh danh sách.
                        </td>
                      </tr>
                    ) : (
                      activeStudents.map((st, idx) => (
                        <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-5 font-mono text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="py-3 px-4 font-medium text-slate-900">{st.fullName}</td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">{st.studentCode}</td>
                          <td className="py-3 px-4 text-xs text-slate-500">{st.contact || '—'}</td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => onRemoveStudent(activeClass.id, st.id)}
                              aria-label={`Xóa học sinh ${st.fullName}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
