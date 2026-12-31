import { useLayoutEffect, useRef, useState, type Ref } from "react";
import { formatVND } from "@/lib/format";
import { LOG, logVal, weekdayLabel, dayMonth, timeRange } from "@/lib/Learninglog";
import { parseTests } from "@/lib/Learningtests";

// ================= ĐỔI MÀU HOÁ ĐƠN Ở ĐÂY =================
// Để "" thì dùng màu theo theme của app. Muốn màu riêng thì ghi mã màu 6 ký tự, ví dụ "#0f766e"
const BILL_COLOR: string = "";
// true: cột trái nền nhạt, chữ màu. false: cột trái tô đầy màu, chữ trắng
const LIGHT_RAIL: boolean = true;
// ===========================================================

type Theme = { banner: string; head: string; dark: string; soft: string; line: string };

// Một lớp học sinh đã đăng kí và các ca học hằng tuần của lớp đó
type ClassSchedule = { name: string; slots: { day: number; start: string; end: string }[] };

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
  classSchedule: ClassSchedule[];
  dayNames: readonly string[]; // t.days, cùng cách đánh số với day_of_week ở trang Lớp học
};

// Cỡ chữ và bề rộng ghi thẳng bằng px để ảnh in ra giống hệt lúc xem:
// các quy tắc phóng chữ khi xuất ảnh (.text-*, --bs) không còn tác động được.
const CARD_WIDTH = 820;
// 0.75 là cỡ đang thấy trên màn hình; muốn chữ to hơn (cả xem lẫn in) thì tăng số này
const TEXT_SCALE = 0.75;
const font = (px: number, lineHeight = 1.45) => ({ fontSize: px * TEXT_SCALE, lineHeight });
// - Khoá bề rộng: xem, lưu ảnh và in đều cùng một khổ (!important để thắng CSS in của trang hoá đơn)
// - Khi in: bỏ thu nhỏ của khung xem; --print-zoom do nút In tính để vừa trang giấy
const CARD = ".printable-bill-card.printable-bill-card.printable-bill-card";
const CARD_CSS = `
${CARD}{width:${CARD_WIDTH}px!important;min-width:${CARD_WIDTH}px!important;max-width:${CARD_WIDTH}px!important}
@media print{.bill-fit{zoom:1!important;margin:0!important}${CARD}{zoom:var(--print-zoom,1);right:0!important;margin:0 auto!important}}
@media print and (max-width:${CARD_WIDTH - 1}px){${CARD}{zoom:var(--print-zoom,0.88)}}
`;

// Khung xem hẹp hơn tờ hoá đơn thì thu nhỏ cả tờ cho vừa (không ảnh hưởng ảnh lưu và bản in)
function useFitZoom() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const fit = () => {
      const next = Math.floor(Math.min(1, frame.clientWidth / CARD_WIDTH) * 1000) / 1000;
      if (next > 0) setZoom(next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  return { frameRef, zoom };
}

// Dựng cả bộ màu từ một mã màu
function withColor(theme: Theme, hex: string): Theme {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return theme;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const alpha = (a: number) => `rgba(${r},${g},${b},${a})`;
  return { banner: hex, head: hex, dark: hex, soft: alpha(0.07), line: alpha(0.18) };
}

// Lịch của từng lớp: gom các ca cùng giờ, ví dụ "T3, T6" học "18:00 - 19:30". Lớp chưa xếp ca thì bỏ qua.
function scheduleGroups(classes: ClassSchedule[], dayNames: readonly string[]) {
  // Sắp từ thứ Hai, dù mảng tên thứ bắt đầu bằng Chủ nhật hay thứ Hai
  const sundayFirst = /^(cn|chủ|sun)/i.test(String(dayNames[0] ?? "").normalize("NFC"));
  const order = (day: number) => (sundayFirst ? (day + 6) % 7 : day);
  return classes
    .map((c) => {
      const byTime = new Map<string, number[]>();
      const slots = [...c.slots].sort((a, b) => order(a.day) - order(b.day) || a.start.localeCompare(b.start));
      for (const s of slots) {
        const time = [s.start, s.end].filter(Boolean).join(" - ");
        const days = byTime.get(time) ?? [];
        if (!days.includes(s.day)) byTime.set(time, [...days, s.day]);
      }
      const lines = Array.from(byTime, ([time, days]) => ({ time, days: days.map((d) => dayNames[d]).join(", ") }));
      return { name: c.name, lines };
    })
    .filter((c) => c.lines.length > 0);
}

// Ngày để tô trên lịch, ưu tiên ngày đã sửa tay (dạng dd/mm) trên hoá đơn
function isoDate(eventDate: unknown, override?: string) {
  const iso = String(eventDate || "").slice(0, 10);
  const m = String(override ?? "").match(/^\s*(\d{1,2})\/(\d{1,2})/);
  return m && iso ? `${iso.slice(0, 4)}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : iso;
}

// Từ chỉ hình thức buổi học: dù gõ ở ô Nội dung vẫn xếp sang cột Ghi chú
const NOTE_WORDS = /^\s*(online|offline|học bù|dạy bù)\s*$/i;

function buildRows(p: BillSheetProps) {
  return p.attendances.map((a, i) => {
    const ev = a.schedule_events;
    const ov = p.rowOv[a.id] || {};
    const tests = parseTests(a[LOG.testName], a[LOG.testScore]);
    const content = String(logVal(a, LOG.content) || "");
    const isTag = NOTE_WORDS.test(content.normalize("NFC"));
    return {
      id: a.id,
      iso: isoDate(ev?.event_date, ov.date),
      date: ov.date ?? dayMonth(ev?.event_date),
      stt: ov.stt ?? `Buổi ${i + 1}`,
      weekday: ov.weekday ?? weekdayLabel(ev?.event_date),
      time: ov.time ?? timeRange(ev),
      fee: p.sessionFee(a),
      content: isTag ? "" : content,
      homework: logVal(a, LOG.homework),
      note: [isTag ? content : "", logVal(a, LOG.note)].filter(Boolean).join("\n"),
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
      <div className="mb-2 font-bold" style={font(14)}>{month.title}</div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center tabular-nums">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
          <div key={d} className="pb-1 text-slate-500" style={font(12)}>{d}</div>
        ))}
        {month.cells.map((day, i) => (
          <div key={i} className="flex h-7 items-center justify-center">
            {day > 0 && (
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={{
                  ...font(12, 1),
                  ...(month.studied.has(day)
                    ? { background: theme.head, color: "#ffffff", fontWeight: 700 }
                    : { color: "#64748b" }),
                }}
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

// Nhật ký học tập: ngày | buổi | nội dung | ghi chú (khi có) | điểm (khi có)
function StudyLog({ rows, theme }: { rows: Row[]; theme: Theme }) {
  const line = { borderColor: theme.line };
  const mixedFee = new Set(rows.map((r) => r.fee)).size > 1;
  const hasScore = rows.some((r) => r.scores.length > 0);
  const hasSide = hasScore || mixedFee;
  const hasNote = rows.some((r) => r.note);
  // nội dung rộng hơn ghi chú theo tỉ lệ 3 : 2
  const contentCol = { flex: "3 1 0%" };
  const noteCol = { flex: "2 1 0%" };

  return (
    <div className="bill-table-wrap">
      <div className="flex gap-3 rounded-lg px-3 py-2 font-bold" style={{ ...font(14), background: theme.soft, color: theme.dark }}>
        <div className="w-[52px] shrink-0">Ngày</div>
        <div className="w-[88px] shrink-0">Buổi</div>
        <div className="min-w-0" style={contentCol}>Nội dung buổi học</div>
        {hasNote && <div className="min-w-0" style={noteCol}>Ghi chú</div>}
        {hasSide && <div className="w-16 shrink-0 text-center">{!hasScore ? "Học phí" : mixedFee ? "Điểm, phí" : "Điểm"}</div>}
      </div>
      {rows.map((r) => (
        <div key={r.id} className="flex break-inside-avoid items-start gap-3 border-b px-3 py-3" style={line}>
          <div className="w-[52px] shrink-0">
            <div className="break-words font-extrabold tabular-nums" style={{ ...font(16), color: theme.dark }}>{r.date}</div>
            <div className="text-slate-500" style={font(12)}>{r.weekday}</div>
          </div>
          <div className="w-[88px] shrink-0 break-words">
            <div className="font-bold" style={font(16)}>{r.stt}</div>
            <div className="tabular-nums text-slate-500" style={font(12)}>{r.time}</div>
          </div>
          <div className="min-w-0 break-words" style={contentCol}>
            {r.content && <div className="whitespace-pre-line font-bold" style={font(16, 1.375)}>{r.content}</div>}
            {(
              [
                ["Bài tập", r.homework],
                ["Kiểm tra", r.unscored],
              ] as const
            ).map(
              ([label, value]) =>
                value && (
                  <div key={label} className="mt-1 whitespace-pre-line text-slate-600" style={font(14, 1.375)}>
                    <span className="font-bold text-slate-800">{label}: </span>
                    {value}
                  </div>
                ),
            )}
          </div>
          {hasNote && (
            <div className="min-w-0 whitespace-pre-line break-words text-slate-600" style={{ ...noteCol, ...font(14, 1.375) }}>
              {r.note}
            </div>
          )}
          {hasSide && (
            <div className="w-16 shrink-0 break-words text-center">
              {r.scores.map((t, i) => (
                <div key={i} className="mb-1">
                  <div className="font-extrabold tabular-nums text-rose-600" style={font(24, 1.25)}>{t.score}</div>
                  <div className="text-slate-500" style={font(12, 1.25)}>{t.name}</div>
                </div>
              ))}
              {mixedFee && <div className="font-bold tabular-nums" style={font(14)}>{formatVND(r.fee)}</div>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function BillSheet(p: BillSheetProps) {
  const theme = withColor(p.theme, BILL_COLOR);
  const rail = LIGHT_RAIL
    ? { background: theme.soft, color: theme.dark, borderRight: `1px solid ${theme.line}` }
    : { background: theme.dark, color: "#ffffff" };
  const showQr = !p.paid && !!p.qrUrl;
  const rows = buildRows(p);
  const months = studyMonths(rows);
  const schedule = scheduleGroups(p.classSchedule, p.dayNames);
  const { frameRef, zoom } = useFitZoom();
  const line = { borderColor: theme.line };
  const total = formatVND(p.total);

  const bank = [
    ["Ngân hàng", p.profile?.bank_code],
    ["Chủ tài khoản", p.profile?.bank_account_name],
    ["Số tài khoản", p.profile?.bank_account_number],
  ].filter(([, v]) => v);

  return (
    <div ref={frameRef} className="bill-scroll overflow-x-auto pb-4">
      <div className="bill-fit mx-auto" style={{ width: CARD_WIDTH, zoom }}>
      <div
        ref={p.billRef}
        className="printable-bill-card flex overflow-hidden rounded-3xl border bg-white text-slate-900"
        style={{ ...line, ...font(16, 1.5), WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
      >
        <style>{CARD_CSS}</style>
        {/* Cột trái: mọi thứ về tiền */}
        <aside className="bill-slip flex w-[288px] shrink-0 flex-col p-6" style={rail}>
          <div className="break-words font-bold" style={font(18, 1.375)}>{p.teacherName}</div>
          <div className="tabular-nums opacity-75" style={font(14)}>{p.teacherPhone}</div>

          <div className="mt-8 opacity-75" style={font(14)}>Tổng học phí</div>
          {/* số tiền dài thì thu nhỏ để không tràn cột */}
          <div className="whitespace-nowrap font-extrabold tabular-nums" style={font(total.length > 12 ? 30 : 40, 1.25)}>
            {total}
          </div>
          <span
            className={`mt-2 self-start rounded-full px-3 py-1 font-bold ${
              p.paid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
            style={font(14)}
          >
            {p.paid ? "Đã thanh toán" : "Chưa thanh toán"}
          </span>

          <dl className="mt-5 border-t" style={{ borderColor: LIGHT_RAIL ? theme.line : "rgba(255,255,255,0.22)" }}>
            <div className="flex items-baseline justify-between gap-3 pt-3">
              <dt className="opacity-75" style={font(14)}>Số buổi</dt>
              <dd className="font-bold tabular-nums" style={font(16)}>{p.count} buổi</dd>
            </div>
            {p.perSession && (
              <div className="flex items-baseline justify-between gap-3 pt-2">
                <dt className="opacity-75" style={font(14)}>Mỗi buổi</dt>
                <dd className="font-bold tabular-nums" style={font(16)}>{p.perSession}</dd>
              </div>
            )}
          </dl>

          {showQr && (
            <div className="break-inside-avoid">
              <div className="mt-6 rounded-2xl border bg-white p-2" style={line}>
                <img src={p.qrUrl!} alt="VietQR" className="mx-auto h-48 w-48 object-contain" />
              </div>
              <div className="mt-2 text-center opacity-75" style={font(14)}>Quét mã để chuyển khoản</div>
              <dl className="mt-5">
                {bank.map(([label, value]) => (
                  <div key={label} className="mb-3">
                    <dt className="opacity-75" style={font(12)}>{label}</dt>
                    <dd className="break-words font-bold tabular-nums" style={font(16)}>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {!p.paid && !p.qrUrl && (
            <p className="no-print mt-4 opacity-75" style={font(14)}>Thêm tài khoản ngân hàng trong Cài đặt để hiện mã QR.</p>
          )}

          {p.footnote && <p className="mt-auto whitespace-pre-line pt-6 opacity-90" style={font(14, 1.625)}>{p.footnote}</p>}
        </aside>

        {/* Cột phải: mọi thứ về việc học */}
        <div className="min-w-0 flex-1 p-7">
          <div className="flex items-start justify-between gap-4 border-b pb-4" style={line}>
            <div className="font-extrabold" style={font(20, 1.4)}>Hóa đơn học phí</div>
            <div className="min-w-0 break-all text-right text-slate-500" style={font(12, 1.625)}>
              <div>Mã {p.billNum}</div>
              <div>Ngày lập {p.issueDate}</div>
            </div>
          </div>

          <div className="mt-5 break-words font-extrabold" style={{ ...font(40, 1.25), color: theme.dark }}>
            {p.studentName}
          </div>
          {p.period && <div className="mt-1 text-slate-500" style={font(16)}>{p.period}</div>}

          <div className="mt-5 flex items-start gap-6">
            <div className="shrink-0 space-y-4">
              {months.map((m) => (
                <Calendar key={m.key} month={m} theme={theme} />
              ))}
            </div>
            {schedule.length > 0 && (
              <div className="min-w-0 flex-1 border-l pl-5" style={line}>
                <div className="mb-2 text-slate-500" style={font(14)}>Lịch cố định hằng tuần</div>
                {schedule.map((c, i) => (
                  <div key={i} className="mb-3 break-inside-avoid">
                    <div className="break-words font-bold" style={{ ...font(14, 1.375), color: theme.dark }}>{c.name}</div>
                    {c.lines.map((l) => (
                      <div key={l.time} className="mt-0.5">
                        <div className="font-bold" style={font(16, 1.375)}>{l.days}</div>
                        <div className="tabular-nums text-slate-600" style={font(14)}>{l.time}</div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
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
    </div>
  );
}