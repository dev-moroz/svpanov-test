import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { copy } from "@/lib/copy";
import { rubShort } from "@/lib/format";
import { analyze, mainLeak } from "@/lib/model";
import { fromQuery } from "@/lib/query";

export const runtime = "nodejs";

// Subsets are registered as separate families: satori does not merge files of one family.
const UNBOUNDED = "UnboundedLatin, UnboundedCyr, UnboundedExt";
const INTER = "InterLatin, InterCyr";

const font = (name: string) => readFile(path.join(process.cwd(), "src/assets", name));

/** Link preview: the result figure, or a generic cover for a broken query */
export async function GET(req: Request) {
  const answers = fromQuery(new URL(req.url).searchParams);
  const report = answers ? analyze(answers) : null;
  const [uc, ul, ue, ic, il] = await Promise.all([
    font("unbounded-cyrillic-700.woff"),
    font("unbounded-latin-700.woff"),
    font("unbounded-latin-ext-700.woff"),
    font("inter-cyrillic-500.woff"),
    font("inter-latin-500.woff"),
  ]);

  const leak = report ? mainLeak(report) : null;
  const { separator, leakDash } = copy.og;
  const eyebrow = report ? `${copy.start.eyebrow}${separator}${report.niche.title}` : copy.start.eyebrow;
  const subtitle = leak
    ? `${copy.result.heroUnit}${separator}${copy.result.mainLeak}${leakDash}${leak.title.toLowerCase()}`
    : `${copy.result.heroUnit}${separator}${copy.result.healthy}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "radial-gradient(circle at 85% 10%, #5a2a08 0%, #151210 55%)",
          color: "#f7f4f0",
          fontFamily: INTER,
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 6, color: "#ff7900", textTransform: "uppercase" }}>
          {eyebrow}
        </div>
        {report ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 40, color: "#bfb0a3" }}>{copy.result.heroLead}</div>
            <div style={{ fontFamily: UNBOUNDED, fontSize: 120, lineHeight: 1.1 }}>{rubShort(report.total)}</div>
            <div style={{ fontSize: 40, color: "#bfb0a3" }}>{subtitle}</div>
          </div>
        ) : (
          <div style={{ display: "flex", fontFamily: UNBOUNDED, fontSize: 84, lineHeight: 1.15 }}>
            {copy.og.headline}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 32, color: "#bfb0a3" }}>{copy.og.pitch}</div>
          <div
            style={{
              display: "flex",
              background: "#ff7900",
              color: "#151210",
              padding: "16px 32px",
              borderRadius: 20,
              fontSize: 32,
            }}
          >
            {copy.og.cta}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
      fonts: [
        { name: "UnboundedLatin", data: ul, weight: 700 },
        { name: "UnboundedCyr", data: uc, weight: 700 },
        { name: "UnboundedExt", data: ue, weight: 700 },
        { name: "InterLatin", data: il, weight: 500 },
        { name: "InterCyr", data: ic, weight: 500 },
      ],
    },
  );
}
