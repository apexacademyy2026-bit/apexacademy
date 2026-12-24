import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Grid2X2, List as ListIcon, ArrowUpRight, Trash2, Pencil, Phone, AlertCircle, MessageCircle, Copy, X } from "lucide-react";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEnrollments, useClasses } from "@/hooks/useData";
import StudentDialog from "@/components/StudentDialog";
import { useConfirm } from "@/components/ConfirmProvider";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ColorPickerButton, { colorOf, useColorDraft } from "@/components/Colorpickerbutton";

/* Trang Students dùng cùng ngôn ngữ thiết kế với Dashboard: tiêu đề lớn, khối nhấn màu chủ đạo + 4 ô số liệu,
   danh sách bên trái, hồ sơ xem nhanh bên phải (màn hình nhỏ: bảng trượt từ dưới lên). */
const DEFAULT_BRAND = "#5B4BDB"; // giữ giống DEFAULT_BRAND trong Dashboard.tsx

function themeCss() {
  let hex = DEFAULT_BRAND;
  try {
    const v = JSON.parse(window.localStorage.getItem("dashboard-brand-color") || "null");
    if (v?.d === DEFAULT_BRAND && /^#[0-9a-f]{6}$/i.test(v.c)) hex = v.c;
  } catch { /* dùng màu mặc định */ }
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const l0 = (max + min) / 2;
  const s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
  const s = s0 < 0.08 ? s0 : Math.min(0.9, Math.max(0.58, s0));
  const rgb = (li: number, sat = s) => [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (li - sat * Math.min(li, 1 - li) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
  const lum = (c: number[]) => c.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : Math.pow((x / 255 + 0.055) / 1.055, 2.4)))
    .reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
  let l = Math.min(0.48, Math.max(0.28, l0));
  while (l > 0.14 && 1.05 / (lum(rgb(l)) + 0.05) < 4.8) l -= 0.01;
  return `@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap');
:root{--pg:${rgb(l).join(" ")};--pg-deep:${rgb(Math.max(0.12, l - 0.07)).join(" ")};--pg-tint:${rgb(0.96, s0 < 0.08 ? s0 : 0.62).join(" ")}}
.stu{font-family:'Be Vietnam Pro',sans-serif;color:#1C1B33;max-width:1600px;margin:0 auto;padding:8px 8px 64px;display:grid;gap:18px;align-items:start;grid-template-columns:minmax(0,1fr) minmax(290px,350px);grid-template-areas:"head head" "hero stat" "list side"}
.stu h1,.stu h2,.stu .num{font-family:'Bricolage Grotesque',sans-serif}
.stu-head{grid-area:head;display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;padding:14px 4px 4px}
.stu-head h1{font-size:clamp(30px,4vw,52px);font-weight:800;line-height:1.15;letter-spacing:-.025em}
.panel{min-width:0;background:#fff;border-radius:28px;padding:22px}
.hero{grid-area:hero;align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;gap:20px;min-height:290px;padding:30px;border-radius:32px;color:#fff;background:linear-gradient(125deg,rgb(var(--pg-deep)),rgb(var(--pg)))}
.stats{grid-area:stat;align-self:stretch;display:grid;grid-template-columns:1fr 1fr;gap:12px}
.stat{display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:18px;border-radius:28px;background:#fff;text-align:left;font-size:12px;font-weight:700}
.stat .num{font-size:38px;font-weight:800;line-height:1}
.list{grid-area:list}.side{grid-area:side;position:sticky;top:16px}
.soft{background:#F4F5FC}
@media(max-width:1200px){.stu{grid-template-columns:minmax(0,1fr);grid-template-areas:"head" "hero" "stat" "list"}.side{display:none}.side.open{display:block;position:fixed;top:auto;left:8px;right:8px;bottom:8px;max-height:82vh;overflow:auto;z-index:50}}
@media(max-width:640px){.panel,.hero{padding:16px;border-radius:24px}}`;
}

// Ngày thu kế tiếp (tháng ngắn hơn thì lấy ngày cuối tháng)
const nextDue = (day: number) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (m: number) => new Date(now.getFullYear(), m, Math.min(day, new Date(now.getFullYear(), m + 1, 0).getDate()));
  let date = at(now.getMonth());
  if (date < today) date = at(now.getMonth() + 1);
  return { date, days: Math.round((date.getTime() - today.getTime()) / 86400000) };
};
const isSoon = (s: any) => !!s.billingDay && nextDue(s.billingDay).days <= 7;
const isTodo = (s: any) => !s.billingDay || !s.displayParentPhone || !s.studentClasses.length;
const FILTERS: [string, string, (s: any) => boolean][] = [
  ["all", "Tất cả", () => true],
  ["soon", "Sắp đến ngày thu", isSoon],
  ["todo", "Cần bổ sung", isTodo],
  ["noclass", "Chưa vào lớp", (s) => !s.studentClasses.length],
  ["nobill", "Chưa đặt ngày thu", (s) => !s.billingDay],
  ["nophone", "Thiếu SĐT phụ huynh", (s) => !s.displayParentPhone],
];
const BTN = "inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color:rgb(var(--pg)/0.25)]";
const BRAND_BTN = `${BTN} bg-[color:rgb(var(--pg))] text-white hover:brightness-110`;
const SOFT_BTN = `${BTN} soft hover:bg-[color:rgb(var(--pg-tint))]`;

// Chọn chữ mận đậm hay trắng để luôn đọc rõ trên màu nền do người dùng chọn
const inkOn = (c: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? "rgb(var(--pg))" : "#ffffff";
};
// Ô màu đặc, có quầng sáng cùng màu để nổi bật
const solid = (c: string): CSSProperties => ({
  background: c,
  color: inkOn(c),
});
const cleanName = (val: any) => {
  if (!val || typeof val !== "string") return "";
  const trimmed = val.trim();
  if (["game", "vi", "en"].includes(trimmed.toLowerCase())) return "";
  return trimmed;
};

export default function Students() {
  const { t, user } = useApp();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const enrollmentsQuery = useEnrollments();
  const classesQuery = useClasses();
  // Màu đang kéo dở của từng học sinh (xem trước ngay, chưa lưu)
  const colors = useColorDraft();

  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "created-desc" | "created-asc" | "grade-asc">("name-asc");

  const { data: students = [] } = useQuery({
    queryKey: ["students-list", user?.id],
    enabled: !!user?.id,
    // Luôn tải lại khi mở trang, để các chỉnh sửa trong hồ sơ học sinh (như ngày thu học phí) hiện ngay ở đây
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("*").eq("user_id", user.id).order("name");
      if (error) throw error;
      return data || [];
    },
  });

  const enrichedStudents = useMemo(() => {
    const enrollmentsList = Array.isArray(enrollmentsQuery?.data) ? enrollmentsQuery.data : Array.isArray(enrollmentsQuery) ? enrollmentsQuery : [];
    const classesList = Array.isArray(classesQuery?.data) ? classesQuery.data : Array.isArray(classesQuery) ? classesQuery : [];

    return students.map((st: any) => {
      const cleaned = cleanName(st.name);
      const rawParentName = cleanName(st.parent_name);
      const rawParentPhone = st.parent_phone?.trim();
      const cids = enrollmentsList.filter((e: any) => e.student_id === st.id).map((e: any) => e.class_id);

      // Ngày thu học phí hằng tháng (cột billing_day), chưa đặt thì để trống
      const billingDayNum = Number(st.billing_day);
      const billingDay = billingDayNum >= 1 && billingDayNum <= 31 ? billingDayNum : null;

      return {
        ...st,
        displayName: cleaned || "Chưa đặt tên",
        initial: cleaned ? cleaned.charAt(0).toUpperCase() : "?",
        displayPhone: st.phone || "—",
        displayGrade: st.grade || "—",
        displayParentName: rawParentName !== "" ? rawParentName : null,
        displayParentPhone: rawParentPhone ? rawParentPhone : null,
        accent: colorOf(st.color, st.id ?? cleaned),
        studentClasses: classesList.filter((c: any) => cids.includes(c.id)),
        billingDay,
      };
    });
  }, [students, enrollmentsQuery, classesQuery]);

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase();
    const list = enrichedStudents.filter(
      (st: any) =>
        st.displayName.toLowerCase().includes(q) ||
        String(st.displayPhone).toLowerCase().includes(q) ||
        (st.displayParentName && st.displayParentName.toLowerCase().includes(q)) ||
        (st.displayParentPhone && st.displayParentPhone.toLowerCase().includes(q))
    );
    return list.sort((a: any, b: any) => {
      if (sortBy === "name-asc") return a.displayName.localeCompare(b.displayName, "vi", { sensitivity: "base" });
      if (sortBy === "name-desc") return b.displayName.localeCompare(a.displayName, "vi", { sensitivity: "base" });
      if (sortBy === "created-desc") return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      if (sortBy === "created-asc") return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      if (sortBy === "grade-asc") return (parseInt(a.displayGrade) || 0) - (parseInt(b.displayGrade) || 0);
      return 0;
    });
  }, [enrichedStudents, search, sortBy]);

  // Số liệu nhanh cho phần chào (tính trên toàn bộ học sinh, không phụ thuộc ô tìm kiếm)
  const stats = useMemo(() => {
    const total = enrichedStudents.length;
    const enrolled = enrichedStudents.filter((s: any) => s.studentClasses.length > 0).length;
    const monthly = enrichedStudents.filter((s: any) => s.payment_mode === "monthly").length;
    const noBilling = enrichedStudents.filter((s: any) => !s.billingDay).length;
    return {
      total,
      enrolled,
      monthly,
      session: total - monthly,
      noBilling,
      pct: total > 0 ? Math.round((enrolled / total) * 100) : 0,
    };
  }, [enrichedStudents]);

  const openCreate = () => {
    setSelectedStudent(null);
    setDialogOpen(true);
  };
  const openEdit = (e: React.MouseEvent, st: any) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedStudent(st);
    setDialogOpen(true);
  };
  const handleDelete = async (e: React.MouseEvent, st: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (!(await confirm({ description: t.confirmDelete, destructive: true }))) return;
    const { error } = await supabase.from("students").delete().eq("id", st.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t.save);
    qc.invalidateQueries({ queryKey: ["students-list"] });
  };

  // Màu hiển thị của học sinh: màu đang kéo dở nếu có, không thì màu đã lưu
  const accentOf = (st: any): string => colors.draft[st.id] ?? st.accent;

  // Lưu màu tự chọn của học sinh (mã #rrggbb) vào cột color
  const commitColor = async (st: any, hex: string) => {
    const { error } = await supabase.from("students").update({ color: hex } as any).eq("id", st.id);
    if (error) toast.error(error.message);
    else {
      qc.invalidateQueries({ queryKey: ["student", st.id] });
      await qc.invalidateQueries({ queryKey: ["students-list"] });
    }
    colors.clear(st.id); // bỏ màu xem trước: lưu được thì dữ liệu mới đã có màu này, lỗi thì quay về màu cũ
  };

  const colorPicker = (st: any) => (
    <ColorPickerButton
      value={accentOf(st)}
      label="Chọn màu học sinh"
      onPreview={(hex) => colors.set(st.id, hex)}
      onCommit={(hex) => commitColor(st, hex)}
    />
  );

  const [filter, setFilter] = useState("all");
  const [classId, setClassId] = useState("");
  const [pickedId, setPickedId] = useState<any>(null);
  const [sheet, setSheet] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Bấm "/" để nhảy vào ô tìm kiếm, Esc để đóng bảng xem nhanh
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheet(false);
      const el = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !el.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const test = FILTERS.find((f) => f[0] === filter)![2];
  const shown = filteredStudents.filter((s: any) => test(s) && (!classId || s.studentClasses.some((c: any) => String(c.id) === classId)));
  const picked: any = shown.find((s: any) => s.id === pickedId) ?? shown[0];
  const classOptions: any[] = Array.from(new Map(enrichedStudents.flatMap((s: any) => s.studentClasses.map((c: any) => [c.id, c]))).values());
  const todoCount = enrichedStudents.filter(isTodo).length;
  const soonCount = enrichedStudents.filter(isSoon).length;
  const upcoming = enrichedStudents.filter((s: any) => s.billingDay).map((s: any) => ({ s, ...nextDue(s.billingDay) })).sort((a, b) => a.days - b.days);
  const next = upcoming[0];
  const nextGroup = upcoming.filter((u) => u.days === next?.days);

  const show = (key: string) => { setFilter(key); setClassId(""); setSearch(""); document.getElementById("stu-list")?.scrollIntoView({ behavior: "smooth" }); };
  const pick = (id: any) => { setPickedId(id); setSheet(true); };
  const avatar = (st: any, size: string) => (
    <span className={cn("grid shrink-0 place-items-center rounded-full font-bold", size)} style={solid(accentOf(st))}>{st.initial}</span>
  );
  const phone: string | null = picked ? picked.displayParentPhone || picked.phone || null : null;

  return (
    <div className="stu">
      <style>{themeCss()}</style>

      <header className="stu-head">
        <div>
          <p className="text-xs text-[#6C6B88]">Quản lý / {new Date().toLocaleDateString("vi-VN")}</p>
          <h1>{t.students || "Học sinh"}</h1>
          <p className="text-sm text-[#5D5C78]">{stats.total} hồ sơ, {stats.enrolled} học sinh đã vào lớp</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {todoCount > 0 && (
            <button type="button" onClick={() => show("todo")} className={cn(BTN, "bg-[#FFE7A3] text-[#4A3500]")}>
              <AlertCircle className="h-4 w-4" /> {todoCount} hồ sơ cần bổ sung
            </button>
          )}
          <button type="button" onClick={openCreate} className={BRAND_BTN}><Plus className="h-4 w-4" /> {t.addStudent || "Thêm học sinh"}</button>
        </div>
      </header>

      <section className="hero" aria-label="Kỳ thu học phí tiếp theo">
        <p className="text-sm font-semibold">Ngày thu học phí tiếp theo</p>
        {next ? (
          <div>
            <p className="num text-6xl font-extrabold leading-none">{next.days === 0 ? "Hôm nay" : `${next.days} ngày`}</p>
            <p className="mt-2 text-sm text-white/80">{next.date.toLocaleDateString("vi-VN")}, {nextGroup.length} học sinh</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {nextGroup.slice(0, 6).map(({ s }) => (
                <button key={s.id} type="button" onClick={() => { setFilter("all"); setClassId(""); setSearch(""); pick(s.id); }} className="flex items-center gap-2 rounded-full bg-white/15 py-1 pl-1 pr-3 text-xs font-semibold hover:bg-white/25">
                  {avatar(s, "h-7 w-7 text-[11px]")} {s.displayName}
                </button>
              ))}
              {nextGroup.length > 6 && <span className="self-center text-xs">+{nextGroup.length - 6}</span>}
            </div>
          </div>
        ) : (
          <h2 className="text-2xl font-bold">Chưa học sinh nào được đặt ngày thu</h2>
        )}
        <div className="flex items-center justify-between gap-3 rounded-[22px] bg-white/10 p-3">
          <span className="text-sm">{soonCount} học sinh đến ngày thu trong 7 ngày tới</span>
          <button type="button" onClick={() => show(next ? "soon" : "nobill")} className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-900">{next ? "Xem danh sách" : "Đặt ngày thu"}</button>
        </div>
      </section>

      <section className="stats" aria-label="Số liệu học sinh">
        <button type="button" className="stat" onClick={() => show("all")}>Tổng học sinh<span className="num">{stats.total}</span></button>
        <button type="button" className="stat !bg-[#CFF7E2] text-[#0B4A30]" onClick={() => show("noclass")}>
          Đã vào lớp<span className="num">{stats.pct}%</span>
          <span className="block h-[7px] rounded-full bg-white"><span className="block h-full rounded-full bg-[#14A46C]" style={{ width: `${stats.pct}%` }} /></span>
        </button>
        <div className="stat">Thu theo tháng<span className="num">{stats.monthly}</span></div>
        <div className="stat">Thu theo buổi<span className="num">{stats.session}</span></div>
      </section>

      <section id="stu-list" className="panel list space-y-4 scroll-mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="soft flex h-10 min-w-[14rem] flex-1 items-center gap-2 rounded-full px-4">
            <Search className="h-4 w-4 text-slate-400" />
            <input ref={searchRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên, SĐT (bấm /)" aria-label="Tìm học sinh" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <select value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Lọc theo lớp" className={SOFT_BTN}>
            <option value="">Mọi lớp</option>
            {classOptions.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} aria-label="Sắp xếp" className={SOFT_BTN}>
            <option value="name-asc">Tên A → Z</option>
            <option value="name-desc">Tên Z → A</option>
            <option value="created-desc">Mới nhất</option>
            <option value="created-asc">Cũ nhất</option>
            <option value="grade-asc">Khối lớp</option>
          </select>
          <button type="button" onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")} aria-label={viewMode === "grid" ? "Xem dạng danh sách" : "Xem dạng lưới"} className={SOFT_BTN}>
            {viewMode === "grid" ? <ListIcon className="h-4 w-4" /> : <Grid2X2 className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map(([key, label, fn]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={cn("shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold", filter === key ? "bg-[#1C1B33] text-white" : "soft text-[#5D5C78]")}>
              {label} <span className="tabular-nums opacity-60">{enrichedStudents.filter(fn).length}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="soft rounded-[22px] p-10 text-center text-sm text-[#5D5C78]">
            <p>{stats.total ? "Không có học sinh nào khớp bộ lọc." : "Chưa có học sinh nào."}</p>
            <button type="button" onClick={stats.total ? () => show("all") : openCreate} className={cn(BRAND_BTN, "mt-3")}>{stats.total ? "Xóa bộ lọc" : "Thêm học sinh"}</button>
          </div>
        ) : (
          <ul className={cn("grid gap-3", viewMode === "grid" && "md:grid-cols-2")}>
            {shown.map((st: any) => (
              <li key={st.id} className={cn("soft relative flex flex-wrap items-center gap-3 rounded-[22px] p-4 hover:bg-[color:rgb(var(--pg-tint))]", picked?.id === st.id && "ring-2 ring-[color:rgb(var(--pg))]")}>
                <button type="button" onClick={() => pick(st.id)} aria-label={`Xem nhanh ${st.displayName}`} aria-pressed={picked?.id === st.id} className="absolute inset-0 rounded-[22px]" />
                {avatar(st, "h-11 w-11")}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{st.displayName}</p>
                  <p className="truncate text-xs text-[#5D5C78]">Lớp {st.displayGrade}, {st.studentClasses.map((c: any) => c.name).join(", ") || "chưa vào lớp"}</p>
                </div>
                <span className={cn("rounded-lg px-2 py-1 text-xs font-semibold", isSoon(st) ? "bg-[#FFE7A3] text-[#4A3500]" : "bg-white text-[#5D5C78]")}>
                  {st.billingDay ? `Thu ngày ${st.billingDay}` : "Chưa đặt ngày"}
                </span>
                <Link to={`/students/${st.id}`} aria-label={`Mở hồ sơ ${st.displayName}`} className="relative grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-[color:rgb(var(--pg))] hover:text-white">
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sheet && <button type="button" aria-label="Đóng" onClick={() => setSheet(false)} className="fixed inset-0 z-40 bg-black/30 min-[1201px]:hidden" />}
      {picked && (
        <aside className={cn("panel side space-y-5", sheet && "open")} aria-label="Xem nhanh học sinh">
          <div className="flex items-center gap-3">
            {avatar(picked, "h-16 w-16 text-2xl")}
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold leading-tight">{picked.displayName}</h2>
              <p className="text-xs text-[#5D5C78]">Lớp {picked.displayGrade}, thu theo {picked.payment_mode === "monthly" ? "tháng" : "buổi"}</p>
            </div>
            <button type="button" onClick={() => setSheet(false)} aria-label="Đóng" className="min-[1201px]:hidden"><X className="h-5 w-5" /></button>
          </div>
          {phone && (
            <div className="grid grid-cols-3 gap-2">
              <a href={`tel:${phone}`} className={SOFT_BTN}><Phone className="h-4 w-4" /> Gọi</a>
              <a href={`https://zalo.me/${phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className={SOFT_BTN}><MessageCircle className="h-4 w-4" /> Zalo</a>
              <button type="button" onClick={() => navigator.clipboard.writeText(phone).then(() => toast.success("Đã sao chép số"), () => toast.error("Không sao chép được"))} className={SOFT_BTN}><Copy className="h-4 w-4" /> Chép</button>
            </div>
          )}
          <dl className="soft space-y-3 rounded-[22px] p-4 text-sm">
            {[
              ["Phụ huynh", picked.displayParentName],
              ["SĐT phụ huynh", picked.displayParentPhone],
              ["SĐT học sinh", picked.phone],
              ["Ngày thu kế tiếp", picked.billingDay ? nextDue(picked.billingDay).date.toLocaleDateString("vi-VN") : null],
              ["Lớp tham gia", picked.studentClasses.map((c: any) => c.name).join(", ")],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="shrink-0 text-[#5D5C78]">{label}</dt>
                <dd className={cn("text-right", value ? "font-semibold" : "text-slate-400")}>{value || "Chưa có"}</dd>
              </div>
            ))}
          </dl>
          <Link to={`/students/${picked.id}`} className={cn(BRAND_BTN, "w-full")}>Mở hồ sơ <ArrowUpRight className="h-4 w-4" /></Link>
          <div className="flex items-center gap-2">
            {colorPicker(picked)}
            <button type="button" onClick={(e) => openEdit(e, picked)} className={cn(SOFT_BTN, "flex-1")}><Pencil className="h-4 w-4" /> Sửa</button>
            <button type="button" onClick={(e) => handleDelete(e, picked)} className={cn(BTN, "bg-rose-50 text-rose-600")}><Trash2 className="h-4 w-4" /> Xóa</button>
          </div>
        </aside>
      )}

      <StudentDialog
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o);
          if (!o) {
            setSelectedStudent(null);
            qc.invalidateQueries({ queryKey: ["students-list"] });
          }
        }}
        student={selectedStudent}
      />
    </div>
  );
}