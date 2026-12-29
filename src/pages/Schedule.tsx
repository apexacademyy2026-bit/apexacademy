import { useEffect, useMemo, useState, useRef } from "react";
import type { CSSProperties } from "react";
import { Plus, ChevronLeft, ChevronRight, Trash2, Check, Clock, Printer, CalendarRange, CalendarCheck2, Repeat, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useApp } from "@/contexts/AppContext";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useEvents, useClasses, useClassSchedules, useEnrollments, useStudents, useAttendance } from "@/hooks/useData";
import { toast } from "sonner";
import { addDays, addMonths, startOfWeek, format, isSameDay } from "date-fns";
import { getStoredGoogleCalendarSelection, getStoredGoogleCalendarToken, listGoogleCalendarEvents } from "@/lib/google-calendar";
import { cn } from "@/lib/utils";
import { resolveStudentColor } from "@/lib/studentColor";

// Cấu hình khung giờ hiển thị của lịch tuần
const HOUR_START = 6;     // Bắt đầu từ 06:00
const HOUR_END = 23;      // Kết thúc 23:00
const HOUR_HEIGHT = 40;   // Chiều cao mỗi ô giờ
const SCHEDULE_MAX_HEIGHT = 740;

/* Giao diện cùng phong cách với Dashboard và trang Lớp học: khối trắng bo tròn, nền ô tím nhạt,
   màu chủ đạo lấy theo màu đã chọn ở Dashboard. Màu của từng lớp vẫn dùng cho các buổi học:
   buổi đã có thật là khối màu đặc, buổi theo lịch cố định chưa tạo là khối nhạt viền nét đứt. */
const FONT = "font-['Be_Vietnam_Pro',sans-serif]";
const DISPLAY = "font-['Bricolage_Grotesque',sans-serif]";
const INK_BG = "bg-[color:rgb(var(--d-ink))]";
const RING = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color:rgb(var(--d-ink)/0.25)]";
const FIELD =
  "h-11 rounded-xl border-0 bg-[#F4F5FC] text-sm font-medium shadow-none focus:ring-4 focus:ring-[color:rgb(var(--d-ink)/0.18)] focus:ring-offset-0 focus-visible:ring-4 focus-visible:ring-[color:rgb(var(--d-ink)/0.18)] focus-visible:ring-offset-0";
const AREA =
  "rounded-xl border-0 bg-[#F4F5FC] text-sm shadow-none focus-visible:ring-4 focus-visible:ring-[color:rgb(var(--d-ink)/0.18)] focus-visible:ring-offset-0";
const LABEL = "text-xs font-bold text-slate-600";
const CARD = "space-y-4 rounded-[22px] bg-white p-4";
const PRIMARY = `h-11 gap-2 rounded-xl ${INK_BG} px-5 text-sm font-bold text-white shadow-none hover:bg-[color:rgb(var(--d-ink-hover))]`;
const GHOST = "h-11 rounded-xl px-4 text-sm font-bold text-slate-600 hover:bg-[#F4F5FC] hover:text-slate-900";
const NAV_BTN = "h-10 w-10 shrink-0 rounded-full bg-[#F4F5FC] text-slate-600 hover:bg-[color:rgb(var(--d-tint))] hover:text-slate-900";
const SEG = "flex items-center gap-1 rounded-full bg-[#F4F5FC] p-1";
const DLG = `flex max-h-[92vh] w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-[28px] border-0 bg-[#ECEEF8] p-0 text-[#1C1B33] shadow-2xl sm:rounded-[28px] ${FONT}`;
// Nút đóng (X) nằm trên nền màu đậm nên đổi sang trắng
const DLG_CLOSE =
  "[&>button]:right-6 [&>button]:top-6 [&>button]:grid [&>button]:h-8 [&>button]:w-8 [&>button]:place-items-center [&>button]:rounded-full [&>button]:bg-white/15 [&>button]:text-white [&>button]:opacity-100 [&>button:hover]:bg-white/25";
const DLG_HEAD = "m-2 shrink-0 space-y-0 rounded-[22px] p-4 pr-14 text-left text-white sm:m-3 sm:p-5 sm:pr-16";
const DLG_BODY = "min-h-0 flex-1 space-y-3 overflow-y-auto px-2 pb-3 sm:px-3";
const DLG_FOOT = "flex shrink-0 flex-row items-center gap-2 bg-white px-4 py-3 sm:space-x-0 sm:px-5";
const HERO_BG: CSSProperties = { background: "linear-gradient(125deg, rgb(var(--d-ink-hover)), rgb(var(--d-ink)))" };
const GOOGLE_COLOR = "#4F46E5";

const PAGE_CSS = `@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&display=swap');`;

// Hai giá trị này phải trùng với trang Dashboard (sửa DEFAULT_BRAND ở đó thì sửa cả ở đây)
const DEFAULT_BRAND = "#5B4BDB";
const BRAND_STORAGE_KEY = "dashboard-brand-color";
const hexToHsl = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return [213, 94, 78];
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
};

const hslToHex = (h: number, s: number, l: number) => {
  const S = s / 100;
  const L = l / 100;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return L - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  const hex = (x: number) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
};

// Đọc màu chủ đạo đã chọn ở Dashboard rồi tạo các biến màu (cùng công thức với Dashboard).
// Popup được vẽ ở ngoài trang nên phải tự đặt biến màu cho mình.
const readBrandVars = (): CSSProperties => {
  let hex = DEFAULT_BRAND;
  try {
    const v = JSON.parse(window.localStorage.getItem(BRAND_STORAGE_KEY) || "null");
    if (v && v.d === DEFAULT_BRAND && /^#[0-9a-f]{6}$/i.test(v.c)) hex = v.c;
  } catch {
    /* trình duyệt chặn lưu trữ: dùng màu mặc định */
  }
  const [h, s0, l0] = hexToHsl(hex);
  const neutral = s0 < 8;
  const sat = neutral ? s0 : Math.min(90, Math.max(58, s0));
  const rgb = (s: number, l: number) => {
    const n = parseInt(hslToHex(h, s, l).slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  // Đậm bớt màu nếu quá sáng để chữ trắng luôn đọc rõ (độ tương phản tối thiểu 4.8)
  const contrast = (c: number[]) => {
    const [r, g, b] = c.map((x) => {
      const v = x / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
  };
  let ink = Math.min(48, Math.max(28, l0));
  while (ink > 14 && contrast(rgb(sat, ink)) < 4.8) ink -= 1;
  return {
    "--d-ink": rgb(sat, ink).join(" "),
    "--d-ink-hover": rgb(sat, Math.max(12, ink - 7)).join(" "),
    "--d-tint": rgb(neutral ? s0 : 62, 96).join(" "),
  } as CSSProperties;
};


// Chọn chữ tối hay trắng để luôn đọc rõ trên màu nền
const inkOn = (c: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? "#1C1B33" : "#ffffff";
};
const solid = (c: string): CSSProperties => ({ background: c, color: inkOn(c) });
// Phủ một lớp màu nhạt lên nền trắng, và chữ đậm cùng tông
const wash = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, white)`;
const deep = (c: string) => `color-mix(in srgb, ${c} 62%, black)`;
// Khối buổi học: đã có thật → màu đặc; theo lịch cố định, chưa tạo → nhạt, viền nét đứt
const eventStyle = (color: string, virtual: boolean): CSSProperties =>
  virtual
    ? { background: wash(color, 16), color: deep(color), border: `1.5px dashed ${color}` }
    : { background: color, color: inkOn(color), border: `1.5px solid ${color}` };

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

function layoutColumns<T extends { start_time: string; end_time: string }>(events: T[]) {
  const sorted = [...events].sort((a, b) => a.start_time.localeCompare(b.start_time));
  const cols: T[][] = [];
  const placed: { ev: T; col: number; cols: number }[] = [];
  for (const ev of sorted) {
    let col = 0;
    while (true) {
      const c = cols[col] || [];
      const overlap = c.some(
        (x) => toMinutes(ev.start_time) < toMinutes(x.end_time) && toMinutes(ev.end_time) > toMinutes(x.start_time)
      );
      if (!overlap) {
        cols[col] = [...c, ev];
        placed.push({ ev, col, cols: 0 });
        break;
      }
      col++;
    }
  }
  const total = Math.max(1, cols.length);
  return placed.map((p) => ({ ...p, cols: total }));
}

/* ---------------- DIALOG THÊM SỰ KIỆN ---------------- */
// Đặt ngoài component Schedule để dữ liệu đang gõ không bị mất khi trang tải lại dữ liệu nền
function EventDialog({ open, onOpenChange, date, classes, defaultHour }: any) {
  const { t, user, lang } = useApp();
  const vi = lang === "vi";
  const brandVars = useMemo(readBrandVars, [open]);
  const qc = useQueryClient();
  const [addToFixed, setAddToFixed] = useState(false);
  const [classId, setClassId] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("19:30");
  const [d, setD] = useState(format(date || new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (date) setD(format(date, "yyyy-MM-dd"));
    if (typeof defaultHour === "number") {
      const h = String(defaultHour).padStart(2, "0");
      const h2 = String(Math.min(defaultHour + 1, 23)).padStart(2, "0"); // tránh ra giờ 24:30
      setStart(`${h}:00`);
      setEnd(`${h2}:30`);
    }
  }, [date, defaultHour, open]);

  const submit = async () => {
    if (!user || !classId) return;
    const { error } = await supabase.from("schedule_events").insert({
      user_id: user.id,
      class_id: classId,
      event_date: d,
      start_time: start,
      end_time: end,
      notes,
    });
    if (addToFixed) {
      const dayOfWeek = new Date(d).getDay();
      await supabase.from("class_schedules").insert({
        user_id: user.id,
        class_id: classId,
        day_of_week: dayOfWeek,
        start_time: start,
        end_time: end,
      });
    }
    if (error) toast.error(error.message);
    else {
      toast.success(t.save);
      qc.invalidateQueries({ queryKey: ["events"] });
      qc.invalidateQueries({ queryKey: ["class-schedules"] });
      onOpenChange(false);
      setClassId(""); setNotes(""); setAddToFixed(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DLG, DLG_CLOSE, "max-w-lg sm:max-w-lg")} style={brandVars}>
        <DialogHeader className={DLG_HEAD} style={HERO_BG}>
          <DialogTitle className={cn(DISPLAY, "text-xl font-extrabold text-white sm:text-2xl")}>{t.addEvent}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-white/80">
            {vi ? "Thêm một buổi học mới vào lịch dạy." : "Add a new teaching session to your calendar."}
          </DialogDescription>
        </DialogHeader>
        <div className={DLG_BODY}>
          <div className={CARD}>
            <div className="space-y-1.5">
              <Label className={LABEL}>{t.class}</Label>
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger className={FIELD}><SelectValue placeholder={t.class} /></SelectTrigger>
                <SelectContent className="rounded-2xl">
                  {classes.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="col-span-2 space-y-1.5 sm:col-span-1"><Label className={LABEL}>{t.date}</Label><Input type="date" className={cn(FIELD, "px-2")} value={d} onChange={(e) => setD(e.target.value)} /></div>
              <div className="space-y-1.5"><Label className={LABEL}>{vi ? "Bắt đầu" : "Start"}</Label><Input type="time" className={cn(FIELD, "px-2")} value={start} onChange={(e) => setStart(e.target.value)} /></div>
              <div className="space-y-1.5"><Label className={LABEL}>{vi ? "Kết thúc" : "End"}</Label><Input type="time" className={cn(FIELD, "px-2")} value={end} onChange={(e) => setEnd(e.target.value)} /></div>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl bg-[#FFE7A3] px-4 py-3 text-[#4A3500]">
              <Checkbox id="fixed-schedule" checked={addToFixed} onCheckedChange={(v) => setAddToFixed(!!v)} className="rounded-md bg-white" />
              <Label htmlFor="fixed-schedule" className="cursor-pointer text-sm font-bold">{vi ? "Thêm vào lịch cố định hàng tuần" : "Also repeat every week"}</Label>
            </div>
            <div className="space-y-1.5"><Label className={LABEL}>{t.notes}</Label><Textarea className={AREA} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </div>
        </div>
        <DialogFooter className={cn(DLG_FOOT, "justify-end")}>
          <Button variant="ghost" className={GHOST} onClick={() => onOpenChange(false)}>{t.cancel}</Button>
          <Button className={PRIMARY} onClick={submit}>{t.save}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- DIALOG ĐIỂM DANH ---------------- */
function AttendanceDialog({ open, onOpenChange, event, students, enrollments, classes, onDelete }: any) {
  const { t, user, lang } = useApp();
  const vi = lang === "vi";
  const brandVars = useMemo(readBrandVars, [open]);
  const qc = useQueryClient();
  const att = useAttendance(event?.id);
  const [rows, setRows] = useState<Record<string, { present: boolean; note: string }>>({});
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [evDate, setEvDate] = useState("");

  const enrolled = useMemo(() => {
    if (!event) return [];
    const sids = enrollments.filter((e: any) => e.class_id === event.class_id).map((e: any) => e.student_id);
    return students.filter((s: any) => sids.includes(s.id));
  }, [event, enrollments, students]);

  useEffect(() => {
    const init: any = {};
    enrolled.forEach((s: any) => {
      const a = (att.data || []).find((x: any) => x.student_id === s.id);
      init[s.id] = { present: a ? a.present : true, note: a?.homework_note || "" };
    });
    setRows(init);
  }, [enrolled, att.data]);

  useEffect(() => {
    if (event) {
      setStart((event.start_time || "").slice(0, 5));
      setEnd((event.end_time || "").slice(0, 5));
      setEvDate(event.event_date || "");
    }
  }, [event]);

  const cls = event && classes.find((c: any) => c.id === event.class_id);
  const clsColor = String(resolveStudentColor(cls?.color, cls?.id ?? event?.class_id ?? ""));

  const save = async () => {
    if (!event || !user) return;
    let targetEventId = event.id;
    if (event.virtual || event.source === "google") {
      const { data: newEvent, error: insertError } = await supabase
        .from("schedule_events")
        .insert({
          user_id: user.id,
          class_id: event.class_id,
          event_date: evDate,
          start_time: start,
          end_time: end,
          notes: "Google Event Attendance"
        })
        .select()
        .single();
      if (insertError) {
        toast.error("Không thể tạo sự kiện điểm danh: " + insertError.message);
        return;
      }
      targetEventId = newEvent.id;
    } else {
      await supabase
        .from("schedule_events")
        .update({ start_time: start, end_time: end, event_date: evDate })
        .eq("id", targetEventId);
    }
    for (const s of enrolled) {
      const r = rows[s.id];
      const existing = (att.data || []).find((x: any) => x.student_id === s.id);

      if (existing) {
        await supabase.from("attendance").update({
          present: r.present,
          homework_note: r.note,
          attendance_start_time: start as any,
          attendance_end_time: end as any
        } as any).eq("id", existing.id);
      } else {
        await supabase.from("attendance").insert({
          user_id: user.id,
          event_id: targetEventId,
          student_id: s.id,
          present: r.present,
          homework_note: r.note,
          attendance_date: evDate,
          attendance_start_time: start as any,
          attendance_end_time: end as any
        } as any);
      }
    }
    qc.invalidateQueries({ queryKey: ["events"] });
    qc.invalidateQueries({ queryKey: ["student-attendance"] });
    toast.success("Đã lưu điểm danh thành công!");
    onOpenChange(false);
  };

  const presentCount = enrolled.filter((s: any) => rows[s.id]?.present ?? true).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DLG, DLG_CLOSE, "max-w-lg sm:max-w-lg")} style={brandVars}>
        <DialogHeader className={DLG_HEAD} style={HERO_BG}>
          <div className="flex items-center gap-3.5">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[20px] ring-2 ring-white/70" style={solid(clsColor)}>
              <CalendarCheck2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <DialogTitle className={cn(DISPLAY, "break-words text-xl font-extrabold leading-tight text-white")}>{cls?.name || event?.title}</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-white/80">{vi ? "Điểm danh buổi học" : "Session attendance"}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className={DLG_BODY}>
          <div className={cn(CARD, "grid grid-cols-2 gap-2 space-y-0 sm:grid-cols-3")}>
            <div className="col-span-2 space-y-1.5 sm:col-span-1"><Label className={LABEL}>{t.date}</Label><Input type="date" className={cn(FIELD, "px-2")} value={evDate} onChange={(e) => setEvDate(e.target.value)} /></div>
            <div className="space-y-1.5"><Label className={LABEL}>{vi ? "Bắt đầu" : "Start"}</Label><Input type="time" className={cn(FIELD, "px-2")} value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="space-y-1.5"><Label className={LABEL}>{vi ? "Kết thúc" : "End"}</Label><Input type="time" className={cn(FIELD, "px-2")} value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          </div>
          <div className={cn(CARD, "space-y-2.5")}>
            <div className="flex items-center justify-between gap-2">
              <h3 className={cn(DISPLAY, "text-base font-extrabold")}>{vi ? "Danh sách điểm danh" : "Students"}</h3>
              {enrolled.length > 0 && (
                <span className="rounded-full bg-[#CFF7E2] px-3 py-1 text-xs font-extrabold tabular-nums text-[#0B4A30]">
                  {presentCount}/{enrolled.length} {vi ? "có mặt" : "present"}
                </span>
              )}
            </div>
            {enrolled.length === 0 ? (
              <div className="rounded-2xl bg-[#F4F5FC] py-6 text-center text-sm text-slate-500">{t.nothingHere}</div>
            ) : enrolled.map((s: any) => {
              const sc = String(resolveStudentColor(s.color, s.id));
              return (
                <div key={s.id} className="space-y-2 rounded-2xl bg-[#F4F5FC] p-3">
                  <label className="flex cursor-pointer items-center gap-3 text-sm font-bold">
                    <Checkbox
                      className="rounded-md bg-white"
                      checked={rows[s.id]?.present ?? true}
                      onCheckedChange={(v) => setRows({ ...rows, [s.id]: { ...rows[s.id], present: !!v } })}
                    />
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-extrabold" style={solid(sc)}>
                      {(s.name || "?").charAt(0).toUpperCase()}
                    </span>
                    {s.name}
                  </label>
                  <Textarea
                    placeholder={t.homework}
                    className={cn(AREA, "bg-white")}
                    value={rows[s.id]?.note || ""}
                    onChange={(e) => setRows({ ...rows, [s.id]: { ...rows[s.id], note: e.target.value } })}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <DialogFooter className={cn(DLG_FOOT, "justify-between sm:justify-between")}>
          <Button variant="ghost" className="h-11 gap-2 rounded-xl px-3 text-sm font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => { onOpenChange(false); onDelete(event); }}>
            <Trash2 className="h-4 w-4" /> {t.delete}
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" className={GHOST} onClick={() => onOpenChange(false)}>{t.cancel}</Button>
            <Button className={PRIMARY} onClick={save}><Check className="h-4 w-4" /> {t.save}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Schedule() {
  const { t, user, lang } = useApp();
  const qc = useQueryClient();
  const [view, setView] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(new Date());
  const [eventDialog, setEventDialog] = useState<{ open: boolean; date?: Date; event?: any }>({ open: false });
  const [attDialog, setAttDialog] = useState<{ open: boolean; event?: any }>({ open: false });
  const [confirmDel, setConfirmDel] = useState<{ open: boolean; ev?: any }>({ open: false });
  const [googleEvents, setGoogleEvents] = useState<any[]>([]);
  const [googleCalendarBusy, setGoogleCalendarBusy] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [brandVars] = useState(readBrandVars);

  useEffect(() => { document.title = `${t.schedule} — ${t.appName}`; }, [t]);

  useEffect(() => {
    if (view === "week" && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [view]);

  const weekStart = startOfWeek(anchor, { weekStartsOn: 1 });
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  // Số ô của lịch tháng: tháng trải qua 6 tuần cần 42 ô, nếu không sẽ mất những ngày cuối tháng
  const daysInMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  const monthCells = Math.max(35, Math.ceil((((monthStart.getDay() + 6) % 7) + daysInMonth) / 7) * 7);
  const days = Array.from({ length: view === "week" ? 7 : monthCells }, (_, i) =>
    addDays(view === "week" ? weekStart : startOfWeek(monthStart, { weekStartsOn: 1 }), i)
  );

  const fromISO = format(days[0], "yyyy-MM-dd");
  const toISO = format(days[days.length - 1], "yyyy-MM-dd");
  const events = useEvents(fromISO, toISO);
  const classes = useClasses();
  const schedules = useClassSchedules();
  const enrollments = useEnrollments();
  const students = useStudents();

  // Load Google Calendar
  useEffect(() => {
    const token = getStoredGoogleCalendarToken();
    const selected = getStoredGoogleCalendarSelection();
    if (!token || !selected.length) {
      setGoogleEvents([]);
      return;
    }
    let active = true;
    (async () => {
      try {
        setGoogleCalendarBusy(true);
        const items = await listGoogleCalendarEvents(token, selected, fromISO, toISO);
        if (active) setGoogleEvents(items);
      } catch {
        if (active) setGoogleEvents([]);
      } finally {
        if (active) setGoogleCalendarBusy(false);
      }
    })();
    return () => { active = false; };
  }, [fromISO, toISO]);

  // LOGIC ĐỒNG BỘ LỊCH
  const allEvents = useMemo(() => {
    const realEvents = (events.data || []).map((e: any) => ({ ...e, virtual: false }));
    const virtualEvents: any[] = [];
    days.forEach((dayDate) => {
      const dateStr = format(dayDate, "yyyy-MM-dd");
      const dayOfWeek = dayDate.getDay();
      (schedules.data || []).forEach((sched: any) => {
        if (sched.day_of_week === dayOfWeek) {
          const targetClass = (classes.data || []).find((c: any) => c.id === sched.class_id);
          const classStartDate = targetClass?.start_date ? format(new Date(targetClass.start_date), "yyyy-MM-dd") : null;
          if (classStartDate && dateStr < classStartDate) return;
          const hasRealEvent = realEvents.some(
            (re) => re.class_id === sched.class_id && re.event_date === dateStr
          );
          if (!hasRealEvent) {
            virtualEvents.push({
              id: `virtual-${sched.id}-${dateStr}`,
              class_id: sched.class_id,
              event_date: dateStr,
              start_time: sched.start_time,
              end_time: sched.end_time,
              virtual: true,
              title: targetClass?.name || "Lớp học",
            });
          }
        }
      });
    });

    const savedGoogleEventIds = new Set(
      realEvents.filter((r) => r.source === "google").map((r) => r.google_event_id)
    );
    const filteredGoogleEvents = googleEvents
      .filter((e) => !savedGoogleEventIds.has(e.id))
      .map((e) => {
        const linkedClass = (classes.data || []).find((c: any) => c.google_calendar_id === e.calendarId);
        return linkedClass
          ? { ...e, title: linkedClass.name, class_id: linkedClass.id, source: "google", virtual: false }
          : { ...e, virtual: false };
      });
    return [...realEvents, ...virtualEvents, ...filteredGoogleEvents];
  }, [events.data, schedules.data, classes.data, days, googleEvents]);

  const classOf = (cid: string) => (classes.data || []).find((c: any) => c.id === cid);

  const hasFixedSlot = (ev: any) =>
    (schedules.data || []).some((s: any) => {
      const eventDay = new Date(`${ev.event_date}T00:00:00`).getDay();
      return s.class_id === ev.class_id && s.day_of_week === eventDay;
    });

  const requestDelete = (ev: any) => setConfirmDel({ open: true, ev });

  const deleteEvent = async (ev: any) => {
    if (ev.virtual) {
      const { error } = await supabase.from("schedule_events").insert({
        user_id: user!.id,
        class_id: ev.class_id,
        event_date: ev.event_date,
        start_time: ev.start_time,
        end_time: ev.end_time,
        notes: "__cancelled__",
      });
      if (error) toast.error(error.message);
      qc.invalidateQueries({ queryKey: ["events"] });
      return;
    }
    if (hasFixedSlot(ev)) {
      await supabase.from("schedule_events").update({ notes: "__cancelled__" }).eq("id", ev.id);
    } else {
      await supabase.from("schedule_events").delete().eq("id", ev.id);
    }
    qc.invalidateQueries({ queryKey: ["events"] });
  };

  const handlePrint = () => {
    const printArea = document.querySelector(".print-area");
    if (!printArea) {
      window.print();
      return;
    }

    // 1. Tạo iframe ẩn
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    // Bản in nằm trong khung riêng nên phải chép cả biến màu chủ đạo và tiêu đề sang
    const printVars = Object.entries(brandVars).map(([k, v]) => `${k}:${v}`).join(";");
    const printRange = view === "week"
      ? `Tuần: ${format(days[0], "dd/MM/yyyy")} - ${format(days[6], "dd/MM/yyyy")}`
      : `Tháng ${format(anchor, "MM/yyyy")}`;

    const doc = iframe.contentWindow?.document;
    if (doc) {
      // 2. Lấy toàn bộ các thẻ <style> và CSS Tailwind của ứng dụng
      const styles = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
        .map((style) => style.outerHTML)
        .join("\n");

      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Thời khóa biểu giảng dạy</title>
            ${styles}
            <style>
              body { 
                background: #fff !important; 
                color: #000 !important; 
                padding: 10px !important;
              }
              .print-hide { display: none !important; }
              .sticky { position: static !important; }
              .overflow-y-auto, .overflow-x-auto { overflow: visible !important; max-height: none !important; }
              .print-area, .print-area * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
              .print-area { zoom: 0.9; } /* để cả bảng giờ vừa một trang A4 ngang */
              @page { size: A4 landscape; margin: 5mm; }
            </style>
          </head>
          <body class="bg-white">
            <div class="print-area" style="${printVars}">
              <div class="text-center mb-2">
                <h2 class="text-base font-black uppercase tracking-wide text-slate-900">THỜI KHÓA BIỂU GIẢNG DẠY</h2>
                <p class="text-[11px] font-bold text-slate-600">${printRange}</p>
              </div>
              ${printArea.innerHTML}
            </div>
          </body>
        </html>
      `);
      doc.close();

      // 3. Đợi CSS load xong rồi mới bật AirPrint trên iOS
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();

        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1000);
      }, 400);
    } else {
      window.print();
    }
  };

  const visibleEvents = allEvents.filter((e: any) => e.notes !== "__cancelled__" && e.notes !== "__google_master__");
  const hours = Array.from({ length: HOUR_END - HOUR_START + 1 }, (_, i) => HOUR_START + i);
  const totalH = hours.length * HOUR_HEIGHT;
  const weekDays = days.slice(0, 7);
  const eventsForDay = (d: Date) =>
    visibleEvents
      .filter((e: any) => e.event_date === format(d, "yyyy-MM-dd"))
      .sort((a: any, b: any) => a.start_time.localeCompare(b.start_time));

  const vi = lang === "vi";
  const colorOfEvent = (ev: any, cls: any) => (ev.source === "google" ? GOOGLE_COLOR : String(resolveStudentColor(cls?.color, cls?.id ?? ev.class_id ?? "")));
  const openEvent = (ev: any) => {
    if (ev.source === "google") {
      const targetClass = (classes.data || []).find((c: any) => c.google_calendar_id === ev.calendarId);
      if (!targetClass) {
        toast.error("Lịch Google này chưa được liên kết với lớp học nào.");
        return;
      }
      setAttDialog({ open: true, event: { ...ev, class_id: targetClass.id, virtual: true } });
    } else {
      setAttDialog({ open: true, event: ev });
    }
  };

  // Chuyển tuần / tháng
  const shift = (dir: 1 | -1) => setAnchor(view === "week" ? addDays(anchor, 7 * dir) : addMonths(anchor, dir));
  const periodLabel = view === "week"
    ? `${format(days[0], "dd/MM")} – ${format(days[6], "dd/MM/yyyy")}`
    : vi ? `Tháng ${format(anchor, "M/yyyy")}` : format(anchor, "MMMM yyyy");

  // Số liệu của tuần / tháng đang xem (lịch tháng không tính các ngày thuộc tháng khác)
  const statEvents = view === "week"
    ? visibleEvents
    : visibleEvents.filter((e: any) => String(e.event_date).startsWith(format(anchor, "yyyy-MM")));
  const virtualCount = statEvents.filter((e: any) => e.virtual).length;
  const hoursTotal = statEvents.reduce((sum: number, e: any) => sum + Math.max(0, toMinutes(e.end_time) - toMinutes(e.start_time)), 0) / 60;
  const stats = [
    { label: view === "week" ? (vi ? "Ca trong tuần" : "Sessions this week") : (vi ? "Ca trong tháng" : "Sessions this month"), value: statEvents.length, icon: CalendarRange, card: "bg-white", tile: "bg-blue-50 text-blue-700" },
    { label: vi ? "Giờ dạy" : "Teaching hours", value: Math.round(hoursTotal * 10) / 10, icon: Timer, card: "bg-white", tile: "bg-amber-50 text-amber-700" },
    { label: vi ? "Đã tạo buổi" : "Created sessions", value: statEvents.length - virtualCount, icon: CalendarCheck2, card: "bg-[#CFF7E2] text-[#0B4A30]", tile: "bg-white text-emerald-700" },
    { label: vi ? "Theo lịch cố định" : "From weekly slots", value: virtualCount, icon: Repeat, card: "bg-white", tile: "bg-violet-50 text-violet-700" },
  ];
  const dateLabel = new Date().toLocaleDateString(vi ? "vi-VN" : "en-US", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className={cn("mx-auto w-full max-w-[1600px] space-y-[18px] pb-16 text-[#1C1B33]", FONT)} style={brandVars}>
      <style>{PAGE_CSS}</style>

      {/* CSS CHUYÊN DỤNG CHO IN BẢNG THỜI KHÓA BIỂU A4 LANDSCAPE */}
      <style>{`
  @media print {
    /* 1. Ép trang in A4 Landscape gọn gàng trong 1 trang */
    @page {
      size: A4 landscape;
      margin: 6mm;
    }

    /* 2. Ẩn toàn bộ UI ứng dụng không liên quan */
    body * {
      visibility: hidden;
    }

    /* 3. Chỉ hiển thị duy nhất vùng print-area */
    .print-area, .print-area * {
      visibility: visible !important;
    }

    .print-area {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none !important;
      border: none !important;
    }

    /* 4. Khôi phục layout Grid chuẩn cho A4 */
    .print-area .min-w-\\[900px\\] {
      min-width: 100% !important;
      width: 100% !important;
    }

    /* 5. Ép hiển thị các ô thẻ sự kiện sắc nét */
    [data-event] {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    /* 6. Tắt thanh cuộn để hiển thị đầy đủ các giờ */
    .overflow-y-auto, .overflow-x-auto, .print-scroll-container {
      overflow: visible !important;
      max-height: none !important;
      height: auto !important;
    }

    /* Ẩn bớt các nút thao tác / header web */
    .print-hide {
      display: none !important;
    }
  }
`}</style>

      {/* TIÊU ĐỀ */}
      <header className="print-hide flex flex-wrap items-end justify-between gap-4 px-1 pt-3.5">
        <div className="min-w-0">
          <div className="text-xs text-[#6C6B88]">
            {vi ? "Lịch giảng dạy" : "Teaching calendar"} <span aria-hidden className="text-slate-300">/</span> {dateLabel}
          </div>
          <h1 className={cn(DISPLAY, "text-[clamp(30px,4vw,52px)] font-extrabold leading-[1.15] tracking-[-0.025em]")}>{t.schedule}</h1>
          <p className="text-sm text-[#5D5C78]">
            {vi ? "Quản lý lịch dạy, ca học và điểm danh học sinh." : "Manage your weekly teaching sessions and attendance."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handlePrint} variant="ghost" className="h-11 gap-2 rounded-xl bg-white px-4 text-sm font-bold text-slate-700 hover:bg-white/70 hover:text-slate-900">
            <Printer className="h-4 w-4" /> {vi ? "In lịch dạy" : "Print"}
          </Button>
          <Button onClick={() => setEventDialog({ open: true, date: new Date() })} className={PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={2.5} /> {t.addEvent}
          </Button>
        </div>
      </header>

      {/* SỐ LIỆU */}
      <section className="print-hide grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, card, tile }) => (
          <div key={label} className={cn("flex min-w-0 items-center gap-3 rounded-[24px] p-4", card)}>
            <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-[18px]", tile)}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold leading-snug opacity-70">{label}</div>
              <div className={cn(DISPLAY, "text-3xl font-extrabold leading-tight tabular-nums")}>{value}</div>
            </div>
          </div>
        ))}
      </section>

      {googleCalendarBusy && (
        <div className="print-hide flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-bold text-slate-600">
          <Clock className="h-4 w-4 animate-spin" /> {vi ? "Đang đồng bộ từ Google Calendar..." : "Syncing Google Calendar..."}
        </div>
      )}

      {/* TIÊU ĐỀ BẢN IN (Chỉ hiển thị khi in) */}
      <div className="mb-2 hidden text-center print:block">
        <h2 className="text-base font-black uppercase tracking-wide text-slate-900">THỜI KHÓA BIỂU GIẢNG DẠY</h2>
        <p className="mt-0.5 text-[11px] font-bold text-slate-600">
          Tuần: {format(weekDays[0], "dd/MM/yyyy")} - {format(weekDays[6], "dd/MM/yyyy")}
        </p>
      </div>

      {/* KHUNG LỊCH */}
      <section className="rounded-[28px] bg-white p-3 sm:p-[22px] print:p-0">
        <div className="print-hide mb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[color:rgb(var(--d-tint))] text-[color:rgb(var(--d-ink))]">
                <CalendarRange className="h-5 w-5" />
              </div>
              <h2 className={cn(DISPLAY, "text-xl font-extrabold leading-tight tracking-tight tabular-nums")}>{periodLabel}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="icon" aria-label={vi ? "Trước" : "Previous"} className={NAV_BTN} onClick={() => shift(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" className="h-10 rounded-full bg-[#F4F5FC] px-4 text-sm font-bold text-slate-700 hover:bg-[color:rgb(var(--d-tint))]" onClick={() => setAnchor(new Date())}>
                {vi ? "Hôm nay" : "Today"}
              </Button>
              <Button variant="ghost" size="icon" aria-label={vi ? "Sau" : "Next"} className={NAV_BTN} onClick={() => shift(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <div className={SEG}>
                {(["week", "month"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => setView(v)}
                    className={cn(
                      "h-8 rounded-full px-4 text-sm font-bold transition-colors",
                      RING,
                      view === v ? `${INK_BG} text-white` : "text-slate-500 hover:bg-white hover:text-slate-900"
                    )}
                  >
                    {v === "week" ? t.weekView : t.monthView}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-700" /> {vi ? "Đã tạo buổi" : "Created"}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-dashed border-slate-500" /> {vi ? "Theo lịch cố định" : "Weekly slot"}</span>
          </div>
        </div>

        {view === "week" ? (
          <div className="print-area">
            <div className="overflow-x-auto print:overflow-visible">
              <div className="min-w-[900px] print:min-w-full">

                {/* Header Thứ / Ngày */}
                <div className="sticky top-0 z-20 grid bg-white pb-1 print:static" style={{ gridTemplateColumns: "60px repeat(7, minmax(0, 1fr))" }}>
                  <div className="self-end pb-2 pr-2 text-right text-xs font-bold text-slate-400">{vi ? "Giờ" : "Time"}</div>
                  {weekDays.map((d, i) => {
                    const isToday = isSameDay(d, new Date());
                    return (
                      <div key={i} className={cn("mx-0.5 rounded-2xl px-1 py-2 text-center print:py-0.5", isToday ? `${INK_BG} text-white` : "bg-[#F4F5FC]")}>
                        <div className="truncate text-[11px] font-bold opacity-70">{t.daysLong[d.getDay()]}</div>
                        <div className={cn(DISPLAY, "text-xl font-extrabold leading-tight tabular-nums print:text-sm")}>{format(d, "dd/MM")}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Thân bảng giờ và các lớp học */}
                <div ref={scrollContainerRef} className="print-scroll-container overflow-y-auto" style={{ maxHeight: SCHEDULE_MAX_HEIGHT }}>
                  <div className="relative grid" style={{ gridTemplateColumns: "60px repeat(7, minmax(0, 1fr))" }}>
                    <div style={{ height: totalH }}>
                      {hours.map((h) => (
                        <div key={h} style={{ height: HOUR_HEIGHT }} className="border-b border-[#EEF0F8] pr-2 pt-1 text-right text-xs font-semibold tabular-nums text-slate-400">
                          {String(h).padStart(2, "0")}:00
                        </div>
                      ))}
                    </div>
                    {weekDays.map((d, di) => {
                      const evs = eventsForDay(d);
                      const laid = layoutColumns(evs as any);
                      const isToday = isSameDay(d, new Date());
                      return (
                        <div
                          key={di}
                          className={cn("group relative cursor-pointer border-l border-[#EEF0F8]", isToday && "bg-[color:rgb(var(--d-tint))]")}
                          style={{ height: totalH }}
                          onClick={(e) => {
                            if ((e.target as HTMLElement).closest("[data-event]")) return;
                            const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                            const y = e.clientY - rect.top;
                            // Ô đầu tiên là HOUR_START nên phải cộng thêm để ra đúng giờ vừa bấm
                            const hour = Math.max(HOUR_START, Math.min(HOUR_END, HOUR_START + Math.floor(y / HOUR_HEIGHT)));
                            setEventDialog({ open: true, date: d, event: { _newHour: hour } });
                          }}
                        >
                          {hours.map((h) => (
                            <div key={h} className="border-b border-[#EEF0F8]" style={{ height: HOUR_HEIGHT }} />
                          ))}
                          {laid.map(({ ev, col, cols }: any) => {
                            const cls = classOf(ev.class_id);
                            const isGoogleEvent = ev.source === "google";
                            const color = colorOfEvent(ev, cls);
                            const startMin = toMinutes(ev.start_time) - HOUR_START * 60;
                            const endMin = toMinutes(ev.end_time) - HOUR_START * 60;
                            const top = (startMin / 60) * HOUR_HEIGHT;
                            const height = Math.max(22, ((endMin - startMin) / 60) * HOUR_HEIGHT - 2);
                            const widthPct = 100 / cols;
                            return (
                              <button
                                key={ev.id}
                                data-event
                                className={cn("absolute flex cursor-pointer flex-col overflow-hidden rounded-xl px-2 py-1 text-left text-xs transition hover:brightness-95", RING)}
                                style={{
                                  top,
                                  height,
                                  left: `calc(${col * widthPct}% + 2px)`,
                                  width: `calc(${widthPct}% - 4px)`,
                                  ...eventStyle(color, !!ev.virtual),
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEvent(ev);
                                }}
                              >
                                <div className="truncate text-[11.5px] font-extrabold tracking-tight">
                                  {isGoogleEvent ? ev.title : cls?.name || ev.title}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold tabular-nums opacity-90">
                                  <Clock className="print-hide h-2.5 w-2.5 shrink-0" />
                                  <span>{ev.start_time.slice(0, 5)} - {ev.end_time.slice(0, 5)}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="print-area overflow-x-auto">
            <div className="grid min-w-[700px] grid-cols-7 gap-1.5 print:min-w-full">
              {weekDays.map((d, i) => (
                <div key={i} className="py-1 text-center text-xs font-bold text-slate-400">
                  {t.daysLong[d.getDay()]}
                </div>
              ))}
              {days.map((d, i) => {
                const evs = eventsForDay(d);
                const isToday = isSameDay(d, new Date());
                const outside = d.getMonth() !== anchor.getMonth();
                return (
                  <div
                    key={i}
                    className={cn(
                      "min-h-[104px] min-w-0 cursor-pointer rounded-2xl p-1.5 transition-colors hover:bg-[color:rgb(var(--d-tint))] print:min-h-[80px]",
                      outside ? "bg-[#F4F5FC]/50" : "bg-[#F4F5FC]",
                      isToday && "ring-2 ring-inset ring-[color:rgb(var(--d-ink))]"
                    )}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("[data-event]")) return;
                      setEventDialog({ open: true, date: d });
                    }}
                  >
                    <div className={cn(DISPLAY, "mb-1 px-1 text-sm font-extrabold tabular-nums", isToday ? "text-[color:rgb(var(--d-ink))]" : outside ? "text-slate-400" : "text-slate-700")}>
                      {format(d, "d/M")}
                    </div>
                    <div className="space-y-1">
                      {evs.map((ev: any) => {
                        const cls = classOf(ev.class_id);
                        const isGoogleEvent = ev.source === "google";
                        const color = colorOfEvent(ev, cls);
                        return (
                          <div
                            key={ev.id}
                            data-event
                            className="truncate rounded-lg px-1.5 py-1 text-[10px] font-bold transition hover:brightness-95"
                            style={eventStyle(color, !!ev.virtual)}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEvent(ev);
                            }}
                          >
                            {ev.start_time.slice(0, 5)} {isGoogleEvent ? ev.title : cls?.name || ev.title}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* DIALOGS */}
      <EventDialog open={eventDialog.open} onOpenChange={(o: boolean) => setEventDialog({ open: o })} date={eventDialog.date} defaultHour={(eventDialog as any).event?._newHour} classes={classes.data || []} />
      <AttendanceDialog open={attDialog.open} onOpenChange={(o: boolean) => setAttDialog({ open: o })} event={attDialog.event} students={students.data || []} enrollments={enrollments.data || []} classes={classes.data || []} onDelete={requestDelete} />

      <AlertDialog open={confirmDel.open} onOpenChange={(o) => setConfirmDel({ open: o, ev: o ? confirmDel.ev : undefined })}>
        <AlertDialogContent className={cn("gap-0 overflow-hidden rounded-[28px] border-0 bg-white p-0 shadow-2xl sm:max-w-sm sm:rounded-[28px]", FONT)}>
          <AlertDialogHeader className="space-y-2 px-6 py-5 text-left">
            <AlertDialogTitle className="text-lg font-extrabold text-slate-900">{(t as any).confirmDeleteTitle || t.confirmDelete}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">{(t as any).confirmDeleteDesc || "Hành động này không thể hoàn tác."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 bg-[#F4F5FC] px-6 py-4">
            <AlertDialogCancel className="mt-0 h-11 rounded-xl border-0 bg-white px-5 text-sm font-bold shadow-none">{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="h-11 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white shadow-none hover:bg-rose-700"
              onClick={async () => {
                const ev = confirmDel.ev;
                setConfirmDel({ open: false });
                if (ev) await deleteEvent(ev);
              }}
            >
              {t.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}