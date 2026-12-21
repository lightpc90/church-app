import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, Download } from "lucide-react";
import { getStaff } from "@/lib/auth";
import { site } from "@/lib/site";
import { shortUrl, socialAccounts } from "@/lib/social";
import { TabParamsEnum } from "@/components/enums/Enums";
import PrintButton from "../qr-poster/PrintButton";
import logo from "../../../../../public/logo/rccg_logo.png";

export const metadata = { title: "Social media poster", robots: { index: false } };

// Same QR rules as the check-in poster: dark on white, a quiet zone, no logo in the middle.
const qrOptions = { errorCorrectionLevel: "M", margin: 2, color: { dark: "#0f1633", light: "#ffffff" } } as const;

/** A printable A4 "Follow us online" page: each account with its handle and a QR code to its page. */
export default async function SocialPosterPage() {
  const staff = await getStaff();
  if (staff.status !== "ok") redirect("/admin");

  const accounts = await Promise.all(
    socialAccounts.map(async (a) => ({
      ...a,
      svg: await QRCode.toString(a.url, { ...qrOptions, type: "svg" }),
      png: await QRCode.toDataURL(a.url, { ...qrOptions, width: 1200 }),
    }))
  );

  return (
    <div className="min-h-dvh bg-sand/60 print:bg-white">
      <style>{`@page { size: A4 portrait; margin: 0; } @media print { html, body { background: #fff; } }`}</style>

      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-5 py-6 print:hidden">
        <Link href={`/admin?menu=${TabParamsEnum.LIVE}`} className="inline-flex items-center gap-2 text-sm font-semibold text-stone hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> Back to the dashboard
        </Link>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <a
            href="/admin/social-poster/image"
            download="beautiful-gate-follow-us.png"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink hover:border-ink/30"
          >
            <Download className="size-4" aria-hidden /> Download as picture
          </a>
          <PrintButton />
        </div>
        <p className="w-full text-sm text-stone">
          Print at 100% size (“Actual size”, not “Fit”) with background graphics on. The picture is the same page as a PNG,
          for WhatsApp, the projector or a print shop.
        </p>
        <p className="w-full text-sm text-stone">
          Just the codes:{" "}
          {accounts.map((a, i) => (
            <span key={a.name}>
              {i > 0 && " · "}
              <a href={a.png} download={`beautiful-gate-${a.name.toLowerCase()}-qr.png`} className="font-semibold text-ink underline underline-offset-2">
                {a.name} QR
              </a>
            </span>
          ))}
        </p>
      </div>

      <div
        className="mx-auto mb-10 flex h-[297mm] w-[210mm] flex-col overflow-hidden bg-[#faf7f1] text-ink shadow-xl print:m-0 print:shadow-none"
        style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
      >
        <header className="flex items-center gap-[9mm] bg-ink px-[18mm] pt-[16mm] pb-[13mm] text-[#f4efe6]">
          <Image src={logo} alt="" loading="eager" className="size-[26mm] rounded-full bg-white object-contain p-[1.2mm]" />
          <div>
            <p className="text-[9.5pt] font-semibold tracking-[0.2em] text-gold uppercase">{site.fullName} · Lakowe</p>
            <h1 className="mt-[2.5mm] font-display text-[34pt] leading-[1.02] font-medium">Follow us online</h1>
            <p className="mt-[3mm] text-[11.5pt] text-[#c9cddc]">{site.tagline}</p>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-[6.5mm] px-[18mm] pt-[9mm]">
          {accounts.map((a) => (
            <section key={a.name} className="flex flex-1 items-center justify-between gap-[10mm] rounded-[6mm] border-[0.4mm] border-line bg-white px-[8mm] py-[6mm]">
              <div>
                <p className="flex items-center gap-[3mm] text-[13pt] font-bold tracking-[0.04em]">
                  <svg viewBox={a.icon.viewBox} className="size-[10mm]" fill={a.color} aria-hidden>
                    <path d={a.icon.d} />
                  </svg>
                  {a.name}
                </p>
                <p className="mt-[3mm] font-display text-[27pt] leading-[1.1]">{a.handle}</p>
                <p className="mt-[2mm] max-w-[85mm] text-[11pt] text-stone">{a.blurb}</p>
                <p className="mt-[2.5mm] text-[9.5pt] font-semibold text-gold-deep">{shortUrl(a.url)}</p>
              </div>
              <div
                className="size-[52mm] shrink-0 [&>svg]:size-full"
                style={{ imageRendering: "pixelated" }}
                role="img"
                aria-label={`QR code for ${a.name}`}
                dangerouslySetInnerHTML={{ __html: a.svg }}
              />
            </section>
          ))}
        </main>

        <footer className="flex items-end justify-between px-[18mm] pt-[7mm] pb-[11mm] text-[10pt] text-stone">
          <p className="text-[10.5pt] font-semibold text-ink">
            Point your phone camera at a code
            <br />
            to open the page.
          </p>
          <p className="text-right">
            <span className="font-semibold text-ink">{shortUrl(site.url)}</span>
            <br />
            {site.address.replace(/, Lakowe, Lagos$/, "")}
          </p>
        </footer>
      </div>
    </div>
  );
}
