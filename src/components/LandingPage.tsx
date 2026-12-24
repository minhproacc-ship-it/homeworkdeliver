import { ArrowRight } from 'lucide-react';
import {
  EXAM_SHEET_IMAGE,
  GRADING_TABLET_IMAGE,
  HERO_IMAGE,
} from '../data/seedData';
import { HolidayLightsBar, Snowfall } from './FestiveDecor';
import { SafeImage } from './SafeImage';

interface LandingPageProps {
  onOpenAuth: () => void;
  onStartTeacher: () => void;
  onStartStudent: () => void;
}

export function LandingPage({
  onOpenAuth,
  onStartTeacher,
  onStartStudent,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#faf8f4] text-slate-900 flex flex-col">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-pine-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-bold tracking-tight text-pine-800 whitespace-nowrap shrink-0"
          >
            GiaoBài
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Điều hướng chính">
            <a href="#tinh-nang" className="hover:text-pine-800 transition-colors whitespace-nowrap shrink-0">
              Tính năng
            </a>
            <a href="#quy-trinh" className="hover:text-pine-800 transition-colors whitespace-nowrap shrink-0">
              Quy trình
            </a>
            <a href="#huong-dan" className="hover:text-pine-800 transition-colors whitespace-nowrap shrink-0">
              Hướng dẫn
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 text-sm font-medium text-white bg-cranberry-600 hover:bg-cranberry-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Đăng nhập
            </button>
          </div>
        </div>
        <HolidayLightsBar />
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="relative overflow-hidden border-b border-pine-100 bg-gradient-to-b from-pine-50/75 via-snow-50 to-snow-50">
          <Snowfall count={28} variant="light" className="absolute inset-0 z-0" />

          <div className="relative z-10 max-w-6xl mx-auto px-6 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-cranberry-700 mb-3">
                Giáng sinh 2026 · Nền tảng dạy và học cho giáo viên Việt Nam
              </p>
              <h1 className="text-[clamp(2.15rem,4vw,3.35rem)] font-bold leading-[1.12] tracking-tight text-pine-900 mb-5">
                Giao bài tập và tạo đề thi trắc nghiệm trong vài phút
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-[54ch] mb-8">
                Quản lý danh sách lớp, tách đề thi tự động từ Word hoặc PDF, chấm bài tự luận kèm bảng tiêu chí và theo dõi phổ điểm trong không gian học tập ấm áp mùa lễ hội.
              </p>

              <div className="flex flex-wrap items-center gap-3 mb-7">
                <button
                  type="button"
                  onClick={onStartTeacher}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-cranberry-600 hover:bg-cranberry-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  Vào trang Giáo viên
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onStartStudent}
                  className="px-5 py-3 text-sm font-medium text-pine-800 bg-white border border-pine-200 hover:border-pine-500 hover:bg-pine-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Vào cổng Học sinh
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>Bắt đầu từ trang trống</span>
                <span aria-hidden="true" className="text-gold-500">·</span>
                <span>Tự động chấm điểm</span>
                <span aria-hidden="true" className="text-gold-500">·</span>
                <span>Xuất file CSV tiếng Việt</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-pine-200/80 bg-pine-50 shadow-sm">
                <SafeImage
                  src={HERO_IMAGE}
                  alt="Không gian bàn học mùa Giáng sinh với laptop, máy tính bảng, cành thông xanh và đèn vàng ấm"
                  className="w-full h-full object-cover"
                  fallbackLabel="Không gian giảng dạy GiaoBài"
                />
              </div>
            </div>
          </div>

          {/* 4-column full-width KPI strip */}
          <div className="relative z-10 border-t border-pine-100 bg-white">
            <div className="max-w-6xl mx-auto px-6 py-7 grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <p className="text-2xl font-bold font-mono text-pine-900 tabular-nums">3 phút</p>
                <p className="text-xs text-slate-500 mt-1">Tách đề từ Word, PDF</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-pine-900 tabular-nums">100%</p>
                <p className="text-xs text-slate-500 mt-1">Tự động chấm trắc nghiệm</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-pine-900 tabular-nums">0,25 đ</p>
                <p className="text-xs text-slate-500 mt-1">Chấm tự luận bằng rubric</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-mono text-pine-900 tabular-nums">1 chạm</p>
                <p className="text-xs text-slate-500 mt-1">Xuất bảng điểm CSV Excel</p>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Splits */}
        <section id="tinh-nang" className="max-w-6xl mx-auto px-6 py-20 space-y-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-pine-200/80 bg-snow-100">
                <SafeImage
                  src={EXAM_SHEET_IMAGE}
                  alt="Đề thi trắc nghiệm đặt trên bàn gỗ cùng nhánh thông Giáng sinh và ruy băng đỏ"
                  className="w-full h-full object-cover"
                  fallbackLabel="Tạo đề thi trắc nghiệm"
                />
              </div>
            </div>
            <div className="lg:col-span-6">
              <p className="text-xs font-medium text-cranberry-700 mb-2">Tạo đề thi thông minh</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-pine-900 leading-tight mb-4">
                Tải file Word/PDF hoặc dán đề, hệ thống tự nhận diện câu hỏi và đáp án
              </h2>
              <p className="text-[15px] text-slate-600 leading-relaxed mb-6">
                Hỗ trợ cấu trúc quen thuộc của giáo viên Việt Nam với tiền tố <span className="font-mono text-pine-800">Câu 1:</span>, phương án <span className="font-mono text-pine-800">A. B. C. D.</span>, tự nhận diện đáp án in đậm, gạch chân hoặc đánh dấu <span className="font-mono text-pine-800">*</span>.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-cranberry-600 mt-0.5">01</span>
                  <span>Tự động tạo liên kết chia sẻ và mã đề 6 ký tự dễ gửi vào nhóm lớp.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-cranberry-600 mt-0.5">02</span>
                  <span>Hỗ trợ trắc nghiệm, Đúng/Sai, trả lời ngắn và tự luận không giới hạn 100 câu.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-cranberry-600 mt-0.5">03</span>
                  <span>Ghi nhận số lần rời màn hình khi học sinh đang làm bài thi.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <p className="text-xs font-medium text-cranberry-700 mb-2">Chấm bài và thống kê</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-pine-900 leading-tight mb-4">
                Quản lý bài chờ chấm, nhập điểm rubric và nhận xét từng học sinh
              </h2>
              <p className="text-[15px] text-slate-600 leading-relaxed mb-6">
                Mọi bài nộp từ lớp học được gom gọn về một bảng duy nhất. Giáo viên lọc nhanh bài chờ chấm, chấm điểm theo từng tiêu chí và gửi lại nhận xét chi tiết ngay trên trình duyệt.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-cranberry-600 mt-0.5">01</span>
                  <span>Nhập danh sách học sinh hàng loạt bằng cách dán tên và mã số.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-cranberry-600 mt-0.5">02</span>
                  <span>Biểu đồ phổ điểm tự động cập nhật ngay khi có bài nộp mới.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-medium text-cranberry-600 mt-0.5">03</span>
                  <span>Lưu trữ an toàn trên Firebase Firestore theo tài khoản giáo viên.</span>
                </li>
              </ul>
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-pine-200/80 bg-snow-100">
                <SafeImage
                  src={GRADING_TABLET_IMAGE}
                  alt="Giáo viên dùng bút cảm ứng chấm bài trên máy tính bảng cạnh cành thông đèn vàng"
                  className="w-full h-full object-cover"
                  fallbackLabel="Chấm bài và nhận xét"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="quy-trinh" className="border-y border-pine-100 bg-pine-50/45">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="max-w-2xl mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-pine-900 mb-3">
                Ba bước bắt đầu ngay hôm nay
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Thiết kế tối giản để giáo viên và học sinh sử dụng thành thạo ngay từ buổi học đầu tiên.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              <div className="border-t border-gold-400/80 pt-5">
                <span className="font-mono text-sm font-medium text-cranberry-700">01</span>
                <h3 className="text-lg font-semibold text-pine-900 mt-2 mb-2">Tạo lớp và thêm học sinh</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Thiết lập tên lớp, môn học, nhận mã tham gia 6 ký tự và dán danh sách học sinh từ Excel chỉ trong một thao tác.
                </p>
              </div>
              <div className="border-t border-gold-400/80 pt-5">
                <span className="font-mono text-sm font-medium text-cranberry-700">02</span>
                <h3 className="text-lg font-semibold text-pine-900 mt-2 mb-2">Giao bài hoặc phát hành đề</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Soạn bài tập tự luận có hạn nộp hoặc dùng trình tải Word/PDF để xuất bản bài kiểm tra online nhanh chóng.
                </p>
              </div>
              <div className="border-t border-gold-400/80 pt-5">
                <span className="font-mono text-sm font-medium text-cranberry-700">03</span>
                <h3 className="text-lg font-semibold text-pine-900 mt-2 mb-2">Thu bài, chấm và báo cáo</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Học sinh nhận điểm và lời giải ngay sau khi nộp trắc nghiệm; giáo viên xem phổ điểm và xuất bảng điểm CSV.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Guide / Festive Evergreen CTA Band */}
        <section id="huong-dan" className="relative overflow-hidden border-t border-pine-800 bg-pine-900 text-white">
          <Snowfall count={22} variant="dark" className="absolute inset-0 z-0" />
          <div className="relative z-10 max-w-6xl mx-auto px-6 py-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-gold-300 mb-2">
                Chúc mừng Giáng sinh và năm mới an lành
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold mb-3">
                Sẵn sàng số hóa lớp học của bạn
              </h2>
              <p className="text-sm text-pine-100/90 leading-relaxed">
                Đăng nhập bằng tài khoản Google để đồng bộ dữ liệu trên đám mây, hoặc bắt đầu tạo lớp học và đề thi từ trang trống ngay bây giờ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-3 text-sm font-medium text-white bg-cranberry-600 hover:bg-cranberry-500 rounded-lg transition-colors whitespace-nowrap"
              >
                Đăng nhập Google
              </button>
              <button
                type="button"
                onClick={onStartTeacher}
                className="px-5 py-3 text-sm font-medium text-snow-50 border border-gold-300/60 hover:border-gold-300 hover:bg-pine-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Bắt đầu ngay
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-pine-100">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 GiaoBài · Phiên bản Giáng sinh. Nền tảng giao bài tập và kiểm tra trực tuyến.</p>
          <div className="flex items-center gap-6">
            <a href="#tinh-nang" className="hover:text-pine-800 transition-colors">Tính năng</a>
            <a href="#quy-trinh" className="hover:text-pine-800 transition-colors">Quy trình</a>
            <a href="#huong-dan" className="hover:text-pine-800 transition-colors">Hướng dẫn</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
