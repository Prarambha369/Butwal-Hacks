import localFont from "next/font/local";
import QRCode from "qrcode";
import { layoutHackday2026Preview, type Hackday2026Input } from "@/lib/certificates/hackday-2026";

// The PDF's own font files, so the preview sets its lines the same way.
const golos = localFont({
  src: [
    { path: "../../../lib/certificates/fonts/GolosText-wght-400.ttf", weight: "400" },
    { path: "../../../lib/certificates/fonts/GolosText-wght-700.ttf", weight: "700" },
    { path: "../../../lib/certificates/fonts/GolosText-wght-800.ttf", weight: "800" },
  ],
});
const handlee = localFont({ src: "../../../lib/certificates/fonts/Handlee.ttf" });
const devanagari = localFont({
  src: [
    { path: "../../../lib/certificates/fonts/NotoSansDevanagari-Regular.ttf", weight: "400" },
    { path: "../../../lib/certificates/fonts/NotoSansDevanagari-Bold.ttf", weight: "700" },
  ],
  preload: false,
  adjustFontFallback: false,
});

const sans = `${golos.style.fontFamily}, ${devanagari.style.fontFamily}`;
const hand = `${handlee.style.fontFamily}, ${devanagari.style.fontFamily}`;

/**
 * The certificate as the PDF draws it: the blank artwork saved as an image
 * (public/certificates, made from lib/certificates/assets), with the person's
 * lines on top. The paper keeps its own colours in dark mode.
 */
export async function CertificatePreview({ input, label }: { input: Hackday2026Input; label: string }) {
  const [layout, qr] = await Promise.all([
    layoutHackday2026Preview(input),
    QRCode.toDataURL(input.verifyUrl, { margin: 0, width: 384 }),
  ]);
  const { title, name, body, certNumber, issueDate } = layout;
  const image = `/certificates/hackday-2026-${layout.background.replace(/^bg-|\.pdf$/g, "")}.webp`;

  return (
    <div role="img" aria-label={label} className="relative aspect-[1280/905] w-full overflow-hidden border border-border">
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; no optimiser quota */}
      <img src={image} alt="" width={1920} height={1358} fetchPriority="high" className="absolute inset-0 size-full" />
      <svg viewBox="0 0 1280 905" aria-hidden="true" className="absolute inset-0 size-full" fill={layout.ink}>
        <g style={{ fontKerning: "none", fontVariantLigatures: "none", whiteSpace: "pre" }}>
          <text x={640 - title.width / 2} y={title.y} textLength={title.width} style={{ fontFamily: sans }} fontSize={28.5} fontWeight={800} letterSpacing={2.6}>
            {title.text}
          </text>
          <text x={640 - name.width / 2} y={name.y} textLength={name.width || undefined} style={{ fontFamily: hand }} fontSize={name.size}>
            {name.text}
          </text>
          <text x={640 - body.width / 2} y={body.y} textLength={body.width} style={{ fontFamily: sans }} fontSize={body.size} letterSpacing={0.35}>
            {body.parts.map((part, i) => (
              <tspan key={i} fontWeight={part.bold ? 700 : 400}>
                {part.text}
              </tspan>
            ))}
          </text>
          <g style={{ fontFamily: sans }} fontSize={16} fontWeight={700}>
            <text x={908} y={certNumber.y} letterSpacing={0.5}>
              {certNumber.text}
            </text>
            <text x={908} y={issueDate.y}>
              {issueDate.text}
            </text>
          </g>
        </g>
        <image href={qr} x={800} y={706} width={92} height={92} />
      </svg>
    </div>
  );
}
