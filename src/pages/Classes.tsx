import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  LayoutGrid,
  List as ListIcon,
  Pencil,
  Trash2,
  Users,
  BookOpen,
  MoreVertical,
  Search,
  ArrowUpDown,
  ArrowUpRight,
  ArrowRight,
  Video,
  ExternalLink,
  CalendarClock,
  CalendarRange,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useApp } from "@/contexts/AppContext";
import { useClasses, useEnrollments, useClassSchedules, qk } from "@/hooks/useData";
import { fmtDate } from "@/lib/format";
import ClassDialog from "@/components/ClassDialog";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useConfirm } from "@/components/ConfirmProvider";
import { cn } from "@/lib/utils";
import ColorPickerButton, { colorOf, useColorDraft } from "@/components/Colorpickerbutton";

/* ---------------- KIỂU GIAO DIỆN ----------------
   Cùng phong cách "studio" với trang Dashboard:
   - Tiêu đề lớn (Bricolage Grotesque), khối chính đổ màu chủ đạo, lưới 2x2 số liệu có ô xanh mint.
   - Danh sách lớp nằm trong khung trắng, mỗi lớp là một thẻ xám tím phẳng, không đổ bóng.
   - Màu chủ đạo lấy theo màu đã chọn ở Dashboard (nút "Giao diện"). Màu riêng của từng lớp hiện ở ô icon. */
const FONT = "font-['Be_Vietnam_Pro',sans-serif]";
const DISPLAY = "font-['Bricolage_Grotesque',sans-serif]";

// Hai giá trị này phải trùng với trang Dashboard (sửa DEFAULT_BRAND ở đó thì sửa cả ở đây)
const DEFAULT_BRAND = "#5B4BDB";
const BRAND_STORAGE_KEY = "dashboard-brand-color";

type RGB = [number, number, number];
const hslToRgb = (h: number, s: number, l: number): RGB => {
  const hh = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + hh / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
};
const channelLum = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const contrastWithWhite = ([r, g, b]: RGB) => 1.05 / (0.2126 * channelLum(r) + 0.7152 * channelLum(g) + 0.0722 * channelLum(b) + 0.05);

// Đọc màu đã chọn ở Dashboard rồi tạo các biến màu (cùng công thức với Dashboard)
const readBrandVars = (): CSSProperties => {
  let hex = DEFAULT_BRAND;
  try {
    const v = JSON.parse(window.localStorage.getItem(BRAND_STORAGE_KEY) || "null");
    if (v && v.d === DEFAULT_BRAND && /^#[0-9a-f]{6}$/i.test(v.c)) hex = v.c;
  } catch {
    /* trình duyệt chặn lưu trữ: dùng màu mặc định */
  }
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s0 = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : ((max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  const neutral = s0 < 0.08;
  const sat = neutral ? s0 : Math.min(0.9, Math.max(0.58, s0));
  let ink = Math.min(0.48, Math.max(0.28, l));
  while (ink > 0.14 && contrastWithWhite(hslToRgb(h, sat, ink)) < 4.8) ink -= 0.01;
  return {
    "--d-ink": hslToRgb(h, sat, ink).join(" "),
    "--d-ink-hover": hslToRgb(h, sat, Math.max(0.12, ink - 0.07)).join(" "),
    "--d-tint": hslToRgb(h, neutral ? s0 : 0.62, 0.96).join(" "),
  } as CSSProperties;
};

const PANEL = "rounded-[28px] bg-white";
const SOFT = "bg-[#F4F5FC]";
const INK_BG = "bg-[color:rgb(var(--d-ink))]";
const RING = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color:rgb(var(--d-ink)/0.25)]";
const PILL = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold";
const SLOT_CHIP = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-xs font-bold";
const FIELD =
  "h-10 rounded-full border-0 bg-[#F4F5FC] text-sm shadow-none placeholder:text-slate-400 focus-visible:ring-4 focus-visible:ring-[color:rgb(var(--d-ink)/0.18)]";
const ICON_BTN = "relative z-20 h-8 w-8 rounded-full text-slate-400 hover:bg-white hover:text-slate-900";
const BTN_PRIMARY = `h-10 shrink-0 gap-2 rounded-xl ${INK_BG} px-4 text-sm font-semibold text-white hover:brightness-110`;
const SEG = `flex w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1 ${SOFT}`;
const segBtn = (active: boolean) =>
  cn(
    "h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-bold transition-colors",
    RING,
    active ? `${INK_BG} text-white` : "text-slate-500 hover:bg-white hover:text-slate-900",
  );

const PAGE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap');
@keyframes cls-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
.cls-rise { animation: cls-rise .6s cubic-bezier(.2,.7,.2,1) backwards; animation-delay: var(--d, 0ms); }
@media (prefers-reduced-motion: reduce) { .cls-rise { animation: none !important; } }
`;

const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

// Chọn chữ tối hay trắng để luôn đọc rõ trên màu nền do người dùng chọn
const inkOn = (c: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? "#1C1B33" : "#ffffff";
};
// Màu nhận diện của lớp: nền phẳng
const solid = (c: string): CSSProperties => ({ background: c, color: inkOn(c) });

// Link học online của lớp: có link nghĩa là lớp học online
const LINK_KEYS = ["link", "online_link", "meeting_link", "meeting_url", "meet_link", "zoom_link", "class_link", "url"];
// Lớp online: cột định dạng (Format) có giá trị "online", hoặc cờ is_online = true
const isOnline = (c: any): boolean => {
  if (c?.is_online === true || c?.online === true) return true;
  return Object.entries(c ?? {}).some(
    ([k, v]) => k !== "name" && k !== "notes" && typeof v === "string" && v.trim().toLowerCase() === "online"
  );
};
const linkOf = (c: any): string => {
  if (!isOnline(c)) return ""; // lớp offline thì không hiện link
  let raw = "";
  for (const k of LINK_KEYS) {
    if (c?.[k]) {
      raw = String(c[k]).trim();
      break;
    }
  }
  // Dự phòng tạm: chưa biết tên cột thì lấy trường đầu tiên chứa địa chỉ http(s)
  if (!raw) {
    const found = Object.values(c ?? {}).find((v) => typeof v === "string" && /^https?:\/\//i.test(v.trim()));
    raw = String(found ?? "").trim();
  }
  if (!raw) return "";
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
};
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// Số chạy lên từ giá trị đang hiển thị tới giá trị mới (tắt khi người dùng bật "giảm chuyển động")
function useCountUp(target: number, duration = 600) {
  const [val, setVal] = useState(0);
  const fromRef = useRef(0);
  useEffect(() => {
    const safe = Number.isFinite(target) ? target : 0;
    const reduce = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      fromRef.current = safe;
      setVal(safe);
      return;
    }
    const from = fromRef.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = from + (safe - from) * eased;
      fromRef.current = v;
      setVal(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}
function CountNum({ value }: { value: number }) {
  const v = useCountUp(value);
  return <>{Math.round(v)}</>;
}

export default function Classes() {
  const { t, lang } = useApp();
  const classes = useClasses();
  const enrollments = useEnrollments();
  const schedules = useClassSchedules();
  const qc = useQueryClient();
  const confirm = useConfirm();
  // Màu đang kéo dở của từng lớp (xem trước ngay, chưa lưu)
  const colors = useColorDraft();
  const [brandVars] = useState(readBrandVars);

  const [view, setView] = useState<"grid" | "list">("grid");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [cat, setCat] = useState<"all" | "math" | "english" | "none">("all");

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "created-desc" | "created-asc" | "students-desc" | "students-asc">("name-asc");

  const catLabels: Record<string, string> =
    lang === "vi"
      ? { all: "Tất cả", math: "Toán", english: "Tiếng Anh", none: "Chưa phân loại" }
      : { all: "All", math: "Math", english: "English", none: "Unsorted" };

  const studentCount = (cid: string) => (enrollments.data || []).filter((e: any) => e.class_id === cid).length;

  const slots = (cid: string) => (schedules.data || []).filter((s: any) => s.class_id === cid);

  // Logic Tìm kiếm & Sắp xếp danh sách lớp
  const visible = useMemo(() => {
    let list = (classes.data || []).filter((c: any) => {
      const matchCat = cat === "all" ? true : cat === "none" ? !c.category : c.category === cat;
      const q = search.toLowerCase();
      const matchSearch =
        (c.name || "").toLowerCase().includes(q) ||
        (c.subject || "").toLowerCase().includes(q) ||
        (c.grade || "").toLowerCase().includes(q);
      return matchCat && matchSearch;
    });

    return list.sort((a: any, b: any) => {
      if (sortBy === "name-asc") return (a.name || "").localeCompare(b.name || "", "vi", { sensitivity: "base" });
      if (sortBy === "name-desc") return (b.name || "").localeCompare(a.name || "", "vi", { sensitivity: "base" });
      if (sortBy === "created-desc") return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      if (sortBy === "created-asc") return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      if (sortBy === "students-desc") return studentCount(b.id) - studentCount(a.id);
      if (sortBy === "students-asc") return studentCount(a.id) - studentCount(b.id);
      return 0;
    });
  }, [classes.data, cat, search, sortBy, enrollments.data]);

  useEffect(() => {
    document.title = `${t.classes} — ${t.appName}`;
  }, [t]);

  const totalStudentsAll = (classes.data || []).reduce((sum: number, c: any) => sum + studentCount(c.id), 0);

  const handleDelete = async (id: string) => {
    if (!(await confirm({ description: t.confirmDelete, destructive: true }))) return;
    const { error } = await supabase.from("classes").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      qc.invalidateQueries({ queryKey: qk.classes });
      toast.success(t.delete);
    }
  };

  // Lưu màu tự chọn của lớp (mã #rrggbb) vào cột color
  const commitColor = async (c: any, hex: string) => {
    const { error } = await supabase.from("classes").update({ color: hex } as any).eq("id", c.id);
    if (error) toast.error(error.message);
    else await qc.invalidateQueries({ queryKey: qk.classes });
    colors.clear(c.id); // bỏ màu xem trước: lưu được thì dữ liệu mới đã có màu này, lỗi thì quay về màu cũ
  };

  const classColor = (c: any) => colors.draft[c.id] ?? colorOf(c.color, c.id);

  const colorPicker = (c: any) => (
    <ColorPickerButton
      value={classColor(c)}
      label="Chọn màu lớp"
      onPreview={(hex) => colors.set(c.id, hex)}
      onCommit={(hex) => commitColor(c, hex)}
    />
  );

  // Nút vào lớp online. z-20 để nằm trên lớp Link phủ kín thẻ (z-10), bấm vào sẽ mở link thay vì sang trang chi tiết lớp
  const joinLink = (c: any) => {
    const url = linkOf(c);
    if (!url) return null;
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
        className={cn("relative z-20 inline-flex h-9 max-w-full shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-white hover:brightness-110", INK_BG, RING)}
      >
        <Video className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Vào lớp online</span>
        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
      </a>
    );
  };

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
  };
  const vi = lang === "vi";

  // Số liệu nhanh cho phần chào (tính trên toàn bộ lớp, không phụ thuộc bộ lọc / ô tìm kiếm)
  const allClasses: any[] = classes.data || [];
  const totalClasses = allClasses.length;
  const weeklySlots = (schedules.data || []).length;
  const onlineCount = allClasses.filter((c: any) => isOnline(c)).length;
  const scheduledCount = allClasses.filter((c: any) => slots(c.id).length > 0).length;
  const unscheduledCount = totalClasses - scheduledCount;
  const scheduledPct = totalClasses > 0 ? Math.round((scheduledCount / totalClasses) * 100) : 0;
  const previewClasses = allClasses.slice(0, 5);
  const catCounts = [
    { label: catLabels.math, value: allClasses.filter((c: any) => c.category === "math").length },
    { label: catLabels.english, value: allClasses.filter((c: any) => c.category === "english").length },
    { label: catLabels.none, value: allClasses.filter((c: any) => !c.category).length },
  ];
  const dateLabel = new Date().toLocaleDateString(vi ? "vi-VN" : "en-US", { weekday: "long", day: "numeric", month: "long" });

  const statCards = [
    { label: vi ? "Lượt học sinh" : "Enrollments", value: totalStudentsAll, icon: Users, tile: "bg-blue-50 text-blue-700" },
    { label: vi ? "Ca học mỗi tuần" : "Weekly slots", value: weeklySlots, icon: CalendarRange, tile: "bg-amber-50 text-amber-700" },
    { label: vi ? "Lớp online" : "Online classes", value: onlineCount, icon: Video, tile: "bg-violet-50 text-violet-700" },
  ];

  const slotChips = (c: any, bg: string) =>
    slots(c.id).map((s: any) => (
      <span key={s.id} className={cn(SLOT_CHIP, bg)}>
        <span className="rounded-full bg-[#FFE7A3] px-2 py-0.5 tabular-nums text-[#4A3500]">{s.start_time.slice(0, 5)}</span>
        {t.days[s.day_of_week]}
      </span>
    ));

  const rowMenu = (c: any) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Tùy chọn" className={cn(ICON_BTN, "grid place-items-center")}>
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40 rounded-2xl p-1.5">
        <DropdownMenuItem
          onClick={() => {
            setEditing(c);
            setOpen(true);
          }}
          className="cursor-pointer gap-2 rounded-lg py-2 text-sm font-medium"
        >
          <Pencil className="h-4 w-4 text-zinc-500" /> {t.edit || "Chỉnh sửa"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleDelete(c.id)}
          className="cursor-pointer gap-2 rounded-lg py-2 text-sm font-medium text-rose-600 focus:bg-rose-50 focus:text-rose-600"
        >
          <Trash2 className="h-4 w-4" /> {t.delete || "Xóa lớp"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className={cn("mx-auto w-full max-w-[1600px] space-y-[18px] pb-16 text-[#1C1B33]", FONT)} style={brandVars}>
      <style>{PAGE_CSS}</style>

      {/* ========== TIÊU ĐỀ TRANG ========== */}
      <header className="cls-rise flex flex-wrap items-end justify-between gap-4 px-1 pt-3.5">
        <div className="min-w-0">
          <div className="text-xs text-[#6C6B88]">
            {vi ? "Quản lý lớp học" : "Class management"} <span aria-hidden className="text-slate-300">/</span> {dateLabel}
          </div>
          <h1 className={cn(DISPLAY, "text-[clamp(30px,4vw,52px)] font-extrabold leading-[1.15] tracking-[-0.025em]")}>{t.classes}</h1>
          <p className="text-sm text-[#5D5C78]">
            {vi ? "Quản lý lớp học, sĩ số và ca học trong tuần." : "Manage classes, enrolled students and weekly schedules."}
          </p>
        </div>
        {unscheduledCount > 0 && (
          <div className="flex items-center gap-2.5 rounded-full bg-[#FFE7A3] py-1.5 pl-1.5 pr-4 text-[#4A3500]">
            <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-white">
              <CalendarClock className="h-4 w-4 text-amber-700" />
            </span>
            <span>
              <span className="block text-[11px]">{vi ? "Lịch dạy cần bổ sung" : "Schedule to complete"}</span>
              <span className="block text-[11px] font-bold">
                {unscheduledCount} {vi ? "lớp chưa xếp ca" : "unscheduled classes"}
              </span>
            </span>
          </div>
        )}
      </header>

      {/* ========== KHỐI CHÍNH + SỐ LIỆU ========== */}
      <div className="grid gap-[18px] xl:grid-cols-[minmax(0,1fr)_minmax(290px,350px)]">
        <section
          className="cls-rise flex min-h-[290px] min-w-0 flex-col justify-between gap-6 rounded-[24px] p-4 text-white sm:rounded-[32px] sm:p-[30px]"
          style={{ background: "linear-gradient(125deg, rgb(var(--d-ink-hover)), rgb(var(--d-ink)))", ...rise(60) }}
        >
          <div className="flex items-center justify-between gap-3 text-[13px] font-semibold">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#7CF2B6]" />
              {vi ? "Tổng quan lớp học" : "Class overview"}
            </span>
            <span className="text-white/80">
              {weeklySlots} {vi ? "ca mỗi tuần" : "weekly slots"}
            </span>
          </div>

          <div>
            <div className="flex items-baseline gap-3">
              <span className={cn(DISPLAY, "text-[clamp(56px,7vw,88px)] font-extrabold leading-none tabular-nums")}>
                <CountNum value={totalClasses} />
              </span>
              <span className="text-lg font-semibold text-white/80">{vi ? "lớp học" : "classes"}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {catCounts.map((x) => (
                <span key={x.label} className="rounded-full bg-white/[0.12] px-3 py-1 text-xs font-semibold">
                  {x.label} <b className="ml-1 tabular-nums">{x.value}</b>
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-white/[0.12] p-3">
            <div className="flex min-h-9 items-center -space-x-2">
              {previewClasses.map((c: any) => (
                <span
                  key={c.id}
                  title={c.name}
                  className="grid h-9 w-9 place-items-center rounded-full ring-2 ring-white/80"
                  style={solid(classColor(c))}
                >
                  <BookOpen className="h-4 w-4" />
                </span>
              ))}
              {totalClasses > previewClasses.length && (
                <span className="grid h-9 min-w-9 place-items-center rounded-full bg-white px-1.5 text-[11px] font-extrabold text-slate-900">
                  +{totalClasses - previewClasses.length}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-extrabold text-slate-900 transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} /> {t.addClass} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        <section className="cls-rise grid grid-cols-2 gap-3" style={rise(100)} aria-label={vi ? "Chỉ số tổng quan" : "Overview metrics"}>
          {statCards.map(({ label, value, icon: Icon, tile }) => (
            <div key={label} className={cn(PANEL, "flex min-w-0 flex-col justify-between gap-2.5 p-[18px]")}>
              <span className={cn("grid h-12 w-12 place-items-center rounded-[20px]", tile)}>
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <div className="text-xs font-bold text-slate-600">{label}</div>
                <div className={cn(DISPLAY, "text-4xl font-extrabold leading-tight tabular-nums")}>
                  <CountNum value={value} />
                </div>
              </div>
            </div>
          ))}
          <div className="flex min-w-0 flex-col justify-between gap-2 rounded-[28px] bg-[#CFF7E2] p-[18px] text-[#0B4A30]">
            <span className="text-[11px] font-bold uppercase">{vi ? "Đã xếp ca học" : "Scheduled"}</span>
            <span className={cn(DISPLAY, "text-[38px] font-extrabold leading-none tabular-nums")}>
              {scheduledPct}
              <small className="text-xl">%</small>
            </span>
            <span className="text-[11px] font-bold">
              {scheduledCount}/{totalClasses} {vi ? "lớp" : "classes"}
            </span>
            <span className="block h-[7px] rounded-full bg-white">
              <span className="block h-full rounded-full bg-[#14A46C]" style={{ width: `${scheduledPct}%` }} />
            </span>
          </div>
        </section>
      </div>

      {/* ========== DANH SÁCH LỚP ========== */}
      <section className={cn(PANEL, "cls-rise space-y-4 p-4 sm:p-[22px]")} style={rise(140)}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[color:rgb(var(--d-ink))]", "bg-[color:rgb(var(--d-tint))]")}>
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                {visible.length}
                {visible.length !== totalClasses ? ` / ${totalClasses}` : ""} {vi ? "lớp" : "classes"}
              </div>
              <h2 className={cn(DISPLAY, "text-xl font-extrabold leading-tight tracking-tight")}>{vi ? "Danh sách lớp" : "All classes"}</h2>
            </div>
          </div>
          <div className={cn(SEG, "shrink-0")}>
            {([["grid", LayoutGrid, "Lưới"], ["list", ListIcon, "Bảng"]] as const).map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                aria-label={label}
                onClick={() => setView(mode)}
                className={cn(segBtn(view === mode), "flex items-center gap-1.5")}
              >
                <Icon className="h-4 w-4" /> <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className={SEG}>
            {(["all", "math", "english", "none"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(k)} className={segBtn(cat === k)}>
                {catLabels[k]}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder={vi ? "Tìm theo tên lớp, môn học..." : "Search class name, subject..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={cn(FIELD, "pl-10")}
              />
            </div>
            <div className="sm:w-52">
              <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
                <SelectTrigger className={cn(FIELD, "w-full font-semibold text-slate-700")}>
                  <div className="flex items-center gap-2 truncate">
                    <ArrowUpDown className="h-4 w-4 shrink-0 text-slate-400" />
                    <SelectValue placeholder="Sắp xếp" />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-2xl text-sm">
                  <SelectItem value="name-asc">Tên lớp (A → Z)</SelectItem>
                  <SelectItem value="name-desc">Tên lớp (Z → A)</SelectItem>
                  <SelectItem value="created-desc">Mới nhất</SelectItem>
                  <SelectItem value="created-asc">Cũ nhất</SelectItem>
                  <SelectItem value="students-desc">Sĩ số (cao → thấp)</SelectItem>
                  <SelectItem value="students-asc">Sĩ số (thấp → cao)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className={cn("flex flex-col items-center gap-3 rounded-[22px] px-4 py-12 text-center", SOFT)}>
            <div className="grid h-16 w-16 place-items-center rounded-full bg-white text-[color:rgb(var(--d-ink))]">
              <BookOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className={cn(DISPLAY, "text-base font-bold")}>{t.nothingHere}</p>
              <p className="text-xs font-semibold text-slate-500">
                {vi ? "Không tìm thấy lớp học phù hợp với từ khóa hoặc bộ lọc." : "No classes found matching search or filter criteria."}
              </p>
            </div>
            <Button onClick={openCreate} className={BTN_PRIMARY}>
              <Plus className="h-4 w-4" /> {t.addClass}
            </Button>
          </div>
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((c: any, i: number) => {
              const color = classColor(c);
              return (
                <article
                  key={c.id}
                  className={cn("cls-rise group relative flex flex-col gap-3.5 rounded-[22px] p-4 transition-colors hover:bg-[color:rgb(var(--d-tint))]", SOFT)}
                  style={rise(160 + Math.min(i, 11) * 45)}
                >
                  <Link to={`/classes/${c.id}`} aria-label={`Xem lớp ${c.name}`} className={cn("absolute inset-0 z-10 rounded-[22px]", RING)} />

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-[20px]" style={solid(color)}>
                        <BookOpen className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 space-y-1.5">
                        <h3 className={cn(DISPLAY, "break-words text-base font-extrabold leading-snug")}>{c.name}</h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {c.subject && <span className={cn(PILL, "bg-white text-slate-600")}>{c.subject}</span>}
                          {c.grade && <span className={cn(PILL, "bg-white text-slate-600")}>{c.grade}</span>}
                          {isOnline(c) && <span className={cn(PILL, "bg-sky-100 text-sky-700")}>Online</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center">
                      {colorPicker(c)}
                      {rowMenu(c)}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {slots(c.id).length === 0 ? (
                      <span className={cn(PILL, "bg-rose-50 py-1 text-rose-600 ring-1 ring-rose-200")}>Chưa xếp ca học</span>
                    ) : (
                      slotChips(c, "bg-white")
                    )}
                  </div>

                  {linkOf(c) && (
                    <div className="flex min-w-0 items-center gap-2">
                      {joinLink(c)}
                      <span className="truncate text-xs text-slate-400">{hostOf(linkOf(c))}</span>
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-slate-700">
                        <Users className="h-4 w-4 text-slate-400" />
                        <span className="tabular-nums">{studentCount(c.id)}</span> {t.students.toLowerCase()}
                      </span>
                      {(c.start_date || c.end_date) && (
                        <span className="text-[11px] font-semibold tabular-nums text-slate-400">
                          {c.start_date && fmtDate(c.start_date)} {c.end_date && `– ${fmtDate(c.end_date)}`}
                        </span>
                      )}
                    </div>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-slate-400 transition-colors group-hover:bg-[color:rgb(var(--d-ink))] group-hover:text-white">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] border-separate border-spacing-y-2 text-left text-sm">
              <thead className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                <tr>
                  <th className="px-4">{t.className}</th>
                  <th className="px-4">{t.students}</th>
                  <th className="px-4">{t.weeklySchedule}</th>
                  <th className="px-4">Link học</th>
                  <th className="px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((c: any) => (
                  <tr key={c.id} className="[&>td]:bg-[#F4F5FC] [&>td]:px-4 [&>td]:py-3 hover:[&>td]:bg-[color:rgb(var(--d-tint))]">
                    <td className="rounded-l-[22px]">
                      <Link to={`/classes/${c.id}`} className={cn("flex items-center gap-3 rounded-2xl", RING)}>
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" style={solid(classColor(c))}>
                          <BookOpen className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className={cn(DISPLAY, "truncate font-extrabold")}>{c.name}</p>
                          <p className="text-xs text-slate-500">
                            {c.subject} {c.grade && `· ${c.grade}`}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="font-extrabold tabular-nums">{studentCount(c.id)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">{slotChips(c, "bg-white")}</div>
                    </td>
                    <td>{linkOf(c) ? joinLink(c) : <span className="text-xs text-slate-300">—</span>}</td>
                    <td className="rounded-r-[22px]">
                      <div className="flex items-center justify-end gap-0.5">
                        {colorPicker(c)}
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Sửa"
                          onClick={() => {
                            setEditing(c);
                            setOpen(true);
                          }}
                          className={ICON_BTN}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" aria-label="Xóa" onClick={() => handleDelete(c.id)} className={cn(ICON_BTN, "hover:bg-rose-50 hover:text-rose-600")}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ClassDialog open={open} onOpenChange={setOpen} cls={editing} />
    </div>
  );
}