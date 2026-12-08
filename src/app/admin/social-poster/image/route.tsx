import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { getStaff } from "@/lib/auth";
import { site } from "@/lib/site";
import { shortUrl, socialAccounts } from "@/lib/social";

/** A4 at 200 dpi: sharp enough to print, small enough to share on WhatsApp. */
const W = 1654;
const H = 2339;
const mm = (n: number) => (n * W) / 210;
const pt = (n: number) => mm(n * 0.3528);

const INK = "#0f1633";
const qrOptions = { errorCorrectionLevel: "M", margin: 2, color: { dark: INK, light: "#ffffff" }, type: "svg" } as const;

const svgData = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** Google Fonts serves a TTF (which the image renderer needs) for just the letters used. */
async function googleFont(family: string, weight: 400 | 500 | 600 | 700, text: string) {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`)
    ).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    return { name: family, data: await (await fetch(src)).arrayBuffer(), weight, style: "normal" as const };
  } catch {
    return null;
  }
}

/** The "Follow us online" poster as a PNG: the same layout as the printable page. */
export async function GET(req: Request) {
  const staff = await getStaff();
  if (staff.status !== "ok") return new Response("Sign in to the dashboard first.", { status: 401 });

  const eyebrow = `${site.fullName} · Lakowe`.toUpperCase();
  const footerAddress = site.address.replace(/, Lakowe, Lagos$/, "");
  const sansText = [eyebrow, site.tagline, footerAddress, shortUrl(site.url), "Point your phone camera at a code", "to open the page."]
    .concat(socialAccounts.flatMap((a) => [a.name, a.blurb, shortUrl(a.url)]))
    .join("");
  const serifText = "Follow us online" + socialAccounts.map((a) => a.handle).join("");

  const [qrs, logo, ...fonts] = await Promise.all([
    Promise.all(socialAccounts.map((a) => QRCode.toString(a.url, qrOptions))),
    fetch(new URL("/logo/rccg_logo.png", req.url))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null),
    googleFont("Inter", 400, sansText),
    googleFont("Inter", 600, sansText),
    googleFont("Inter", 700, sansText),
    googleFont("Fraunces", 500, serifText),
  ]);
  const serif = fonts.some((f) => f?.name === "Fraunces") ? "Fraunces" : "Georgia, serif";

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#faf7f1", color: INK, fontFamily: "Inter" }}>
        <div style={{ display: "flex", alignItems: "center", gap: mm(9), background: INK, color: "#f4efe6", padding: `${mm(16)}px ${mm(18)}px ${mm(13)}px` }}>
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`data:image/png;base64,${Buffer.from(logo).toString("base64")}`}
              alt=""
              width={mm(26)}
              height={mm(26)}
              style={{ borderRadius: mm(13), background: "#fff", padding: mm(1.2) }}
            />
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: pt(9.5), fontWeight: 600, letterSpacing: pt(9.5) * 0.2, color: "#c8963e" }}>{eyebrow}</div>
            <div style={{ fontFamily: serif, fontWeight: 500, fontSize: pt(34), lineHeight: 1.02, marginTop: mm(2.5) }}>Follow us online</div>
            <div style={{ fontSize: pt(11.5), color: "#c9cddc", marginTop: mm(3) }}>{site.tagline}</div>
          </div>
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: mm(6.5), padding: `${mm(9)}px ${mm(18)}px 0` }}>
          {socialAccounts.map((a, i) => (
            <div
              key={a.name}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: mm(10),
                background: "#fff",
                border: `${mm(0.4)}px solid #e4dccb`,
                borderRadius: mm(6),
                padding: `${mm(6)}px ${mm(8)}px`,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", alignItems: "center", gap: mm(3), fontSize: pt(13), fontWeight: 700 }}>
                  <svg viewBox={a.icon.viewBox} width={mm(10)} height={mm(10)} fill={a.color}>
                    <path d={a.icon.d} />
                  </svg>
                  {a.name}
                </div>
                <div style={{ fontFamily: serif, fontWeight: 500, fontSize: pt(27), lineHeight: 1.1, marginTop: mm(3) }}>{a.handle}</div>
                <div style={{ fontSize: pt(11), color: "#4a5068", marginTop: mm(2), maxWidth: mm(85) }}>{a.blurb}</div>
                <div style={{ fontSize: pt(9.5), fontWeight: 600, color: "#86601f", marginTop: mm(2.5) }}>{shortUrl(a.url)}</div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={svgData(qrs[i])} alt="" width={mm(52)} height={mm(52)} />
            </div>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: `${mm(7)}px ${mm(18)}px ${mm(11)}px`, fontSize: pt(10), color: "#4a5068" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: pt(10.5), fontWeight: 600, color: INK }}>
            <span>Point your phone camera at a code</span>
            <span>to open the page.</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontWeight: 600, color: INK }}>{shortUrl(site.url)}</span>
            <span>{footerAddress}</span>
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: fonts.filter((f) => f !== null),
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'inline; filename="beautiful-gate-follow-us.png"',
      },
    }
  );
}
