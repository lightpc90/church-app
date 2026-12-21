import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, Download } from "lucide-react";
import { getStaff } from "@/lib/auth";
import { site } from "@/lib/site";
import { ATTENDANCE, windowLabel } from "@/lib/attendance-rules";
import { TabParamsEnum } from "@/components/enums/Enums";
import PrintButton from "./PrintButton";
import { cn } from "@/lib/utils";
import logo from "../../../../../public/logo/rccg_logo.png";

export const metadata = { title: "Check-in QR poster", robots: { index: false } };

/** The link inside the QR code: short, so the code has few, large squares that any camera reads. */
const CHECKIN_URL = `${site.url}/checkin`;
const shownUrl = CHECKIN_URL.replace(/^https?:\/\//, "");

// Error correction "Q" keeps the code readable even if a quarter of it is smudged, torn or
// in glare. Pure black on white with the standard 4-square quiet zone: what every phone
// camera and QR app expects. No logo in the middle, on purpose.
const qrOptions = { errorCorrectionLevel: "Q", margin: 4, color: { dark: "#000000", light: "#ffffff" } } as const;

export default async function QrPosterPage({ searchParams }: { searchParams: Promise<{ layout?: string }> }) {
  const staff = await getStaff();
  if (staff.status !== "ok") redirect("/admin");
  const twoUp = (await searchParams).layout === "a5";

  const [svg, png] = await Promise.all([
    QRCode.toString(CHECKIN_URL, { ...qrOptions, type: "svg" }),
    QRCode.toDataURL(CHECKIN_URL, { ...qrOptions, width: 1600 }),
  ]);

  return (
    <div className="min-h-dvh bg-sand/60 print:bg-white">
      {/* Page size for the printer, no browser margins: the poster has its own. Two A5 posters
          sit side by side on a landscape A4 sheet. */}
      <style>{`@page { size: A4 ${twoUp ? "landscape" : "portrait"}; margin: 0; } @media print { html, body { background: #fff; } }`}</style>

      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-5 py-6 print:hidden">
        <Link href={`/admin?menu=${TabParamsEnum.ATTENDANCE}`} className="inline-flex items-center gap-2 text-sm font-semibold text-stone hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> Back to the dashboard
        </Link>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Poster size" className="inline-flex rounded-full border border-line bg-white p-1">
            {(
              [
                ["a4", "1 per page (A4)"],
                ["a5", "2 per page (A5)"],
              ] as const
            ).map(([k, label]) => (
              <Link
                key={k}
                href={k === "a5" ? "?layout=a5" : "?"}
                aria-current={(k === "a5") === twoUp ? "page" : undefined}
                className={cn("rounded-full px-4 py-2 text-sm font-semibold", (k === "a5") === twoUp ? "bg-ink text-white" : "text-stone hover:text-ink")}
              >
                {label}
              </Link>
            ))}
          </div>
          <a href={png} download="beautiful-gate-checkin-qr.png" className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink hover:border-ink/30">
            <Download className="size-4" aria-hidden /> QR image
          </a>
          <PrintButton />
        </div>
        <p className="w-full text-sm text-stone">
          Print in colour or black and white, at 100% size (“Actual size”, not “Fit”). Place posters at eye level near
          the entrances and the workers&apos; areas, out of direct sunlight and away from glossy lamination glare.
          {twoUp && " Cut along the dotted line."}
        </p>
      </div>

      {/* One A4 sheet: either one poster, or two A5 posters side by side with a cut line. */}
      <div
        className={cn(
          "mx-auto mb-10 overflow-hidden bg-white shadow-xl print:m-0 print:shadow-none",
          twoUp ? "h-[210mm] w-[297mm]" : "h-[297mm] w-[210mm]"
        )}
      >
        {twoUp ? (
          <div className="relative flex h-full">
            <Poster svg={svg} scale={1 / Math.SQRT2} />
            <Poster svg={svg} scale={1 / Math.SQRT2} />
            <div className="absolute inset-y-0 left-1/2 border-l-2 border-dashed border-stone/50" aria-hidden />
          </div>
        ) : (
          <Poster svg={svg} scale={1} />
        )}
      </div>
    </div>
  );
}

/** The poster, designed at A4 (210 × 297 mm). A5 is the same design scaled by 1/√2 (148.5 × 210 mm). */
function Poster({ svg, scale }: { svg: string; scale: number }) {
  const steps = [
    ["Open your camera", "Point your phone camera at the code and tap the link that appears."],
    ["Sign in", "Use your workers' account. You only do this once on each phone."],
    ["You're checked in", "Allow location when your phone asks. Attendance is marked straight away."],
  ];
  return (
    <div
      className={cn("mx-auto flex flex-col overflow-hidden", scale === 1 ? "h-[297mm] w-[210mm]" : "h-[210mm] w-[148.5mm]")}
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      <div className="flex h-[297mm] w-[210mm] shrink-0 origin-top-left flex-col px-[16mm] pt-[13mm] pb-[11mm] text-ink" style={{ zoom: scale }}>
        <header className="flex items-center gap-[4mm]">
          <Image src={logo} alt="" className="size-[15mm] object-contain" />
          <div className="leading-tight">
            <p className="font-display text-[17pt] font-medium">{site.fullName}</p>
            <p className="text-[10pt] text-stone">Lakowe, Lagos</p>
          </div>
        </header>

        <div className="mt-[9mm] h-[1.2mm] w-[22mm] rounded-full bg-gold" aria-hidden />
        <p className="mt-[5mm] text-[12pt] font-bold tracking-[0.18em] text-gold uppercase">Workers&apos; Sunday check-in</p>
        <h1 className="mt-[2mm] font-display text-[38pt] leading-[1.05] font-medium">Scan to mark your attendance</h1>

        <div className="mt-[8mm] flex flex-1 flex-col items-center justify-center">
          <div className="rounded-[5mm] border-[0.6mm] border-ink p-[3mm]">
            {/* The QR's own white quiet zone is inside the SVG. */}
            <div className="size-[125mm] [&>svg]:size-full" style={{ imageRendering: "pixelated" }} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <p className="mt-[4mm] text-[11pt] text-stone">
            or type <span className="font-semibold text-ink">{shownUrl}</span>
          </p>
        </div>

        <ol className="mt-[8mm] grid grid-cols-3 gap-[5mm]">
          {steps.map(([title, body], i) => (
            <li key={title}>
              <span className="inline-flex size-[8mm] items-center justify-center rounded-full bg-ink text-[12pt] font-bold text-white">{i + 1}</span>
              <p className="mt-[2.5mm] text-[12pt] font-semibold">{title}</p>
              <p className="mt-[1mm] text-[9.5pt] leading-snug text-stone">{body}</p>
            </li>
          ))}
        </ol>

        <footer className="mt-[7mm] flex items-end justify-between gap-[6mm] border-t-[0.4mm] border-line pt-[4mm]">
          <p className="text-[11pt] font-semibold">
            {windowLabel}
            <span className="font-normal text-stone"> · within {ATTENDANCE.radiusM} m of the church</span>
          </p>
          <p className="max-w-[70mm] text-right text-[9.5pt] leading-snug text-stone">
            No smartphone, or not registered yet? Go to the <span className="font-semibold text-ink">workers&apos; desk</span>.
          </p>
        </footer>
      </div>
    </div>
  );
}
