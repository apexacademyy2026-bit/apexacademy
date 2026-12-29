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

// Hai cột: trái là phần thanh toán, phải là nội dung hoá đơn
export default function BillSheet(p: BillSheetProps) {
  const { theme } = p;
  const showQr = !p.paid && !!p.qrUrl;

  const rows = p.attendances.map((a, i) => {
    const ev = a.schedule_events;
    const ov = p.rowOv[a.id] || {};
    const tests = parseTests(a[LOG.testName], a[LOG.testScore])
      .map((t) => [t.name, t.score].filter(Boolean).join(": "))
      .filter(Boolean)
      .join("\n");
    return {
      id: a.id,
      stt: ov.stt ?? `Buổi ${i + 1}`,
      time: ov.time ?? timeRange(ev),
      weekday: ov.weekday ?? weekdayLabel(ev?.event_date),
      date: ov.date ?? dayMonth(ev?.event_date),
      fee: p.sessionFee(a),
      details: [
        ["Nội dung", logVal(a, LOG.content)],
        ["Bài tập về nhà", logVal(a, LOG.homework)],
        ["Kiểm tra", tests],
        ["Ghi chú", logVal(a, LOG.note)],
      ].filter(([, v]) => v),
    };
  });

  const meta = [
    ["Kỳ học", p.period],
    ["Số buổi", `${p.count} buổi`],
    ["Học phí mỗi buổi", p.perSession],
  ].filter(([, v]) => v);

  const bank = [
    ["Ngân hàng", p.profile?.bank_code],
    ["Chủ tài khoản", p.profile?.bank_account_name],
    ["Số tài khoản", p.profile?.bank_account_number],
  ].filter(([, v]) => v);

  return (
    <div className="bill-scroll overflow-x-auto pb-4">
      <div
        ref={p.billRef}
        className="printable-bill-card flex w-full min-w-[640px] items-stretch overflow-hidden rounded-lg border bg-white text-slate-900"
        style={{ borderColor: theme.line }}
      >
        {/* Cột thanh toán */}
        <aside className="flex w-[38%] shrink-0 flex-col gap-6 p-6 text-white" style={{ background: theme.dark }}>
          <div>
            <div className="text-xl font-extrabold leading-tight">{p.teacherName}</div>
            <div className="text-sm opacity-75">{p.teacherPhone}</div>
          </div>

          <div className="border-t border-white/25 pt-5">
            <div className="text-sm opacity-75">{p.paid ? "Số tiền đã đóng" : "Số tiền cần thanh toán"}</div>
            <div className="break-words font-extrabold leading-tight tabular-nums" style={{ fontSize: "calc(34px * var(--bs, 1))" }}>
              {formatVND(p.total)}
            </div>
            <div
              className={`mt-3 inline-block border-2 px-3 py-1 text-base font-bold ${
                p.paid ? "border-emerald-300 text-emerald-300" : "border-amber-300 text-amber-300"
              }`}
            >
              {p.paid ? "Đã thanh toán" : "Chưa thanh toán"}
            </div>
          </div>

          {showQr && (
            <div className="bill-slip space-y-4">
              <div className="rounded-lg bg-white p-2">
                <img src={p.qrUrl!} alt="VietQR" className="bill-qr mx-auto aspect-square w-full max-w-[280px] object-contain" />
              </div>
              <dl className="space-y-3">
                {bank.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs opacity-70">{label}</dt>
                    <dd className="break-all text-base font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {!p.paid && !p.qrUrl && (
            <div className="no-print text-sm opacity-75">Thêm tài khoản ngân hàng trong Cài đặt để hiện mã QR.</div>
          )}
        </aside>

        {/* Nội dung hoá đơn */}
        <main className="flex min-w-0 flex-1 flex-col p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="text-2xl font-extrabold leading-tight">Hóa đơn học phí</div>
            <div className="min-w-0 break-all text-right text-sm text-slate-500">
              <div>Mã {p.billNum}</div>
              <div>Ngày lập {p.issueDate}</div>
            </div>
          </div>

          <div className="mt-6 text-sm text-slate-500">Học sinh</div>
          <div className="text-2xl font-extrabold" style={{ color: theme.dark }}>{p.studentName}</div>

          <div className="mt-4 flex flex-wrap justify-between gap-4 border-y-2 border-slate-900 py-3">
            {meta.map(([label, value]) => (
              <div key={label}>
                <div className="text-xs text-slate-500">{label}</div>
                <div className="text-base font-bold tabular-nums">{value}</div>
              </div>
            ))}
          </div>

          {rows.length > 0 && (
            <div className="bill-table-wrap mt-3">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-500">
                    <th className="py-2 pr-5 text-sm font-semibold">Ngày</th>
                    <th className="py-2 pr-3 text-sm font-semibold">Buổi học</th>
                    <th className="py-2 text-right text-sm font-semibold">Học phí</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b align-top" style={{ borderColor: theme.line }}>
                      <td className="w-px whitespace-nowrap py-3 pr-5">
                        <div className="text-lg font-extrabold tabular-nums">{r.date}</div>
                        <div className="text-xs text-slate-500">{r.weekday}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-base font-bold">{r.stt}</div>
                        <div className="text-sm tabular-nums text-slate-500">{r.time}</div>
                        {r.details.map(([label, value]) => (
                          <div key={label} className="mt-2 whitespace-pre-line text-base leading-snug">
                            <span className="font-semibold" style={{ color: theme.head }}>{label}: </span>
                            {value}
                          </div>
                        ))}
                      </td>
                      <td className="whitespace-nowrap py-3 text-right text-base font-bold tabular-nums">{formatVND(r.fee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-baseline justify-between gap-4 border-b-2 border-slate-900 py-3">
            <span className="text-lg font-bold">Tổng cộng</span>
            <span className="text-2xl font-extrabold tabular-nums">{formatVND(p.total)}</span>
          </div>

          {p.footnote && <p className="mt-auto whitespace-pre-line pt-6 text-base italic text-slate-500">{p.footnote}</p>}
        </main>
      </div>
    </div>
  );
}