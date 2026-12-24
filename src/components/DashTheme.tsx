import type { ReactNode } from "react";

// Giao diện đồng bộ Dashboard cho trang Hồ sơ học sinh, Nhật ký học tập và Hóa đơn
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
  const P = "linear-gradient(125deg,rgb(var(--pg-deep)),rgb(var(--pg)))";
  return `@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&display=swap');
:root{--pg:${rgb(l).join(" ")};--pg-deep:${rgb(Math.max(0.12, l - 0.07)).join(" ")}}
.dt{font-family:'Be Vietnam Pro',sans-serif;color:#1C1B33}
.dt .max-w-7xl{max-width:1600px!important;padding:8px 8px 64px}
.dt h1,.dt h2{font-family:'Bricolage Grotesque',sans-serif;letter-spacing:-.02em}
.dt h1{font-size:clamp(30px,4vw,52px)!important;font-weight:800}
.dt [class*="shadow-"]:not(:focus-visible){box-shadow:none!important}
.dt button[class*="bg-[#0B1B3A]"]{background:rgb(var(--pg))!important;border-radius:999px}
.dt input,.dt button[role="combobox"]{border-radius:999px;border-color:transparent;background:#F4F5FC}
.dt textarea{border-radius:16px;border-color:transparent;background:#F4F5FC}
.dt input:focus,.dt textarea:focus{background:#fff;border-color:rgb(var(--pg))}

.dt-detail .max-w-7xl{display:grid;gap:18px;align-items:start;grid-template-columns:minmax(0,1fr) minmax(300px,370px);grid-template-areas:"hero hero" "att info" "att cls";grid-template-rows:auto auto 1fr}
.dt-detail .max-w-7xl>*,.dt-detail .max-w-7xl>style+div+div>div>*{margin:0!important}
.dt-detail .max-w-7xl>style+div{grid-area:hero;background:${P};border-radius:32px}
.dt-detail .max-w-7xl>style+div>.pointer-events-none{display:none}
.dt-detail .max-w-7xl>style+div+div,.dt-detail .max-w-7xl>style+div+div>div:first-child{display:contents}
.dt-detail .max-w-7xl>style+div+div>div:first-child>*{grid-area:info}
.dt-detail .max-w-7xl>style+div+div>div:first-child>*+*{grid-area:att}
.dt-detail .max-w-7xl>style+div+div>div:last-child{grid-area:cls}
.dt-detail [class*="rounded-2xl"]{border:0;border-radius:28px;background:#fff}
.dt-detail [class*="bg-slate-50"]{background:#F4F5FC}
.dt-detail [class*="max-h-[60vh]"]{max-height:75vh}
.dt-detail [class*="max-h-[60vh]"]>div{background:#F4F5FC;border:0;border-radius:22px}
.dt-detail button[aria-pressed="true"][class*="rounded-lg"]{background:#1C1B33;color:#fff}

.dt-log .max-w-7xl>section:first-of-type{background:transparent;border:0;overflow:visible}
.dt-log .max-w-7xl>section:first-of-type>.absolute{display:none}
.dt-log dl{border:0;gap:12px;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr))}
.dt-log dl>div{background:#fff;border:0!important;border-radius:28px;padding:22px}
.dt-log dl>div:first-child{background:${P}!important}
.dt-log dl>div:first-child dt,.dt-log dl>div:first-child dd>span:last-child{color:#fff}
.dt-log dl>div:not(:first-child) dd{height:auto;font:800 38px 'Bricolage Grotesque',sans-serif}
.dt-log dl>div:last-child{background:#CFF7E2;color:#0B4A30}
.dt-log aside>div{border:0;border-radius:28px;padding:16px}
.dt-log aside button{border-radius:999px;background:#F4F5FC}
.dt-log [role="group"]{background:#fff;padding:6px}
.dt-log [role="group"] button[aria-pressed="true"],.dt-log [role="group"] button[aria-pressed="true"] span{background:#1C1B33;color:#fff}
.dt-log article{border:0!important;border-radius:28px}
.dt-log .h-14.w-14{border-radius:999px}
@media(min-width:1280px){.dt-log .max-w-7xl>section+div{grid-template-columns:minmax(0,1fr) 350px}.dt-log aside{order:2}}
@media(max-width:1100px){.dt-detail .max-w-7xl{grid-template-columns:minmax(0,1fr);grid-template-areas:"hero" "att" "info" "cls";grid-template-rows:none}
.dt-log dl{grid-template-columns:repeat(3,minmax(0,1fr))}.dt-log dl>div{padding:14px}.dt-log dl>div:first-child{grid-column:1/-1}}
@media screen{
.dtb{font-family:'Be Vietnam Pro',sans-serif;color:#1C1B33}
.dtb>div{max-width:1600px;padding:8px 8px 64px}
.dtb h1,.dtb h3{font-family:'Bricolage Grotesque',sans-serif;letter-spacing:-.02em}
.dtb>div>.no-print{background:${P};border-radius:32px;padding:24px 28px}
.dtb>div>.no-print h1{font-size:clamp(24px,3vw,38px);font-weight:800}
.dtb>div>.no-print>.pointer-events-none{display:none}
.dtb>div>.no-print button,.dtb>div>.no-print [class*="bg-white/10 p-1"]{border-radius:999px}
.dtb>div>.no-print button[class*="bg-[#FFB547]"]{background:#fff;color:#1C1B33}
.dtb button[class*="bg-[#0B1B3A]"]{background:rgb(var(--pg))!important}
.dtb>div>.grid>.no-print>div{border:0;border-radius:28px;box-shadow:none}
.dtb>div>.grid>.no-print button:not([role="checkbox"]),.dtb [class*="max-w-[980px]"]>.no-print button:not([aria-label]),.dtb [class*="max-w-[980px]"]>.no-print [role="group"]{border-radius:999px}
.dtb [class*="max-h-[520px]"]>div{background:#F4F5FC;border:0;border-radius:22px}
.dtb [class*="max-h-[520px]"]>div[class*="ring-[#0B1B3A]"]{background:rgb(var(--pg)/.08);box-shadow:0 0 0 2px rgb(var(--pg))}
.dtb [role="checkbox"][data-state="checked"]{background:rgb(var(--pg));border-color:rgb(var(--pg))}
.dtb [class*="max-w-[980px]"]>.no-print:first-child{background:#fff;border-radius:28px;padding:8px 10px 8px 18px}
.dtb [class*="max-w-[980px]"]>.no-print:last-child{display:contents}
.dtb [class*="max-w-[980px]"]>.no-print:last-child>div{margin-top:12px}
.dtb [class*="max-w-[980px]"]>.no-print:last-child>div:first-child{position:sticky;bottom:12px;z-index:20;background:#fff;border-radius:999px;padding:8px}
.dtb [class*="max-w-[980px]"]>.no-print:last-child>div:last-child{border:0;border-radius:28px}
}
@media screen and (min-width:1280px){
.dtb>div>.grid{grid-template-columns:minmax(0,1fr) 370px;gap:18px}
.dtb>div>.grid>.no-print{order:2;position:sticky;top:16px;max-height:calc(100vh - 32px);overflow:auto}
.dtb [class*="max-h-[520px]"]{max-height:calc(100vh - 250px)}
}`;
}

export default function DashTheme({ page, children }: { page: "detail" | "log" | "bill"; children: ReactNode }) {
  return (
    <div className={page === "bill" ? "dtb" : `dt dt-${page}`}>
      <style>{themeCss()}</style>
      {children}
    </div>
  );
}