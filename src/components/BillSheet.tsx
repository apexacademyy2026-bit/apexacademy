import type { Ref } from "react";
import { formatVND } from "@/lib/format";
import { LOG, logVal, weekdayLabel, dayMonth, timeRange } from "@/lib/Learninglog";
import { parseTests } from "@/lib/Learningtests";

type Props = {
  billRef: Ref<HTMLDivElement>;
  theme: { banner: string; head: string; dark: string; soft: string; line: string };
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

// Tờ hóa đơn: số tiền ở trên cùng, buổi chưa ghi nhật ký thì xếp 2 cột cho gọn
export default function BillSheet(p: Props) {
  const { theme } = p;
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
  const compact = rows.every((r) => r.details.length === 0);
  const info = [
    ["Kỳ học", p.period],
    ["Số buổi", `${p.count} buổi`],
    ["Học phí mỗi buổi", p.perSession],
  ].filter(([, v]) => v);

  return (
    <div className="bill-scroll overflow-x-auto pb-4">
      <div ref={p.billRef} className="printable-bill-card w-full min-w-[640px] overflow-hidden rounded-[28px] bg-white text-slate-900">
        <div className="flex items-stretch justify-between gap-6 p-8 text-white" style={{ background: theme.banner }}>
          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div className="text-lg font-semibold">Hóa đơn học phí</div>
            <div>
              <div className="text-2xl font-extrabold leading-tight">{p.teacherName}</div>
              <div className="text-base">{p.teacherPhone}</div>
            </div>
          </div>
          <div className="shrink-0 rounded-3xl bg-white px-6 py-5 text-right" style={{ color: theme.dark }}>
            <div className="text-base">Tổng học phí</div>
            <div className="font-extrabold leading-tight tabular-nums" style={{ fontSize: "calc(40px * var(--bs, 1))" }}>
              {formatVND(p.total)}
            </div>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-base font-bold ${p.paid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
              {p.paid ? "Đã thanh toán" : "Chưa thanh toán"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 px-8 pt-6">
          <div>
            <div className="text-base text-slate-500">Học sinh</div>
            <div className="text-2xl font-extrabold">{p.studentName}</div>
          </div>
          <div className="text-right text-sm text-slate-500">
            <div>Mã {p.billNum}</div>
            <div>Ngày lập {p.issueDate}</div>
          </div>
        </div>

        <div className="mx-8 mt-4 flex flex-wrap justify-between gap-4 rounded-3xl px-6 py-4" style={{ background: theme.soft }}>
          {info.map(([label, value]) => (
            <div key={label}>
              <div className="text-sm text-slate-500">{label}</div>
              <div className="text-lg font-bold tabular-nums">{value}</div>
            </div>
          ))}
        </div>

        {rows.length > 0 && (
          <div className={`bill-table-wrap grid gap-3 px-8 py-6 ${compact ? "grid-cols-2" : "grid-cols-1"}`}>
            {rows.map((r) => (
              <div key={r.id} className="break-inside-avoid rounded-3xl border p-4" style={{ borderColor: theme.line }}>
                <div className="flex items-center gap-4">
                  <div className="shrink-0 rounded-2xl px-3 py-2 text-center" style={{ background: theme.soft, color: theme.dark }}>
                    <div className="text-sm font-semibold">{r.weekday}</div>
                    <div className="text-xl font-extrabold tabular-nums">{r.date}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-bold">{r.stt}</div>
                    {r.time && <div className="text-base tabular-nums text-slate-500">{r.time}</div>}
                  </div>
                  <div className="text-lg font-bold tabular-nums">{formatVND(r.fee)}</div>
                </div>
                {r.details.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3" style={{ borderColor: theme.line }}>
                    {r.details.map(([label, value]) => (
                      <div key={label}>
                        <div className="text-sm font-semibold" style={{ color: theme.head }}>{label}</div>
                        <div className="whitespace-pre-line text-lg leading-snug">{value}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!p.paid && p.qrUrl && (
          <div className="bill-slip flex items-center gap-8 border-t-2 border-dashed px-8 py-6" style={{ borderColor: theme.line, background: theme.soft }}>
            <img src={p.qrUrl} alt="VietQR" className="h-64 w-64 shrink-0 rounded-3xl bg-white p-2 object-contain" />
            <div className="min-w-0 flex-1">
              <div className="text-xl font-extrabold">Quét mã để chuyển khoản</div>
              {[
                ["Ngân hàng", p.profile?.bank_code],
                ["Chủ tài khoản", p.profile?.bank_account_name],
                ["Số tài khoản", p.profile?.bank_account_number],
                ["Số tiền", formatVND(p.total)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b py-2 text-lg last:border-0" style={{ borderColor: theme.line }}>
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-bold">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {!p.paid && !p.qrUrl && (
          <div className="no-print px-8 pb-4 text-center text-sm text-slate-500">Thêm tài khoản ngân hàng trong Cài đặt để hiện mã QR.</div>
        )}
        {p.footnote && <p className="whitespace-pre-line px-8 py-5 text-center text-lg italic text-slate-500">{p.footnote}</p>}
      </div>
    </div>
  );
}
