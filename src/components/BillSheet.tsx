import type { Ref } from "react";
import { formatVND } from "@/lib/format";
import { LOG, logVal, weekdayLabel, dayMonth, timeRange } from "@/lib/Learninglog";
import { parseTests } from "@/lib/Learningtests";

type Theme = { banner: string; head: string; dark: string; soft: string; line: string };

type BillSheetProps = {
  billRef: Ref<HTMLDivElement>;
  theme: Theme;
  attendances: any[];
  rowOv: Record<string, any>;
  sessionFee: (a: any) => number;
  count: number;
  total: number;
  paid: boolean;
  teacherName: string;
  teacherPhone: string;
  studentName: string;
  billNum: string;
  issueDate: string;
  period: string;
  perSession: string;
  footnote: string;
  qrUrl: string | null;
  profile: any;
};

// [số thứ theo Date.getDay(), nhãn], tuần bắt đầu từ thứ Hai
const WEEK: [number, string][] = [
  [1, "Thứ 2"], [2, "Thứ 3"], [3, "Thứ 4"], [4, "Thứ 5"], [5, "Thứ 6"], [6, "Thứ 7"], [0, "CN"],
];

// Lịch cố định suy ra từ các buổi trên hoá đơn: khung (thứ + giờ) lặp lại từ 2 lần trở lên,
// chưa có khung nào lặp lại thì lấy tất cả. Bỏ qua buổi thêm tay (00:00 đến 01:00).
function weeklySlots(attendances: any[]) {
  const map = new Map<string, { day: number; start: string; end: string; n: number }>();
  for (const a of attendances) {
    const ev = a.schedule_events;
    const start = String(ev?.start_time || "").slice(0, 5);
    const end = String(ev?.end_time || "").slice(0, 5);
    if (!ev?.event_date || !start || (start === "00:00" && end === "01:00")) continue;
    const [y, m, d] = String(ev.event_date).slice(0, 10).split("-").map(Number);
    const day = new Date(y, m - 1, d).getDay();
    const key = `${day}_${start}_${end}`;
    const slot = map.get(key) ?? { day, start, end, n: 0 };
    slot.n += 1;
    map.set(key, slot);
  }
  const all = Array.from(map.values()).sort((a, b) => a.start.localeCompare(b.start));
  const repeated = all.filter((s) => s.n >= 2);
  return repeated.length ? repeated : all;
}

// Gom các khung cố định cùng giờ, ví dụ "Thứ 3, Thứ 6" học "18:00 - 19:30"
function scheduleLines(attendances: any[]) {
  const byTime = new Map<string, number[]>();
  for (const s of weeklySlots(attendances)) {
    const time = [s.start, s.end].filter(Boolean).join(" - ");
    byTime.set(time, [...(byTime.get(time) ?? []), s.day]);
  }
  return Array.from(byTime, ([time, days]) => ({
    time,
    days: WEEK.filter(([d]) => days.includes(d)).map(([, label]) => label).join(", "),
  }));
}

// Ngày để tô trên lịch, ưu tiên ngày đã sửa tay (dạng dd/mm) trên hoá đơn
function isoDate(eventDate: unknown, override?: string) {
  const iso = String(eventDate || "").slice(0, 10);
  const m = String(override ?? "").match(/^\s*(\d{1,2})\/(\d{1,2})/);
  return m && iso ? `${iso.slice(0, 4)}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : iso;
}

function buildRows(p: BillSheetProps) {
  return p.attendances.map((a, i) => {
    const ev = a.schedule_events;
    const ov = p.rowOv[a.id] || {};
    const tests = parseTests(a[LOG.testName], a[LOG.testScore]);
    return {
      id: a.id,
      iso: isoDate(ev?.event_date, ov.date),
      date: ov.date ?? dayMonth(ev?.event_date),
      stt: ov.stt ?? `Buổi ${i + 1}`,
      weekday: ov.weekday ?? weekdayLabel(ev?.event_date),
      time: ov.time ?? timeRange(ev),
      fee: p.sessionFee(a),
      content: logVal(a, LOG.content),
      homework: logVal(a, LOG.homework),
      note: logVal(a, LOG.note),
      scores: tests.filter((t) => t.score),
      unscored: tests.filter((t) => !t.score && t.name).map((t) => t.name).join(", "),
    };
  });
}
type Row = ReturnType<typeof buildRows>[number];

// Lịch từng tháng có buổi học, tuần bắt đầu từ thứ Hai
function studyMonths(rows: Row[]) {
  const map = new Map<string, Set<number>>();
  for (const r of rows) {
    const key = r.iso.slice(0, 7);
    const day = Number(r.iso.slice(8, 10));
    if (!day) continue;
    map.set(key, (map.get(key) ?? new Set<number>()).add(day));
  }
  const keys = Array.from(map.keys()).sort();
  return keys.map((key) => {
      const [y, m] = key.split("-").map(Number);
      const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
      const length = new Date(y, m, 0).getDate();
      const cells = [...Array<number>(lead).fill(0), ...Array.from({ length }, (_, i) => i + 1)];
    const title = keys.length === 1 ? "Các ngày đã học" : `Tháng ${m}/${y}`;
    return { key, title, cells, studied: map.get(key)! };
  });
}

function Calendar({ month, theme }: { month: ReturnType<typeof studyMonths>[number]; theme: Theme }) {
  return (
    <div className="w-[224px] break-inside-avoid">
      <div className="mb-2 text-sm font-bold">{month.title}</div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-xs tabular-nums">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
          <div key={d} className="pb-1 text-slate-500">{d}</div>
        ))}
        {month.cells.map((day, i) => (
          <div key={i} className="flex h-7 items-center justify-center">
            {day > 0 && (
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={
                  month.studied.has(day)
                    ? { background: theme.head, color: "#ffffff", fontWeight: 700 }
                    : { color: "#64748b" }
                }
              >
                {day}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Nhật ký học tập: ngày | nội dung | điểm
function StudyLog({ rows, theme }: { rows: Row[]; theme: Theme }) {
  const line = { borderColor: theme.line };
  const mixedFee = new Set(rows.map((r) => r.fee)).size > 1;
  const hasScore = rows.some((r) => r.scores.length > 0);
  const hasSide = hasScore || mixedFee;
  const hasNotes = rows.some((r) => r.content || r.homework || r.note || r.unscored);

  // Chưa ghi nhật ký: chỉ cần ngày, giờ (và phí nếu khác nhau), xếp hai cột cho gọn
  if (!hasNotes && !hasScore) {
    return (
      <div className="bill-table-wrap grid grid-cols-2 gap-x-6">
        {rows.map((r) => (
          <div key={r.id} className="flex break-inside-avoid items-center gap-3 border-b py-2" style={line}>
            <div className="w-14 shrink-0">
              <div className="break-words text-base font-extrabold tabular-nums" style={{ color: theme.dark }}>{r.date}</div>
              <div className="text-xs text-slate-500">{r.weekday}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">{r.stt}</div>
              <div className="text-sm tabular-nums text-slate-500">{r.time}</div>
            </div>
            {mixedFee && <div className="text-sm font-bold tabular-nums">{formatVND(r.fee)}</div>}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bill-table-wrap">
      <div className="flex gap-4 rounded-lg px-3 py-2 text-sm font-bold" style={{ background: theme.soft, color: theme.dark }}>
        <div className="w-14 shrink-0">Ngày</div>
        <div className="flex-1">Nội dung buổi học</div>
        {hasSide && <div className="w-20 shrink-0 text-center">{!hasScore ? "Học phí" : mixedFee ? "Điểm, phí" : "Điểm"}</div>}
      </div>
      {rows.map((r) => (
        <div key={r.id} className="flex break-inside-avoid items-start gap-4 border-b px-3 py-3" style={line}>
          <div className="w-14 shrink-0">
            <div className="break-words text-base font-extrabold tabular-nums" style={{ color: theme.dark }}>{r.date}</div>
            <div className="text-xs text-slate-500">{r.weekday}</div>
          </div>
          <div className="min-w-0 flex-1 break-words">
            <div className="whitespace-pre-line text-base font-bold leading-snug">{r.content || r.stt}</div>
            <div className="text-sm tabular-nums text-slate-500">
              {[r.content ? r.stt : "", r.time].filter(Boolean).join(", ")}
            </div>
            {(
              [
                ["Bài tập", r.homework],
                ["Kiểm tra", r.unscored],
                ["Ghi chú", r.note],
              ] as const
            ).map(
              ([label, value]) =>
                value && (
                  <div key={label} className="mt-1 whitespace-pre-line text-sm leading-snug text-slate-600">
                    <span className="font-bold text-slate-800">{label}: </span>
                    {value}
                  </div>
                ),
            )}
          </div>
          {hasSide && (
            <div className="w-20 shrink-0 break-words text-center">
              {r.scores.map((t, i) => (
                <div key={i} className="mb-1">
                  <div className="text-2xl font-extrabold leading-tight tabular-nums text-rose-600">{t.score}</div>
                  <div className="text-xs leading-tight text-slate-500">{t.name}</div>
                </div>
              ))}
              {mixedFee && <div className="text-sm font-bold tabular-nums">{formatVND(r.fee)}</div>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function BillSheet(p: BillSheetProps) {
  const { theme } = p;
  const showQr = !p.paid && !!p.qrUrl;
  const rows = buildRows(p);
  const months = studyMonths(rows);
  const schedule = scheduleLines(p.attendances);
  const line = { borderColor: theme.line };

  const bank = [
    ["Ngân hàng", p.profile?.bank_code],
    ["Chủ tài khoản", p.profile?.bank_account_name],
    ["Số tài khoản", p.profile?.bank_account_number],
  ].filter(([, v]) => v);

  return (
    <div className="bill-scroll overflow-x-auto pb-4">
      <div
        ref={p.billRef}
        className="printable-bill-card flex w-full min-w-[780px] overflow-hidden rounded-3xl border bg-white text-slate-900"
        style={{ ...line, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
      >
        {/* Cột trái: mọi thứ về tiền */}
        <aside className="bill-slip flex w-[288px] shrink-0 flex-col p-6 text-white" style={{ background: theme.dark }}>
          <div className="break-words text-lg font-bold leading-snug">{p.teacherName}</div>
          <div className="text-sm tabular-nums opacity-75">{p.teacherPhone}</div>

          <div className="mt-8 text-sm opacity-75">Tổng học phí</div>
          <div
            className="whitespace-nowrap font-extrabold leading-tight tabular-nums"
            // số tiền dài thì thu nhỏ để không tràn cột
            style={{ fontSize: `calc(${formatVND(p.total).length > 12 ? 30 : 40}px * var(--bs, 1))` }}
          >
            {formatVND(p.total)}
          </div>
          <span
            className={`mt-2 self-start rounded-full px-3 py-1 text-sm font-bold ${
              p.paid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {p.paid ? "Đã thanh toán" : "Chưa thanh toán"}
          </span>

          <dl className="mt-5 border-t" style={{ borderColor: "rgba(255,255,255,0.22)" }}>
            <div className="flex items-baseline justify-between gap-3 pt-3">
              <dt className="text-sm opacity-75">Số buổi</dt>
              <dd className="text-base font-bold tabular-nums">{p.count} buổi</dd>
            </div>
            {p.perSession && (
              <div className="flex items-baseline justify-between gap-3 pt-2">
                <dt className="text-sm opacity-75">Mỗi buổi</dt>
                <dd className="text-base font-bold tabular-nums">{p.perSession}</dd>
              </div>
            )}
          </dl>

          {showQr && (
            <div className="break-inside-avoid">
              <div className="mt-6 rounded-2xl bg-white p-2">
                <img src={p.qrUrl!} alt="VietQR" className="bill-qr mx-auto h-56 w-56 object-contain" />
              </div>
              <div className="mt-2 text-center text-sm opacity-75">Quét mã để chuyển khoản</div>
              <dl className="mt-5">
                {bank.map(([label, value]) => (
                  <div key={label} className="mb-3">
                    <dt className="text-xs opacity-75">{label}</dt>
                    <dd className="break-words text-base font-bold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {!p.paid && !p.qrUrl && (
            <p className="no-print mt-4 text-sm opacity-75">Thêm tài khoản ngân hàng trong Cài đặt để hiện mã QR.</p>
          )}

          {p.footnote && <p className="mt-auto whitespace-pre-line pt-6 text-sm leading-relaxed opacity-90">{p.footnote}</p>}
        </aside>

        {/* Cột phải: mọi thứ về việc học */}
        <div className="min-w-0 flex-1 p-7">
          <div className="flex items-start justify-between gap-4 border-b pb-4" style={line}>
            <div className="text-xl font-extrabold">Hóa đơn học phí</div>
            <div className="min-w-0 break-all text-right text-xs leading-relaxed text-slate-500">
              <div>Mã {p.billNum}</div>
              <div>Ngày lập {p.issueDate}</div>
            </div>
          </div>

          <div className="mt-5 break-words text-3xl font-extrabold leading-tight" style={{ color: theme.dark }}>
            {p.studentName}
          </div>
          {p.period && <div className="mt-1 text-base text-slate-500">{p.period}</div>}

          <div className="mt-5 flex items-start gap-6">
            <div className="shrink-0 space-y-4">
              {months.map((m) => (
                <Calendar key={m.key} month={m} theme={theme} />
              ))}
            </div>
            {schedule.length > 0 && (
              <dl className="min-w-0 flex-1 border-l pl-5" style={line}>
                <dt className="mb-1 text-sm text-slate-500">Lịch cố định hằng tuần</dt>
                {schedule.map((s) => (
                  <dd key={s.time} className="mb-3 text-base font-bold leading-snug">
                    {s.days}
                    <div className="text-sm font-normal tabular-nums text-slate-600">{s.time}</div>
                  </dd>
                ))}
              </dl>
            )}
          </div>

          {rows.length > 0 && (
            <div className="mt-6">
              <StudyLog rows={rows} theme={theme} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}