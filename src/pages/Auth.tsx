import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Trash2, MapPin, X, Check, Phone, MessageCircle, Receipt, Menu, Play } from "lucide-react";
import { toast } from "sonner";
import { resolveStudentColor } from "@/lib/studentColor";
import { cn } from "@/lib/utils";

/* =====================================================================
   NỘI DUNG TRANG: sửa ở đây, không cần đụng vào phần giao diện bên dưới.
   Lưu ý: số liệu (stats) và cảm nhận (FEEDBACKS) đang là nội dung mẫu.
   Hãy thay bằng số liệu và lời nhận xét thật của lớp bạn trước khi đăng công khai.
   Thông tin liên hệ để trống, hoặc stats / FEEDBACKS để mảng rỗng [], thì phần đó tự ẩn.
   ===================================================================== */

// MÀU CHỦ ĐẠO: đổi một dòng này là cả trang đổi theo. Nên chọn màu đậm để chữ dễ đọc.
const BRAND = "#86235F"; // màu mận

const SITE = {
  brand: "Apex Academy",
  stats: [
    { value: "5,000+", label: "Học viên theo học" },
    { value: "94.5%", label: "Đạt điểm Giỏi/Xuất sắc" },
  ],
  teacher: {
    name: "", // ví dụ: "Thầy Nguyễn Văn A"
    role: "Giáo viên Toán THPT",
    photo: "", // đường dẫn ảnh chân dung, để trống thì hiện biểu tượng ∫
  },
  // Thông tin liên hệ lấy từ trang /lop-hoc.
  // Dán link Facebook vào "facebook" để hiện mục Facebook ở chân trang (để trống thì tự ẩn).
  contact: {
    phone: "0868994242",
    zalo: "0868994242",
    facebook: "",
    address: "Buôn Ma Thuột, Đăk Lăk",
    maps: "https://maps.app.goo.gl/f8RQ6jaur4ZyfSk38", // bấm vào địa chỉ sẽ mở Google Maps
  },
};

const FEATURES = [
  { id: "live", title: "Vào lớp học trực tuyến", body: "Tham gia lớp Live đúng lịch, có video xem lại khi cần ôn." },
  { id: "exam", title: "Bài tập và đề thi online", body: "Làm bài ngay trên hệ thống, nộp xong xem được kết quả và lời giải chi tiết." },
  { id: "schedule", title: "Lịch học rõ ràng", body: "Xem các ca học trong tuần của từng lớp, không lo nhầm giờ." },
  { id: "fee", title: "Học phí minh bạch", body: "Học phí từng lớp được công khai, hóa đơn cập nhật ngay trong tài khoản." },
];

const STEPS = [
  { n: "1", title: "Đánh giá năng lực đầu vào", body: "Học sinh làm bài test chuẩn hóa để thầy cô nắm chính xác phần kiến thức đang bị hổng." },
  { n: "2", title: "Học trực tuyến và chữa bài tập", body: "Tham gia lớp Live tương tác, có video xem lại và kho lời giải bài tập chi tiết dùng bất cứ lúc nào." },
  { n: "3", title: "Thi thử và tối ưu điểm số", body: "Luyện liên tục với đề thi thử đúng cấu trúc của Bộ Giáo dục, làm quen áp lực phòng thi." },
];

// Giới thiệu chương trình Toán ba khối THPT (không phải riêng các lớp đang mở).
// Màu khối 10 và 12 khớp thời khóa biểu ở trang /lop-hoc.
const GRADES = [
  {
    grade: "10",
    title: "Nền tảng Toán THPT",
    color: "#4F46E5",
    tint: "#EEF0FF",
    ink: "#2E2A9E",
    goal: "Làm quen cách học bậc THPT và xây nền vững cho cả ba năm, hiểu bản chất thay vì học thuộc dạng bài.",
    formula: <>a² = b² + c² − 2bc·cos A</>,
    formulaName: "Định lý côsin",
    topics: ["Mệnh đề và tập hợp", "Bất phương trình bậc nhất hai ẩn", "Hệ thức lượng trong tam giác", "Vectơ", "Số đặc trưng của mẫu số liệu", "Hàm số, đồ thị và ứng dụng", "Tọa độ trong mặt phẳng", "Đại số tổ hợp", "Xác suất cổ điển"],
  },
  {
    grade: "11",
    title: "Nâng cao và mở rộng",
    color: "#E4572E",
    tint: "#FDEBE5",
    ink: "#9E3414",
    goal: "Mở rộng sang lượng giác, giới hạn, đạo hàm và hình học không gian, những phần là nền cho năm lớp 12.",
    formula: <>(sin x)′ = cos x</>,
    formulaName: "Đạo hàm của hàm số lượng giác",
    topics: ["Hàm số lượng giác và phương trình lượng giác", "Dãy số, cấp số cộng, cấp số nhân", "Mẫu số liệu ghép nhóm", "Quan hệ song song trong không gian", "Giới hạn và hàm số liên tục", "Hàm số mũ và hàm số lôgarit", "Quan hệ vuông góc trong không gian", "Các quy tắc tính xác suất", "Đạo hàm"],
  },
  {
    grade: "12",
    title: "Chinh phục điểm 9 trở lên",
    color: "#0F9D8A",
    tint: "#E3F6F2",
    ink: "#0B6B5E",
    goal: "Ôn trọng tâm theo cấu trúc đề tốt nghiệp THPT và luyện các câu phân loại để lấy điểm 9 trở lên.",
    formula: (
      <>
        ∫<sub className="text-xs not-italic">a</sub>
        <sup className="text-xs not-italic">b</sup> f(x) dx = F(b) − F(a)
      </>
    ),
    formulaName: "Công thức Newton – Leibniz",
    topics: ["Ứng dụng đạo hàm, khảo sát hàm số", "Vectơ và tọa độ trong không gian", "Số đặc trưng đo độ phân tán của mẫu số liệu ghép nhóm", "Nguyên hàm và tích phân", "Mặt phẳng, đường thẳng, mặt cầu trong không gian", "Xác suất có điều kiện"],
  },
];

const PILLARS = [
  { title: "Hiểu bản chất trước, làm bài sau", body: "Mỗi dạng bài được dẫn từ khái niệm gốc, nên học sinh tự suy ra cách làm thay vì nhớ mẹo." },
  { title: "Đề bám sát cấu trúc đề thi", body: "Bài tập và đề thi thử được chọn theo cấu trúc đề tốt nghiệp THPT hiện hành." },
  { title: "Chữa bài kỹ sau mỗi buổi", body: "Lỗi sai được phân tích cụ thể, kèm lời giải để học sinh xem lại ở nhà." },
  { title: "Đồng hành đến khi vững", body: "Học sinh mất gốc vẫn theo được nếu giữ nhịp học đều, thầy cô điều chỉnh tốc độ theo từng em." },
];

const FEEDBACKS = [
  {
    name: "Trần Tuấn Anh",
    initials: "TA",
    role: "Cựu học sinh lớp 12, đậu ĐH Bách Khoa",
    quote: "Nhờ phương pháp dạy tư duy bản chất của thầy, em từ một học sinh sợ hình không gian đã tự tin làm trọn vẹn câu phân loại trong đề thi đại học vừa rồi để đạt 9.6 điểm Toán.",
  },
  {
    name: "Lê Minh Huyền",
    initials: "MH",
    role: "Học sinh lớp 11, THPT Chuyên Hà Nội - Amsterdam",
    quote: "Giao diện lớp học siêu mượt, phần lịch học rảnh rỗi tự chọn linh hoạt giúp em cân bằng được lịch học trên trường. Tài liệu ôn tập thì sát đề thi thực tế cực kỳ ạ!",
  },
];

// 🌟 DỮ LIỆU TĨNH
const VIETNAM_PROVINCES = [
  "An Giang", "Bà Rịa - Vũng Tàu", "Bắc Giang", "Bắc Kạn", "Bạc Liêu", "Bắc Ninh", "Bến Tre", "Bình Định", "Bình Dương", "Bình Phước", "Bình Thuận", "Cà Mau", "Cần Thơ", "Cao Bằng", "Đà Nẵng", "Đắc Lắc", "Đắc Nông", "Điện Biên", "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Giang", "Hà Nam", "Hà Nội", "Hà Tĩnh", "Hải Dương", "Hải Phòng", "Hậu Giang", "Hòa Bình", "Hưng Yên", "Khánh Hòa", "Kiên Giang", "Kon Tum", "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Long An", "Nam Định", "Nghệ An", "Ninh Bình", "Ninh Thuận", "Phú Thọ", "Phú Yên", "Quảng Bình", "Quảng Nam", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sóc Trăng", "Sơn La", "Tây Ninh", "Thái Bình", "Thái Nguyên", "Thanh Hóa", "Thừa Thiên Huế", "Tiền Giang", "TP Hồ Chí Minh", "Trà Vinh", "Tuyên Quang", "Vĩnh Long", "Vĩnh Phúc", "Yên Bái"
];

const WEEK_DAYS = [
  { key: "monday", label: "Thứ 2" },
  { key: "tuesday", label: "Thứ 3" },
  { key: "wednesday", label: "Thứ 4" },
  { key: "thursday", label: "Thứ 5" },
  { key: "friday", label: "Thứ 6" },
  { key: "saturday", label: "Thứ 7" },
  { key: "sunday", label: "Chủ Nhật" },
];

// Các mục trên thanh điều hướng (cuộn tới phần tương ứng)
const NAV = [
  { id: "features", label: "Hệ thống học tập" },
  { id: "classes", label: "Chương trình" },
  { id: "workflow", label: "Lộ trình" },
  { id: "teacher", label: "Giáo viên" },
  { id: "feedbacks", label: "Cảm nhận" },
].filter((n) => n.id !== "feedbacks" || FEEDBACKS.length > 0);

// Khối lớp trong form học thử. Giá trị lưu giữ nguyên như bản chọn trong danh sách cũ.
const GRADE_OPTIONS = [
  ...[6, 7, 8, 9, 10, 11, 12].map((n) => ({ value: `Lớp ${n}`, label: `Lớp ${n}` })),
  { value: "Luyện thi Đại học", label: "Ôn thi Đại học / Khác" },
];

/* ---------------------------- MÀU VÀ KIỂU DÙNG CHUNG ----------------------------
   Ý tưởng: trang vở Toán. Giấy ô ly, mực màu mận, bút đỏ chấm bài, bút dạ vàng.
   Mọi sắc độ đều pha từ BRAND nên đổi màu một chỗ là đủ. */

// Chọn chữ sáng hay tối để luôn đọc rõ trên màu nền bất kỳ
const inkOn = (c: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? "#1C0E17" : "#ffffff";
};

const THEME = {
  "--brand": BRAND,
  "--on-brand": inkOn(BRAND),
  "--brand-hover": `color-mix(in srgb, ${BRAND} 82%, #000)`,
  "--ink": `color-mix(in srgb, ${BRAND} 26%, #12070e)`,
  "--muted": `color-mix(in srgb, ${BRAND} 20%, #625c66)`,
  "--paper": `color-mix(in srgb, ${BRAND} 3%, #fff)`,
  "--tint": `color-mix(in srgb, ${BRAND} 8%, #fff)`,
  "--line": `color-mix(in srgb, ${BRAND} 15%, #fff)`,
  "--glass": `color-mix(in srgb, ${BRAND} 3%, rgb(255 255 255 / .88))`,
  "--grid": `color-mix(in srgb, ${BRAND} 6%, transparent)`,
  "--grid-strong": `color-mix(in srgb, ${BRAND} 13%, transparent)`,
  "--ring": `color-mix(in srgb, ${BRAND} 32%, transparent)`,
  "--sun": "#FFD449",
  "--pen": "#E5383B",
} as CSSProperties;

const DISPLAY = "font-['Bricolage_Grotesque','Be_Vietnam_Pro',sans-serif]";
const MATH = "font-['Cambria_Math','STIX_Two_Math','Times_New_Roman',serif] italic";
const SVG_MATH = "'Cambria Math', 'STIX Two Math', 'Times New Roman', serif";
const WRAP = "mx-auto w-full max-w-[75rem] px-5 sm:px-8";
const SECTION = "scroll-mt-[6.5rem] py-16 sm:py-24 md:scroll-mt-16"; // chừa đúng chiều cao thanh đầu trang khi cuộn tới
const H2 = `${DISPLAY} text-balance text-[clamp(2rem,4.4vw,3.25rem)] font-bold leading-[1.14] tracking-[-0.02em]`;
const LEAD = "mt-4 max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2";
const PRIMARY = "rounded-full bg-[var(--brand)] font-semibold text-[var(--on-brand)] shadow-none hover:bg-[var(--brand-hover)] focus-visible:ring-[var(--brand)]";
const OUTLINE = "rounded-full border-[var(--line)] bg-white font-semibold text-[var(--ink)] shadow-none hover:bg-[var(--tint)] hover:text-[var(--ink)] focus-visible:ring-[var(--brand)]";
const NAV_LINK = `inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--tint)] hover:text-[var(--ink)] ${FOCUS}`;
const MENU_LINK = `flex h-12 items-center rounded-xl px-4 text-left text-base font-medium hover:bg-[var(--tint)] ${FOCUS}`;
const FOOT_LINK = "inline-flex items-center gap-2.5 rounded text-left text-white/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sun)]";
const FIELD = "h-11 rounded-xl border-[var(--line)] bg-white text-base shadow-none focus-visible:border-[var(--brand)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-0 sm:text-sm";
const SELECT = "h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-base focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] sm:text-sm";
const LABEL = "text-sm font-medium";
const BACKDROP = "apex-fade fixed inset-0 z-50 flex items-end justify-center bg-[rgb(28_8_20/0.55)] backdrop-blur-sm sm:items-center sm:p-6";
const SHEET = "apex-rise relative flex max-h-[calc(100dvh-2.5rem)] w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:rounded-[1.75rem]";
const CLOSE = `absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--tint)] hover:text-[var(--ink)] ${FOCUS}`;

/* ------------------------------------ LOGO ------------------------------------ */
// "Apex" là đỉnh: một parabol với điểm đỉnh được đánh dấu
const LogoMark = ({ className, invert }: { className?: string; invert?: boolean }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden>
    <rect width="36" height="36" rx="11" fill={invert ? "var(--on-brand)" : "var(--brand)"} />
    <path d="M7 29Q18-9 29 29" fill="none" stroke={invert ? "var(--brand)" : "var(--on-brand)"} strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="18" cy="10" r="3.8" fill="var(--sun)" />
  </svg>
);

/* ------------- ĐIỂM NHẤN ĐẦU TRANG: khảo sát hàm số y = x³ − 3x ------------- */
const LAB = { W: 440, H: 260, CX: 220, CY: 130, SX: 84, SY: 27 };
const f = (x: number) => x * x * x - 3 * x;
const df = (x: number) => 3 * x * x - 3;
const toX = (x: number) => LAB.CX + x * LAB.SX;
const toY = (y: number) => LAB.CY - y * LAB.SY;
const CURVE = Array.from({ length: 89 }, (_, i) => {
  const x = -2.2 + (4.4 * i) / 88;
  return `${i ? "L" : "M"}${toX(x).toFixed(1)},${toY(f(x)).toFixed(1)}`;
}).join(" ");
// Số viết kiểu Việt Nam: dấu phẩy thập phân, dấu trừ đúng chuẩn
const num = (v: number) => {
  const r = Math.round(v * 100) / 100;
  if (r === 0) return "0";
  return `${r < 0 ? "−" : ""}${Math.abs(r).toFixed(2).replace(".", ",")}`;
};

// Bảng biến thiên: cột tương ứng −∞, −1, 1, +∞
const COL = { L: 78, A: 180, B: 310, R: 412 };

const VariationTable = ({ x, flat }: { x: number; flat: boolean }) => {
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const at = x <= -1 ? lerp(COL.L + 20, COL.A, x + 2) : x <= 1 ? lerp(COL.A, COL.B, (x + 1) / 2) : lerp(COL.B, COL.R - 20, x - 1);
  const zone = flat ? -1 : x < -1 ? 0 : x < 1 ? 1 : 2; // khoảng đang đứng
  const root = flat ? (x < 0 ? COL.A : COL.B) : 0; // đang đứng ở nghiệm nào của y′
  const signs = [
    { s: "+", cx: (COL.L + COL.A) / 2 },
    { s: "−", cx: (COL.A + COL.B) / 2 },
    { s: "+", cx: (COL.B + COL.R) / 2 },
  ];
  // Mũi tên lên, xuống, lên (vẽ cả đầu mũi tên bằng đường nét để trình duyệt nào cũng giống nhau)
  const arrows = [
    [COL.L + 18, 110, COL.A - 18, 80],
    [COL.A + 18, 80, COL.B - 22, 110],
    [COL.B + 22, 110, COL.R - 22, 80],
  ].map(([x1, y1, x2, y2]) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const tip = (turn: number) => `${x2 - 8 * Math.cos(a + turn)},${y2 - 8 * Math.sin(a + turn)}`;
    return `M${x1},${y1} L${x2},${y2} M${tip(-0.5)} L${x2},${y2} L${tip(0.5)}`;
  });
  // Viền trắng quanh chữ để đường đánh dấu không gạch ngang qua số
  const halo = { paintOrder: "stroke" as const, stroke: "#fff", strokeWidth: 6 };

  return (
    <svg viewBox="0 0 440 132" role="img" aria-label="Bảng biến thiên của hàm số y = x³ − 3x: tăng, giảm rồi tăng, cực đại bằng 2 tại x = −1, cực tiểu bằng −2 tại x = 1" className="block h-auto w-full">
      <path d="M0,30 H440 M0,60 H440 M44,0 V132" stroke="var(--line)" strokeWidth="1.2" fill="none" />
      <line x1={at} x2={at} y1="33" y2="130" stroke="var(--pen)" strokeWidth="1.5" strokeDasharray="4 3" />
      {arrows.map((d, i) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={zone === i ? "var(--brand)" : "var(--muted)"}
          strokeOpacity={zone === i ? 1 : 0.6}
          strokeWidth={zone === i ? 2.6 : 1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <g fontFamily={SVG_MATH} fontSize="15" fill="var(--ink)" textAnchor="middle">
        <g fontStyle="italic">
          <text x="22" y="20">x</text>
          <text x="22" y="50">y′</text>
          <text x="22" y="101">y</text>
        </g>
        <text x={COL.L} y="20">−∞</text>
        <text x={COL.A} y="20">−1</text>
        <text x={COL.B} y="20">1</text>
        <text x={COL.R} y="20">+∞</text>
        {signs.map((g, i) => (
          <g key={g.cx}>
            <circle cx={g.cx} cy="45" r="11" fill={zone === i ? "var(--brand)" : "#fff"} />
            <text x={g.cx} y="50" fill={zone === i ? "var(--on-brand)" : "var(--ink)"}>{g.s}</text>
          </g>
        ))}
        {[COL.A, COL.B].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="45" r="11" fill={root === cx ? "var(--pen)" : "#fff"} />
            <text x={cx} y="50" fill={root === cx ? "#fff" : "var(--ink)"}>0</text>
          </g>
        ))}
        <text x={COL.L} y="120" {...halo}>−∞</text>
        <text x={COL.A} y="80" {...halo}>2</text>
        <text x={COL.B} y="120" {...halo}>−2</text>
        <text x={COL.R} y="80" {...halo}>+∞</text>
      </g>
    </svg>
  );
};

const FunctionLab = () => {
  const [x, setX] = useState(-2);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const sweep = useRef({ timer: 0, frame: 0 });

  const stopSweep = () => {
    window.clearTimeout(sweep.current.timer);
    cancelAnimationFrame(sweep.current.frame);
  };

  // Lúc mới mở trang: điểm M leo từ x = −2 lên đỉnh (x = −1) đúng một lần rồi dừng.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setX(-1);
      return;
    }
    let start = 0;
    const tick = (t: number) => {
      if (!start) start = t;
      const p = Math.min(1, (t - start) / 1800);
      setX(-2 + (1 - Math.pow(1 - p, 3)));
      if (p < 1) sweep.current.frame = requestAnimationFrame(tick);
    };
    sweep.current.timer = window.setTimeout(() => {
      sweep.current.frame = requestAnimationFrame(tick);
    }, 700);
    return stopSweep;
  }, []);

  const moveTo = (clientX: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box?.width) return;
    stopSweep();
    const raw = (((clientX - box.left) / box.width) * LAB.W - LAB.CX) / LAB.SX;
    let v = Math.min(2, Math.max(-2, raw));
    if (Math.abs(Math.abs(v) - 1) < 0.07) v = Math.sign(v); // hút vào cực trị để thấy y′ = 0
    setX(Math.round(v * 100) / 100);
  };

  const slope = df(x);
  const flat = Math.abs(slope) < 0.05;
  const px = toX(x);
  const py = toY(f(x));
  // Đoạn tiếp tuyến dài cố định trên màn hình
  const len = Math.hypot(LAB.SX, slope * LAB.SY);
  const ux = (LAB.SX / len) * 72;
  const uy = ((-slope * LAB.SY) / len) * 72;
  const note = flat
    ? `Tiếp tuyến nằm ngang: hàm số đạt ${x < 0 ? "cực đại" : "cực tiểu"}.`
    : slope > 0
      ? "Đạo hàm dương: hàm số đang đồng biến, đồ thị đi lên."
      : "Đạo hàm âm: hàm số đang nghịch biến, đồ thị đi xuống.";

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-[var(--line)] bg-white shadow-[0_32px_64px_-40px_var(--ring)]">
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--line)] px-5 py-3">
        <p className={`${MATH} text-xl`}>y = x³ − 3x</p>
        <p className="text-xs text-[var(--muted)]">Kéo điểm đỏ trên đồ thị</p>
      </div>

      <div className="apex-paper relative">
        <span aria-hidden className="absolute inset-y-0 left-6 w-px bg-[var(--pen)] opacity-50" />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${LAB.W} ${LAB.H}`}
          role="img"
          aria-label="Đồ thị hàm số y = x³ − 3x và tiếp tuyến tại điểm đang chọn"
          className="relative block h-auto w-full cursor-crosshair touch-pan-y select-none"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            moveTo(e.clientX);
          }}
          onPointerMove={(e) => {
            // Chuột: rê là chạy theo. Cảm ứng: cần giữ và kéo.
            if (dragging.current || e.pointerType === "mouse") moveTo(e.clientX);
          }}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* đường gióng từ hai điểm cực trị */}
          <g fill="none" stroke="var(--muted)" strokeDasharray="4 4" opacity="0.6">
            <path d={`M${toX(-1)},${toY(0)} V${toY(2)} H${toX(0)}`} />
            <path d={`M${toX(1)},${toY(0)} V${toY(-2)} H${toX(0)}`} />
          </g>
          {/* hai trục tọa độ */}
          <g fill="none" stroke="var(--ink)" strokeWidth="1.3">
            <path d={`M14,${toY(0)} H${LAB.W - 14} m-6,-4 l6,4 l-6,4`} />
            <path d={`M${toX(0)},${LAB.H - 6} V8 m-4,6 l4,-6 l4,6`} />
          </g>
          <g fontFamily={SVG_MATH} fontSize="13" fill="var(--muted)">
            <text x={LAB.W - 22} y={toY(0) + 18} fontStyle="italic">x</text>
            <text x={toX(0) + 10} y="16" fontStyle="italic">y</text>
            <text x={toX(0) - 14} y={toY(0) + 16}>O</text>
            <text x={toX(-1)} y={toY(0) + 16} textAnchor="middle">−1</text>
            <text x={toX(1)} y={toY(0) - 7} textAnchor="middle">1</text>
            <text x={toX(0) + 7} y={toY(2) + 4}>2</text>
            <text x={toX(0) - 7} y={toY(-2) + 4} textAnchor="end">−2</text>
          </g>
          <path d={CURVE} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <line x1={px - ux} y1={py - uy} x2={px + ux} y2={py + uy} stroke="var(--pen)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx={px} cy={py} r="14" fill="var(--pen)" opacity="0.16" />
          <circle cx={px} cy={py} r="6.5" fill="var(--pen)" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>

      <div className="border-t border-[var(--line)] pb-3 pt-2">
        {/* Thanh trượt canh đúng theo trục x: con trượt nằm thẳng dưới điểm đỏ */}
        <div style={{ paddingInline: `calc(${(toX(-2) / LAB.W) * 100}% - 8px)` }}>
          <input
            type="range"
            min={-2}
            max={2}
            step={0.05}
            value={x}
            onChange={(e) => {
              stopSweep();
              setX(Number(e.target.value));
            }}
            aria-label="Di chuyển điểm trên đồ thị theo hoành độ x"
            aria-valuetext={`x bằng ${num(x)}, đạo hàm bằng ${num(slope)}`}
            className="block h-6 w-full cursor-pointer accent-[var(--brand)]"
          />
        </div>
        <div className="px-5">
          <p className="flex flex-wrap gap-x-6 text-sm font-semibold tabular-nums">
            <span>x = {num(x)}</span>
            <span>y′ = {num(slope)}</span>
          </p>
          <p className="mt-0.5 min-h-[2.5rem] text-sm text-[var(--muted)] sm:min-h-[1.25rem]">{note}</p>
        </div>
      </div>

      <div className="border-t border-[var(--line)] px-1.5 py-1">
        <VariationTable x={x} flat={flat} />
      </div>
    </div>
  );
};

/* ------------------- HÌNH MINH HỌA CHO BỐN Ô "HỆ THỐNG HỌC TẬP" ------------------- */
const FeatureVisual = ({ id }: { id: string }) => {
  if (id === "live")
    return (
      <div aria-hidden className="relative h-48 overflow-hidden rounded-2xl bg-[var(--ink)] text-white sm:h-56">
        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--pen)] px-2.5 py-1 text-xs font-semibold">
          <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" /> Trực tiếp
        </span>
        <p className={`${MATH} absolute inset-0 grid place-items-center text-3xl text-white/90 sm:text-4xl`}>∫ 2x dx = x² + C</p>
        <div className="absolute inset-x-4 bottom-3.5 flex items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--sun)] text-[var(--ink)]">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
            <span className="block h-full w-2/5 rounded-full bg-[var(--sun)]" />
          </span>
        </div>
      </div>
    );

  // Phiếu trả lời trắc nghiệm
  if (id === "exam")
    return (
      <div aria-hidden className="flex h-48 flex-col justify-center gap-3 rounded-2xl bg-[var(--paper)] px-4 sm:h-56 sm:px-6">
        {[1, 0, 3, 2].map((picked, row) => (
          <div key={row} className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[var(--muted)]">Câu {row + 1}</span>
            <span className="flex gap-2">
              {["A", "B", "C", "D"].map((l, i) => (
                <span
                  key={l}
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold",
                    i === picked ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]" : "border-[var(--line)] bg-white text-[var(--muted)]"
                  )}
                >
                  {l}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    );

  // Dải tuần, tô ngày hôm nay
  if (id === "schedule") {
    const today = (new Date().getDay() + 6) % 7;
    return (
      <div aria-hidden className="flex h-40 items-stretch gap-1.5 sm:h-44">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d, i) => (
          <div
            key={d}
            className={cn(
              "flex flex-1 flex-col items-center justify-between rounded-xl py-3 text-xs font-semibold",
              i === today ? "bg-[var(--brand)] text-[var(--on-brand)]" : "bg-[var(--paper)] text-[var(--muted)]"
            )}
          >
            {d}
            <span className={cn("h-2 w-2 rounded-full", i === today ? "bg-[var(--sun)]" : "bg-[var(--line)]")} />
          </div>
        ))}
      </div>
    );
  }

  // Tờ hóa đơn (chỉ là hình minh họa, không có số liệu)
  if (id === "fee")
    return (
      <div aria-hidden className="flex h-40 items-center justify-center sm:h-44">
        <div className="w-full max-w-sm -rotate-2 rounded-2xl bg-white p-5 shadow-[0_20px_40px_-28px_var(--ring)]">
          <div className="flex items-center justify-between">
            <Receipt className="h-5 w-5 text-[var(--brand)]" />
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#0F9D8A] text-white">
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
          </div>
          <div className="mt-3 space-y-2.5">
            {["w-3/5", "w-2/5"].map((w) => (
              <div key={w} className="flex items-center justify-between gap-6">
                <span className={cn("h-2 rounded-full bg-[var(--line)]", w)} />
                <span className="h-2 w-14 rounded-full bg-[var(--line)]" />
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-between border-t border-dashed border-[var(--line)] pt-3">
            <span className="h-2.5 w-20 rounded-full bg-[var(--ink)]" />
            <span className="h-2.5 w-16 rounded-full bg-[var(--brand)]" />
          </div>
        </div>
      </div>
    );

  return null;
};

const FEATURE_TILE: Record<string, string> = {
  live: "bg-[var(--brand)] text-[var(--on-brand)] lg:col-span-7",
  exam: "border border-[var(--line)] bg-white lg:col-span-5",
  schedule: "border border-[var(--line)] bg-white lg:col-span-5",
  fee: "bg-[var(--tint)] lg:col-span-7",
};

// Ba bậc thang cao dần: càng học càng lên
const STEP_STYLES = [
  "border border-[var(--line)] bg-white md:min-h-[16rem]",
  "bg-[var(--tint)] md:min-h-[19.5rem]",
  "bg-[var(--brand)] text-[var(--on-brand)] md:min-h-[23rem]",
];

// Đầu mỗi bước trong form: số thứ tự + tiêu đề
const StepHead = ({ n, title }: { n: number; title: string }) => (
  <h4 className="flex items-center gap-3 text-base font-semibold">
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--tint)] text-sm font-bold text-[var(--brand)]">{n}</span>
    {title}
  </h4>
);

const Required = () => <span className="text-[var(--pen)]">*</span>;

const scrollToId = (id: string) => {
  // Dự án dùng HashRouter nên không dùng link neo "#...". Cuộn bằng code.
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

type ContactInfo = { phone: string; zalo: string; facebook: string; address: string; maps: string };
const isUrl = (s: string) => /^https?:\/\//i.test(s.trim());
// Chuỗi trông giống đường dẫn (có tên miền); "Apex Academy" thì không phải
const looksLikeUrl = (s: string) => /^(https?:\/\/)?[^\s/]+\.[^\s]{2,}/i.test(s.trim());
const withProtocol = (s: string) => (isUrl(s) ? s.trim() : `https://${s.trim()}`);

// Biến thông tin liên hệ thô thành các link và nhãn hiển thị
const buildContact = (c: ContactInfo) => {
  const digitsOf = (s: string) => s.replace(/[^\d+]/g, "");
  const phoneHref = c.phone.trim() ? `tel:${digitsOf(c.phone)}` : "";
  const zaloHref = c.zalo.trim() ? (isUrl(c.zalo) ? c.zalo.trim() : `https://zalo.me/${digitsOf(c.zalo).replace(/^\+?84/, "0")}`) : "";
  const facebookHref = looksLikeUrl(c.facebook) ? withProtocol(c.facebook) : "";
  const addressIsUrl = isUrl(c.address);
  const mapsHref = looksLikeUrl(c.maps) ? withProtocol(c.maps) : addressIsUrl ? c.address.trim() : "";
  const addressText = addressIsUrl ? "" : c.address.trim();
  const d = c.phone.replace(/\D/g, "");
  // "0868994242" → "0868 994 242"
  const phoneLabel = d.length === 10 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : c.phone.trim();
  return { phoneHref, zaloHref, facebookHref, mapsHref, addressText, phoneLabel, hasContact: !!(phoneHref || zaloHref || facebookHref || addressText || mapsHref) };
};

const FacebookIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function ClassLandingPage() {
  const navigate = useNavigate();

  // Giao diện: menu trên màn hình nhỏ và khối lớp đang xem ở phần Chương trình
  const [menuOpen, setMenuOpen] = useState(false);
  const [gradeIndex, setGradeIndex] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Trên điện thoại: chỉ hiện nút cố định ở đáy khi không còn nút đăng ký nào khác trên màn hình
  const heroButtonsRef = useRef<HTMLDivElement>(null);
  const finalCtaRef = useRef<HTMLElement>(null);
  const [showDock, setShowDock] = useState(false);
  useEffect(() => {
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? onScreen.add(entry.target) : onScreen.delete(entry.target)));
      setShowDock(onScreen.size === 0);
    });
    [heroButtonsRef.current, finalCtaRef.current].forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // State quản lý đăng nhập / đăng ký
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [showConsultModal, setShowConsultModal] = useState(false);
  const [isConsultSending, setIsConsultSending] = useState(false);

  // State quản lý Form tư vấn của học sinh
  const emptyForm = {
    fullName: "",
    email: "",
    dob: "",
    city: "",
    address: "",
    schoolName: "",
    schoolCity: "",
    grade: "",
    slots: [] as { day: string; startTime: string; endTime: string; }[]
  };
  const [studentForm, setStudentForm] = useState(emptyForm);

  // Thông tin liên hệ: lấy từ trang /lop-hoc đã đăng, mục nào thiếu thì dùng giá trị mặc định trong SITE.contact.
  // Nhờ vậy sửa liên hệ ở /lop-hoc (rồi bấm "Đăng trang") là trang Auth tự cập nhật theo.
  const [contact, setContact] = useState<ContactInfo>(SITE.contact);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await (supabase as any).from("public_pages").select("content").eq("slug", "lop-hoc").maybeSingle();
        const c = data?.content;
        if (!alive || !c || typeof c !== "object") return;
        const pick = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v : d);
        let address = pick(c.address, SITE.contact.address);
        let maps = pick(c.maps, "");
        if (isUrl(address)) {
          // Địa chỉ đang là link Google Maps: giữ link, dùng địa chỉ chữ mặc định để hiển thị
          if (!maps) maps = address;
          address = isUrl(SITE.contact.address) ? "" : SITE.contact.address;
        }
        setContact({
          phone: pick(c.phone, SITE.contact.phone),
          zalo: pick(c.zalo, SITE.contact.zalo),
          facebook: pick(c.facebook, SITE.contact.facebook),
          address,
          maps: maps || SITE.contact.maps,
        });
      } catch {
        /* dùng giá trị mặc định */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  const { phoneHref, zaloHref, facebookHref, mapsHref, addressText, phoneLabel, hasContact } = useMemo(() => buildContact(contact), [contact]);

  // Esc để đóng popup, khóa cuộn nền khi popup đang mở
  useEffect(() => {
    if (!showConsultModal && !showAuthModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowConsultModal(false);
        setShowAuthModal(false);
      }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [showConsultModal, showAuthModal]);

  // Esc cũng đóng menu
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // 🌟 XỬ LÝ ĐĂNG NHẬP / ĐĂNG KÝ HOÀN CHỈNH
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Kiểm tra đầu vào
    if (!email || !password) {
      toast.error("Vui lòng điền đầy đủ email và mật khẩu");
      return;
    }

    if (authMode === "signup" && !fullName.trim()) {
      toast.error("Vui lòng nhập đầy đủ Họ và tên");
      return;
    }

    setIsAuthLoading(true);

    try {
      if (authMode === "login") {
        // --- XỬ LÝ ĐĂNG NHẬP ---
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

        if (error) throw error;

        toast.success("Đăng nhập thành công!");
        setShowAuthModal(false);

        // Lấy thông tin role an toàn (tránh lỗi TypeScript)
        if (data.user) {
          const { data: profile } = await (supabase as any)
            .from("profiles")
            .select("*")
            .eq("id", data.user.id)
            .maybeSingle();

          const userRole = (profile as any)?.role;

          if (userRole === "teacher") {
            navigate("/students");
          } else {
            navigate("/student");
          }
        }

      } else {
        // --- XỬ LÝ ĐĂNG KÝ THÀNH VIÊN ---
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
            }
          }
        });

        if (error) throw error;

        toast.success("Đăng ký thành công!");
        setShowAuthModal(false);

        // Nếu hệ thống cho phép đăng nhập luôn (Confirm email = OFF)
        if (data.user && data.session) {
          const { data: profile } = await (supabase as any)
            .from("profiles")
            .select("*")
            .eq("id", data.user.id)
            .maybeSingle();

          const userRole = (profile as any)?.role;

          if (userRole === "teacher") {
            navigate("/students");
          } else {
            navigate("/student");
          }
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Thao tác thất bại, vui lòng thử lại");
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            prompt: 'select_account', // BẮT BUỘC: Ép Google hiện bảng chọn tài khoản
          },
        },
      });
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message || "Không thể kết nối với Google Auth");
    }
  };

  // Các hàm thao tác với lịch tư vấn
  const addWeeklySlot = () => {
    setStudentForm(prev => ({
      ...prev,
      slots: [...prev.slots, { day: "monday", startTime: "19:30", endTime: "21:30" }]
    }));
  };

  const removeWeeklySlot = (index: number) => {
    setStudentForm(prev => ({
      ...prev,
      slots: prev.slots.filter((_, i) => i !== index)
    }));
  };

  const updateWeeklySlot = (index: number, field: string, value: string) => {
    setStudentForm(prev => {
      const newSlots = [...prev.slots];
      newSlots[index] = { ...newSlots[index], [field]: value };
      return { ...prev, slots: newSlots };
    });
  };

  // Gửi form học thử: lưu vào bảng class_registrations để hiện ở trang "Đăng ký học" của giáo viên
  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isConsultSending) return;
    const f = studentForm;
    if (!f.fullName.trim() || !f.email.trim() || !f.dob || !f.city || !f.schoolName.trim() || !f.schoolCity || !f.grade) {
      toast.error("Vui lòng điền đầy đủ các thông tin bắt buộc!");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) {
      toast.error("Email chưa đúng định dạng");
      return;
    }
    if (f.dob > todayStr()) {
      toast.error("Ngày sinh không hợp lệ");
      return;
    }

    const slotText = f.slots
      .map((s) => `${WEEK_DAYS.find((d) => d.key === s.day)?.label ?? s.day} ${s.startTime}–${s.endTime}`)
      .join("; ");

    setIsConsultSending(true);
    try {
      const { error } = await (supabase as any).from("class_registrations").insert({
        showcase_class_id: "trial",
        class_name: "Học thử và nhận đề thi",
        full_name: f.fullName.trim(),
        email: f.email.trim().toLowerCase(),
        birth_date: f.dob,
        province: f.city,
        address: f.address.trim() || null,
        school: f.schoolName.trim(),
        grade: f.grade,
        school_province: f.schoolCity,
        note: slotText ? `Lịch rảnh mong muốn: ${slotText}`.slice(0, 1000) : null,
      });
      if (error) throw error;
      toast.success("Đăng ký thành công! Thầy cô sẽ liên hệ qua Gmail sớm nhất.");
      setStudentForm(emptyForm);
      setShowConsultModal(false);
    } catch {
      toast.error("Chưa gửi được đăng ký. Bạn thử lại sau ít phút hoặc liên hệ trực tiếp với thầy cô.");
    } finally {
      setIsConsultSending(false);
    }
  };

  const openConsult = () => {
    setMenuOpen(false);
    setShowConsultModal(true);
  };
  // Mở form từ phần Chương trình: chọn sẵn khối lớp đang xem
  const openConsultForGrade = (grade: string) => {
    setStudentForm((prev) => ({ ...prev, grade: `Lớp ${grade}` }));
    openConsult();
  };
  const openLogin = () => {
    setMenuOpen(false);
    setAuthMode("login");
    setShowAuthModal(true);
  };
  const goTo = (id: string) => {
    setMenuOpen(false);
    scrollToId(id);
  };

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (gradeIndex + step + GRADES.length) % GRADES.length;
    setGradeIndex(next);
    tabRefs.current[next]?.focus();
  };
  const grade = GRADES[gradeIndex];

  return (
    <div
      style={THEME}
      className="relative isolate min-h-screen w-full bg-[var(--paper)] font-['Be_Vietnam_Pro',sans-serif] text-[var(--ink)] antialiased selection:bg-[var(--brand)] selection:text-[var(--on-brand)]"
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap');
        /* Giấy vở ô ly: ô nhỏ 10px, cứ 5 ô có một dòng đậm */
        .apex-paper {
          background-image:
            linear-gradient(var(--grid-strong) 1px, transparent 1px),
            linear-gradient(90deg, var(--grid-strong) 1px, transparent 1px),
            linear-gradient(var(--grid) 1px, transparent 1px),
            linear-gradient(90deg, var(--grid) 1px, transparent 1px);
          background-size: 50px 50px, 50px 50px, 10px 10px, 10px 10px;
        }
        /* Trên điện thoại giữ tối thiểu 2.5rem phía trên để không bị tai thỏ / Dynamic Island che */
        .apex-safe-top { padding-top: env(safe-area-inset-top); }
        @media (max-width: 767px) { .apex-safe-top { padding-top: max(2.5rem, env(safe-area-inset-top)); } }
        @keyframes apex-fade { from { opacity: 0; } }
        @keyframes apex-rise { from { opacity: 0; transform: translateY(28px); } }
        .apex-fade { animation: apex-fade .22s ease-out both; }
        .apex-rise { animation: apex-rise .32s cubic-bezier(.2,.8,.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .apex-fade, .apex-rise { animation: none; } }
      `}</style>

      {/* 1. THANH ĐẦU TRANG */}
      <header className="apex-safe-top sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--glass)] backdrop-blur-md">
        <div className={cn(WRAP, "flex h-16 items-center justify-between gap-4")}>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className={cn("flex items-center gap-2.5 rounded-xl", FOCUS)}>
            <LogoMark className="h-9 w-9" />
            <span className={`${DISPLAY} hidden whitespace-nowrap text-lg font-bold tracking-tight min-[360px]:inline`}>{SITE.brand}</span>
          </button>

          <nav aria-label="Điều hướng" className="hidden items-center gap-0.5 min-[1120px]:flex">
            {NAV.map((n) => (
              <button key={n.id} type="button" onClick={() => goTo(n.id)} className={NAV_LINK}>
                {n.label}
              </button>
            ))}
            <Link to="/lop-hoc" className={NAV_LINK}>Lịch và học phí</Link>
          </nav>

          <div className="flex items-center gap-1.5">
            <Button variant="ghost" onClick={openLogin} className="h-10 rounded-full px-3 font-semibold text-[var(--ink)] hover:bg-[var(--tint)] hover:text-[var(--ink)] sm:px-4">
              Đăng nhập
            </Button>
            <Button onClick={openConsult} className={cn(PRIMARY, "hidden h-10 px-5 md:inline-flex")}>
              Đăng ký học thử
            </Button>
            <button
              type="button"
              aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className={cn("grid h-10 w-10 place-items-center rounded-full border border-[var(--line)] bg-white min-[1120px]:hidden", FOCUS)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav aria-label="Menu" className={cn(WRAP, "apex-fade grid gap-1 pb-4 min-[1120px]:hidden")}>
            {NAV.map((n) => (
              <button key={n.id} type="button" onClick={() => goTo(n.id)} className={MENU_LINK}>
                {n.label}
              </button>
            ))}
            <Link to="/lop-hoc" className={MENU_LINK}>Lịch và học phí</Link>
          </nav>
        )}
      </header>

      <main>
        {/* 2. HERO: lời giới thiệu bên trái, đồ thị kéo được bên phải */}
        <section className={cn(WRAP, "grid items-center gap-12 pb-12 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:gap-16 lg:pb-16 lg:pt-12")}>
          <div>
            <h1 className={`${DISPLAY} text-balance text-[clamp(2.5rem,5.8vw,4.5rem)] font-extrabold leading-[1.1] tracking-[-0.03em]`}>
              Học Toán tư&nbsp;duy, làm chủ điểm&nbsp;9,&nbsp;10
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              Không học vẹt, không học mẹo. Lớp học trực tuyến giúp học sinh rèn tư duy sâu và nắm bản chất cấu trúc đề thi, để bứt phá thứ hạng trên lớp.
            </p>
            <div ref={heroButtonsRef} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button onClick={openConsult} className={cn(PRIMARY, "h-12 px-8 text-base")}>
                Đăng ký học thử
              </Button>
              <Button asChild variant="outline" className={cn(OUTLINE, "h-12 px-6 text-base")}>
                <Link to="/lop-hoc">Xem lịch và học phí</Link>
              </Button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              {[`Lớp ${GRADES.map((g) => g.grade).join(", ")}`, "Học trực tuyến", "Có video xem lại"].map((c) => (
                <li key={c} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[var(--pen)]" strokeWidth={3} aria-hidden /> {c}
                </li>
              ))}
            </ul>
            {SITE.stats.length > 0 && (
              <dl className="mt-10 flex flex-wrap gap-x-12 gap-y-5 border-t border-[var(--line)] pt-6">
                {SITE.stats.map((s) => (
                  <div key={s.label} className="flex flex-col-reverse">
                    <dt className="text-sm text-[var(--muted)]">{s.label}</dt>
                    <dd className={`${DISPLAY} text-4xl font-bold tabular-nums tracking-tight text-[var(--brand)]`}>{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <FunctionLab />
        </section>

        {/* 3. HỆ THỐNG HỌC TẬP: lưới ô lớn nhỏ */}
        <section id="features" className={SECTION}>
          <div className={WRAP}>
            <h2 className={`${H2} max-w-3xl`}>Mọi thứ cho việc học nằm trong một tài khoản</h2>
            <p className={LEAD}>Học sinh vào lớp, làm bài, xem lịch và theo dõi học phí ngay trên cùng một nền tảng.</p>
            <ul className="mt-10 grid gap-4 lg:grid-cols-12">
              {FEATURES.map((item) => (
                <li key={item.id} className={cn("flex flex-col justify-between gap-6 rounded-[1.75rem] p-5 sm:p-7", FEATURE_TILE[item.id])}>
                  <FeatureVisual id={item.id} />
                  <div>
                    <h3 className={`${DISPLAY} text-2xl font-bold leading-snug tracking-tight`}>{item.title}</h3>
                    <p className="mt-2 max-w-md text-sm leading-relaxed opacity-80">{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4. CHƯƠNG TRÌNH BA KHỐI: bấm số khối để xem */}
        <section id="classes" className={SECTION}>
          <div className={WRAP}>
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className={H2}>Chương trình Toán ba khối THPT</h2>
                <p className={LEAD}>Nội dung bám sát chương trình Toán lớp 10, 11 và 12. Lịch học và học phí các lớp đang mở có ở trang Lịch và học phí.</p>
              </div>
              <Button asChild variant="outline" className={cn(OUTLINE, "h-11 shrink-0 self-start px-5 md:self-auto")}>
                <Link to="/lop-hoc">Xem lịch và học phí</Link>
              </Button>
            </div>

            <div role="tablist" aria-label="Chọn khối lớp" className="mt-10 grid grid-cols-3 gap-2 sm:gap-3">
              {GRADES.map((g, i) => {
                const active = i === gradeIndex;
                return (
                  <button
                    key={g.grade}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`grade-tab-${g.grade}`}
                    aria-selected={active}
                    aria-controls="grade-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setGradeIndex(i)}
                    onKeyDown={onTabKey}
                    className={cn("flex flex-col items-start rounded-[1.25rem] px-4 py-4 text-left transition-[filter] hover:brightness-95 sm:px-6 sm:py-5", FOCUS)}
                    style={active ? { background: g.color, color: inkOn(g.color) } : { background: g.tint, color: g.ink }}
                  >
                    <span className="text-sm font-medium">Lớp</span>
                    <span className={`${DISPLAY} text-5xl font-extrabold leading-none tabular-nums sm:text-7xl`}>{g.grade}</span>
                    <span className="mt-2 hidden text-sm font-medium sm:block">{g.title}</span>
                  </button>
                );
              })}
            </div>

            <div
              key={grade.grade}
              id="grade-panel"
              role="tabpanel"
              aria-labelledby={`grade-tab-${grade.grade}`}
              className="apex-fade mt-3 grid gap-6 rounded-[1.75rem] p-4 sm:p-8 lg:grid-cols-[5fr_7fr] lg:gap-10"
              style={{ background: grade.tint }}
            >
              <div className="flex flex-col items-start px-1 py-2 sm:px-0">
                <h3 className={`${DISPLAY} text-3xl font-bold leading-tight tracking-tight`} style={{ color: grade.ink }}>
                  {grade.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-[var(--ink)]">{grade.goal}</p>
                <figure className="mt-6">
                  <p className={`${MATH} text-2xl sm:text-3xl`} style={{ color: grade.ink }}>{grade.formula}</p>
                  <figcaption className="mt-1 text-xs" style={{ color: grade.ink }}>{grade.formulaName}</figcaption>
                </figure>
                <Button
                  onClick={() => openConsultForGrade(grade.grade)}
                  className="mt-8 h-11 rounded-full px-6 font-semibold shadow-none hover:brightness-110 lg:mt-auto"
                  style={{ background: grade.color, color: inkOn(grade.color) }}
                >
                  Đăng ký học thử lớp {grade.grade}
                </Button>
              </div>

              <div className="rounded-2xl bg-white p-5 sm:p-7">
                <h4 className="text-sm font-semibold">Nội dung trọng tâm</h4>
                <ol className="mt-2 sm:columns-2 sm:gap-8">
                  {grade.topics.map((t, i) => (
                    <li key={t} className="flex break-inside-avoid items-baseline gap-3 border-b border-[var(--line)] py-3 text-sm leading-snug">
                      <span className={`${DISPLAY} w-5 shrink-0 text-base font-bold tabular-nums`} style={{ color: grade.ink }}>
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* 5. LỘ TRÌNH 3 BƯỚC: bậc thang đi lên */}
        <section id="workflow" className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>Lộ trình học cá nhân hóa</h2>
            <p className={LEAD}>Ba bước giúp học sinh từ mất gốc đến đạt điểm số mong muốn nhanh nhất.</p>
            <ol className="mt-10 grid gap-4 md:grid-cols-3 md:items-end">
              {STEPS.map((st, i) => (
                <li key={st.n} className={cn("flex flex-col justify-between gap-8 rounded-[1.75rem] p-7 md:rounded-b-lg", STEP_STYLES[i % STEP_STYLES.length])}>
                  <span aria-hidden className={cn(DISPLAY, "text-7xl font-extrabold leading-none", i === 2 ? "text-[var(--sun)]" : "text-[var(--brand)]")}>
                    {st.n}
                  </span>
                  <div>
                    <h3 className={`${DISPLAY} text-xl font-bold leading-snug`}>{st.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed opacity-80">{st.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            {/* trục hoành dưới bậc thang */}
            <div aria-hidden className="relative mt-3 hidden h-px bg-[var(--ink)] md:block">
              <span className="absolute right-0 -top-[3.5px] h-2 w-2 rotate-45 border-r border-t border-[var(--ink)]" />
            </div>
          </div>
        </section>

        {/* 6. GIÁO VIÊN */}
        <section id="teacher" className={cn(SECTION, "border-y border-[var(--line)] bg-white")}>
          <div className={cn(WRAP, "grid gap-10 lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-16")}>
            <figure className="mx-auto w-full max-w-sm lg:sticky lg:top-24 lg:self-start">
              {SITE.teacher.photo ? (
                <img src={SITE.teacher.photo} alt={SITE.teacher.name || "Giáo viên"} className="aspect-[4/5] w-full rounded-[1.75rem] object-cover" />
              ) : (
                <div aria-hidden className="apex-paper relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-[1.75rem] border border-[var(--line)] lg:aspect-[4/5]">
                  <span className="absolute inset-y-0 left-10 w-px bg-[var(--pen)] opacity-60" />
                  <span className={`${MATH} text-[10rem] leading-none text-[var(--brand)]`}>∫</span>
                </div>
              )}
              {(SITE.teacher.name || SITE.teacher.role) && (
                <figcaption className="mt-4">
                  {SITE.teacher.name && <p className="text-lg font-semibold">{SITE.teacher.name}</p>}
                  <p className="text-sm text-[var(--muted)]">{SITE.teacher.role}</p>
                </figcaption>
              )}
            </figure>

            <div>
              <h2 className={H2}>Dạy để học sinh tự nghĩ ra cách làm</h2>
              <div className="mt-6 max-w-2xl space-y-4 text-base leading-relaxed text-[var(--muted)] sm:text-lg">
                <p>
                  Với thầy, học Toán không phải là nhớ thật nhiều công thức. Một bài toán khó sẽ dễ lại khi học sinh nhìn ra được bản chất của nó, và sự tự tin đến từ đó.
                </p>
                <p>
                  Lớp học nhỏ, tốc độ điều chỉnh theo từng em. Học sinh mất gốc hay đang ở mức khá đều có chỗ để tiến bộ, miễn là giữ nhịp học đều đặn.
                </p>
              </div>

              <ul className="mt-10 grid gap-x-10 sm:grid-cols-2">
                {PILLARS.map((p) => (
                  <li key={p.title} className="border-t border-[var(--line)] py-5">
                    <h3 className="flex items-start gap-2.5 text-base font-semibold">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pen)]" strokeWidth={3} aria-hidden /> {p.title}
                    </h3>
                    <p className="mt-2 pl-[1.875rem] text-sm leading-relaxed text-[var(--muted)]">{p.body}</p>
                  </li>
                ))}
              </ul>

              {(phoneHref || zaloHref || facebookHref) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {phoneHref && (
                    <Button asChild className={cn(PRIMARY, "h-11 px-5")}>
                      <a href={phoneHref}>
                        <Phone aria-hidden /> Gọi {phoneLabel}
                      </a>
                    </Button>
                  )}
                  {zaloHref && (
                    <Button asChild variant="outline" className={cn(OUTLINE, "h-11 px-5")}>
                      <a href={zaloHref} target="_blank" rel="noreferrer">
                        <MessageCircle aria-hidden /> Nhắn Zalo
                      </a>
                    </Button>
                  )}
                  {facebookHref && (
                    <Button asChild variant="outline" className={cn(OUTLINE, "h-11 px-5")}>
                      <a href={facebookHref} target="_blank" rel="noreferrer">
                        <FacebookIcon className="h-4 w-4" /> Facebook
                      </a>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 7. CẢM NHẬN */}
        {FEEDBACKS.length > 0 && (
          <section id="feedbacks" className={SECTION}>
            <div className={WRAP}>
              <h2 className={H2}>Học sinh nói gì về lớp</h2>
              <div className="mt-10 grid gap-px overflow-hidden rounded-[1.75rem] border border-[var(--line)] bg-[var(--line)] md:grid-cols-2">
                {FEEDBACKS.map((item) => {
                  const color = String(resolveStudentColor(null, item.name));
                  return (
                    <figure key={item.name} className="flex flex-col justify-between gap-8 bg-white p-7 sm:p-10">
                      <blockquote className="text-lg leading-relaxed sm:text-xl">
                        <span aria-hidden className={`${DISPLAY} block h-10 text-7xl font-extrabold leading-none text-[var(--brand)]`}>“</span>
                        {item.quote}
                      </blockquote>
                      <figcaption className="flex items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-semibold" style={{ background: color, color: inkOn(color) }}>
                          {item.initials}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{item.name}</span>
                          <span className="block text-xs text-[var(--muted)]">{item.role}</span>
                        </span>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 8. KÊU GỌI HÀNH ĐỘNG: dải màu tràn viền, parabol có tiếp tuyến tại đỉnh */}
        <section ref={finalCtaRef} className="relative overflow-hidden bg-[var(--brand)] text-[var(--on-brand)]">
          <svg aria-hidden viewBox="0 0 400 300" className="pointer-events-none absolute -bottom-6 right-0 hidden h-[92%] lg:block">
            <path d="M20 300Q200-200 380 300" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
            <path d="M90 50H310" stroke="var(--sun)" strokeWidth="2" strokeDasharray="7 7" />
            <circle cx="200" cy="50" r="8" fill="var(--sun)" />
          </svg>
          <div className={cn(WRAP, "relative py-20 sm:py-28")}>
            <h2 className={`${DISPLAY} max-w-2xl text-balance text-[clamp(2.25rem,5.5vw,4rem)] font-extrabold leading-[1.12] tracking-[-0.025em]`}>
              Bắt đầu bằng một buổi học thử
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed opacity-85 sm:text-lg">
              Điền form ngắn, thầy cô sẽ liên hệ qua Gmail để xếp lớp và gửi đề thi cho bạn.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button onClick={openConsult} className="h-12 rounded-full bg-[var(--sun)] px-8 text-base font-semibold text-[#2A1020] shadow-none hover:bg-[var(--sun)] hover:brightness-105">
                Đăng ký học thử
              </Button>
              <Button variant="outline" onClick={openLogin} className="h-12 rounded-full border-white/35 bg-transparent px-6 text-base font-semibold text-[var(--on-brand)] shadow-none hover:bg-white/10 hover:text-[var(--on-brand)]">
                Đăng nhập học viên
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* 9. CHÂN TRANG (chừa chỗ cho thanh nút cố định trên điện thoại) */}
      <footer className="bg-[var(--ink)] pb-24 text-white md:pb-0">
        <div className={cn(WRAP, "grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12")}>
          <div>
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-9 w-9" invert />
              <span className={`${DISPLAY} text-xl font-bold tracking-tight`}>{SITE.brand}</span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
              Lớp Toán THPT, rèn tư duy bản chất và luyện đề theo cấu trúc đề thi. Đồng hành cùng học sinh lớp 10, 11 và 12.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Thông tin liên hệ</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {phoneHref && (
                <li>
                  <a href={phoneHref} className={FOOT_LINK}>
                    <Phone className="h-4 w-4 shrink-0" aria-hidden /> {phoneLabel}
                  </a>
                </li>
              )}
              {zaloHref && (
                <li>
                  <a href={zaloHref} target="_blank" rel="noreferrer" className={FOOT_LINK}>
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden /> Nhắn Zalo
                  </a>
                </li>
              )}
              {facebookHref && (
                <li>
                  <a href={facebookHref} target="_blank" rel="noreferrer" className={FOOT_LINK}>
                    <FacebookIcon className="h-4 w-4 shrink-0" /> Facebook
                  </a>
                </li>
              )}
              {(addressText || mapsHref) && (
                <li>
                  {mapsHref ? (
                    <a href={mapsHref} target="_blank" rel="noreferrer" aria-label={`${addressText || "Địa chỉ lớp"}, mở Google Maps`} className={FOOT_LINK}>
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden /> {addressText || "Xem trên Google Maps"}
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-2.5 text-white/70">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden /> {addressText}
                    </span>
                  )}
                </li>
              )}
              {!hasContact && <li className="text-white/70">Liên hệ qua form đăng ký học thử ở trên.</li>}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Liên kết nhanh</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><button type="button" onClick={() => scrollToId("classes")} className={FOOT_LINK}>Chương trình</button></li>
              <li><button type="button" onClick={() => scrollToId("workflow")} className={FOOT_LINK}>Lộ trình học</button></li>
              <li><button type="button" onClick={() => scrollToId("teacher")} className={FOOT_LINK}>Giáo viên</button></li>
              <li><Link to="/lop-hoc" className={FOOT_LINK}>Lịch và học phí</Link></li>
              <li><button type="button" onClick={openLogin} className={FOOT_LINK}>Đăng nhập học viên</button></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <p className={cn(WRAP, "py-5 text-xs text-white/55")}>
            © {new Date().getFullYear()} {SITE.brand}{addressText && `. ${addressText}`}.
          </p>
        </div>
      </footer>

      {/* Nút đăng ký cố định ở đáy, chỉ trên điện thoại */}
      {showDock && (
        <div className="apex-fade fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--glass)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:hidden">
          <Button onClick={openConsult} className={cn(PRIMARY, "h-12 w-full text-base")}>
            Đăng ký học thử
          </Button>
        </div>
      )}

      {/* POPUP ĐĂNG KÝ HỌC THỬ */}
      {showConsultModal && (
        <div className={BACKDROP} onMouseDown={(e) => { if (e.target === e.currentTarget) setShowConsultModal(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Đăng ký học thử" className={cn(SHEET, "max-w-[60rem] lg:flex-row")}>
            <button type="button" aria-label="Đóng" className={CLOSE} onClick={() => setShowConsultModal(false)}>
              <X className="h-5 w-5" />
            </button>

            <aside className="hidden w-[17rem] shrink-0 flex-col justify-between gap-8 bg-[var(--brand)] p-8 text-[var(--on-brand)] lg:flex">
              <div>
                <LogoMark className="h-11 w-11" invert />
                <h2 className={`${DISPLAY} mt-6 text-3xl font-bold leading-[1.2]`}>Đăng ký học thử và nhận đề thi</h2>
                <p className="mt-3 text-sm leading-relaxed opacity-80">Bứt phá điểm số cùng phương pháp học tư duy hiện đại.</p>
              </div>
              {(phoneHref || zaloHref) && (
                <div className="space-y-2.5 text-sm">
                  <p className="opacity-75">Cần hỏi trước khi đăng ký?</p>
                  {phoneHref && (
                    <a href={phoneHref} className="flex items-center gap-2 font-semibold hover:underline">
                      <Phone className="h-4 w-4" aria-hidden /> {phoneLabel}
                    </a>
                  )}
                  {zaloHref && (
                    <a href={zaloHref} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-semibold hover:underline">
                      <MessageCircle className="h-4 w-4" aria-hidden /> Nhắn Zalo
                    </a>
                  )}
                </div>
              )}
            </aside>

            <form onSubmit={handleConsultSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-[var(--line)] py-4 pl-5 pr-16 sm:pl-8">
                <h3 className={`${DISPLAY} text-xl font-bold leading-snug`}>
                  <span className="lg:hidden">Đăng ký học thử và nhận đề thi</span>
                  <span className="hidden lg:inline">Thông tin đăng ký</span>
                </h3>
                <p className="text-sm text-[var(--muted)]">Các ô có dấu <Required /> là bắt buộc.</p>
              </div>

              <div className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8">
                <div className="space-y-4">
                  <StepHead n={1} title="Thông tin cá nhân học sinh" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="trial-name" className={LABEL}>Họ và tên <Required /></Label>
                      <Input id="trial-name" autoComplete="name" placeholder="Ví dụ: Nguyễn Văn A" className={FIELD} value={studentForm.fullName} onChange={e => setStudentForm({ ...studentForm, fullName: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="trial-email" className={LABEL}>Địa chỉ Gmail <Required /></Label>
                      <Input id="trial-email" type="email" autoComplete="email" placeholder="hocsinh@gmail.com" className={FIELD} value={studentForm.email} onChange={e => setStudentForm({ ...studentForm, email: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="trial-dob" className={LABEL}>Ngày sinh <Required /></Label>
                      <Input id="trial-dob" type="date" max={todayStr()} className={FIELD} value={studentForm.dob} onChange={e => setStudentForm({ ...studentForm, dob: e.target.value })} />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <StepHead n={2} title="Khu vực hiện tại đang sinh sống" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="trial-city" className={LABEL}>Tỉnh / Thành phố <Required /></Label>
                      <select id="trial-city" className={SELECT} value={studentForm.city} onChange={e => setStudentForm({ ...studentForm, city: e.target.value })}>
                        <option value="">-- Chọn Tỉnh / Thành --</option>
                        {VIETNAM_PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="trial-address" className={LABEL}>Địa chỉ chi tiết (số nhà, đường)</Label>
                      <Input id="trial-address" placeholder="Số 12, ngõ 34, đường Lê Lợi..." className={FIELD} value={studentForm.address} onChange={e => setStudentForm({ ...studentForm, address: e.target.value })} />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <StepHead n={3} title="Thông tin trường học" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="trial-school" className={LABEL}>Tên trường đang học <Required /></Label>
                      <Input id="trial-school" placeholder="Ví dụ: THPT Chuyên Nguyễn Huệ" className={FIELD} value={studentForm.schoolName} onChange={e => setStudentForm({ ...studentForm, schoolName: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="trial-school-city" className={LABEL}>Thuộc Tỉnh / Thành phố <Required /></Label>
                      <select id="trial-school-city" className={SELECT} value={studentForm.schoolCity} onChange={e => setStudentForm({ ...studentForm, schoolCity: e.target.value })}>
                        <option value="">-- Chọn Tỉnh / Thành --</option>
                        {VIETNAM_PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className={LABEL}>Khối lớp <Required /></p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Khối lớp">
                      {GRADE_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          aria-pressed={studentForm.grade === o.value}
                          onClick={() => setStudentForm({ ...studentForm, grade: o.value })}
                          className={cn(
                            "h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                            FOCUS,
                            studentForm.grade === o.value ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]" : "border-[var(--line)] bg-white hover:bg-[var(--tint)]"
                          )}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <StepHead n={4} title="Lịch rảnh mong muốn đăng ký" />
                    <Button type="button" variant="outline" onClick={addWeeklySlot} className={cn(OUTLINE, "h-9 px-4")}>
                      <Plus aria-hidden /> Thêm lịch
                    </Button>
                  </div>

                  {studentForm.slots.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[var(--line)] px-4 py-5 text-center text-sm text-[var(--muted)]">
                      Chưa đăng ký lịch biểu nào. Bấm nút Thêm lịch để tự chọn ca.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {studentForm.slots.map((slot, index) => (
                        // Điện thoại: hàng trên là thứ + nút xóa, hàng dưới là giờ. Màn rộng: tất cả một hàng.
                        <div key={index} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-2xl bg-[var(--paper)] p-2.5 sm:flex">
                          <select aria-label="Thứ trong tuần" className={cn(SELECT, "h-10 sm:w-32")} value={slot.day} onChange={e => updateWeeklySlot(index, "day", e.target.value)}>
                            {WEEK_DAYS.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
                          </select>
                          <Button type="button" variant="ghost" size="icon" aria-label="Xóa lịch" onClick={() => removeWeeklySlot(index)} className="h-10 w-10 rounded-full text-[var(--muted)] hover:bg-rose-50 hover:text-rose-600 sm:order-last">
                            <Trash2 aria-hidden />
                          </Button>
                          <div className="col-span-2 flex items-center gap-1.5 text-sm text-[var(--muted)] sm:flex-1">
                            <span>Từ</span>
                            <Input type="time" aria-label="Giờ bắt đầu" className={cn(FIELD, "h-10 min-w-0 flex-1 px-2")} value={slot.startTime} onChange={e => updateWeeklySlot(index, "startTime", e.target.value)} />
                            <span>đến</span>
                            <Input type="time" aria-label="Giờ kết thúc" className={cn(FIELD, "h-10 min-w-0 flex-1 px-2")} value={slot.endTime} onChange={e => updateWeeklySlot(index, "endTime", e.target.value)} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-[var(--line)] px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-8">
                <Button type="submit" disabled={isConsultSending} className={cn(PRIMARY, "h-12 w-full text-base")}>
                  {isConsultSending ? "Đang gửi..." : "Gửi đăng ký nhập học thử"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POPUP ĐĂNG NHẬP / ĐĂNG KÝ HỆ THỐNG */}
      {showAuthModal && (
        <div className={BACKDROP} onMouseDown={(e) => { if (e.target === e.currentTarget) setShowAuthModal(false); }}>
          <div role="dialog" aria-modal="true" aria-label={authMode === "login" ? "Đăng nhập" : "Đăng ký thành viên"} className={cn(SHEET, "max-w-[26rem]")}>
            <button type="button" aria-label="Đóng" className={CLOSE} onClick={() => setShowAuthModal(false)}>
              <X className="h-5 w-5" />
            </button>

            <div className="min-h-0 space-y-5 overflow-y-auto px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-7 sm:px-8">
              <div>
                <LogoMark className="h-11 w-11" />
                <h3 className={`${DISPLAY} mt-4 text-2xl font-bold tracking-tight`}>
                  {authMode === "login" ? "Đăng nhập học tập" : "Đăng ký thành viên"}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">Kết nối vào không gian học tập trực tuyến cá nhân</p>
              </div>

              {/* Chuyển giữa đăng nhập và đăng ký */}
              <div className="flex gap-1 rounded-full bg-[var(--tint)] p-1" role="group" aria-label="Chế độ">
                {(["login", "signup"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={authMode === mode}
                    onClick={() => setAuthMode(mode)}
                    className={cn(
                      "h-10 flex-1 rounded-full text-sm font-semibold transition-colors",
                      FOCUS,
                      authMode === mode ? "bg-white shadow-sm" : "text-[var(--muted)] hover:text-[var(--ink)]"
                    )}
                  >
                    {mode === "login" ? "Đăng nhập" : "Đăng ký"}
                  </button>
                ))}
              </div>

              {/* Nút Đăng nhập Google Auth */}
              <Button type="button" variant="outline" onClick={handleGoogleSignIn} className={cn(OUTLINE, "h-11 w-full [&_svg]:size-5")}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.54 14.98 1 12 1 7.35 1 3.41 3.65 1.5 7.5l3.85 2.99C6.26 7.49 8.91 5.04 12 5.04z"/><path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.4 3.58l3.73 2.89c2.18-2.01 3.7-4.99 3.7-8.62z"/><path fill="#FBBC05" d="M5.35 14.51c-.24-.74-.38-1.54-.38-2.37s.14-1.63.38-2.37L1.5 6.78C.54 8.7 0 10.85 0 13s.54 4.3 1.5 6.22l3.85-2.71z"/><path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.92l-3.73-2.89c-1.11.75-2.53 1.19-4.23 1.19-3.09 0-5.74-2.45-6.65-5.45L1.5 16.64C3.41 20.35 7.35 23 12 23z"/>
                </svg>
                Đăng nhập bằng Google
              </Button>

              <div className="flex items-center">
                <div className="flex-grow border-t border-[var(--line)]" />
                <span className="mx-3 text-xs font-medium text-[var(--muted)]">Hoặc dùng tài khoản</span>
                <div className="flex-grow border-t border-[var(--line)]" />
              </div>

              <form className="space-y-4" onSubmit={handleAuthSubmit}>
                {/* Ô nhập Họ và tên (chỉ xuất hiện khi chọn Đăng ký) */}
                {authMode === "signup" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="auth-name" className={LABEL}>Họ và tên</Label>
                    <Input id="auth-name" autoComplete="name" placeholder="Nguyễn Văn A" className={FIELD} value={fullName} onChange={e => setFullName(e.target.value)} required />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="auth-email" className={LABEL}>Địa chỉ email</Label>
                  <Input id="auth-email" type="email" autoComplete="email" placeholder="name@example.com" className={FIELD} value={email} onChange={e => setEmail(e.target.value)} required />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="auth-password" className={LABEL}>Mật khẩu</Label>
                  <Input id="auth-password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} placeholder="••••••••" className={FIELD} value={password} onChange={e => setPassword(e.target.value)} required />
                </div>

                <Button type="submit" disabled={isAuthLoading} className={cn(PRIMARY, "h-11 w-full")}>
                  {isAuthLoading ? "Đang xử lý..." : authMode === "login" ? "Đăng nhập" : "Đăng ký thành viên"}
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}