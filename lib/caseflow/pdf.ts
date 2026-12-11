// A tiny PDF writer for simple text documents (the Vakalatnama). No extra packages needed.
// Uses the built-in Helvetica fonts, A4 pages, automatic line wrapping and page breaks.
// Only plain Latin text is supported: other characters (e.g. ₹ or Devanagari) are replaced.

export type Block =
  | { type: "title"; text: string }
  | { type: "heading"; text: string }
  | { type: "para"; text: string; align?: "left" | "center" | "right"; bold?: boolean; size?: number }
  | { type: "space"; height?: number }
  | { type: "rule" }
  | { type: "box"; lines: string[] };

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 56;
const WIDTH = PAGE_W - MARGIN * 2;

// Helvetica character widths (per 1000 units) for ASCII 32..126.
const W = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833,
  556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const clean = (s: string) =>
  s
    .replace(/₹/g, "Rs. ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .normalize("NFKD")
    .replace(/[^\x20-\x7e\n]/g, "");

const textWidth = (s: string, size: number, bold: boolean) =>
  [...s].reduce((w, ch) => w + (W[ch.charCodeAt(0) - 32] ?? 556), 0) * (size / 1000) * (bold ? 1.06 : 1);

function wrap(text: string, size: number, bold: boolean, width = WIDTH): string[] {
  const out: string[] = [];
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, bold) > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** Builds a PDF from blocks. `footer` is printed at the bottom of every page with the page number. */
export function buildPdf(blocks: Block[], footer = ""): Buffer {
  const pages: string[][] = [[]];
  let y = PAGE_H - MARGIN;
  const ops = () => pages[pages.length - 1];
  const need = (h: number) => {
    if (y - h < MARGIN + 24) {
      pages.push([]);
      y = PAGE_H - MARGIN;
    }
  };
  const text = (s: string, x: number, size: number, bold: boolean) =>
    ops().push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${esc(s)}) Tj ET`);

  for (const b of blocks) {
    if (b.type === "space") {
      y -= b.height ?? 10;
      continue;
    }
    if (b.type === "rule") {
      need(10);
      ops().push(`0.6 w ${MARGIN} ${y.toFixed(1)} m ${PAGE_W - MARGIN} ${y.toFixed(1)} l S`);
      y -= 12;
      continue;
    }
    if (b.type === "box") {
      const size = 9.5;
      const lines = b.lines.flatMap((l) => wrap(l, size, false, WIDTH - 20));
      const h = lines.length * 13 + 16;
      need(h);
      ops().push(`0.8 w ${MARGIN} ${(y - h + 8).toFixed(1)} ${WIDTH} ${h} re S`);
      y -= 6;
      for (const l of lines) {
        text(l, MARGIN + 10, size, false);
        y -= 13;
      }
      y -= 14;
      continue;
    }
    const size = b.type === "title" ? 16 : b.type === "heading" ? 11.5 : (b.size ?? 10.5);
    const bold = b.type !== "para" || !!b.bold;
    const align = b.type === "title" ? "center" : b.type === "para" ? (b.align ?? "left") : "left";
    const lead = size * 1.45;
    for (const line of wrap(b.text, size, bold)) {
      need(lead);
      const w = textWidth(line, size, bold);
      const x = align === "center" ? MARGIN + (WIDTH - w) / 2 : align === "right" ? MARGIN + WIDTH - w : MARGIN;
      text(line, x, size, bold);
      y -= lead;
    }
    y -= b.type === "title" ? 8 : 4;
  }

  // Assemble the PDF objects: 1 catalog, 2 pages, 3-4 fonts, then a page + content stream per page.
  const objs: string[] = [];
  const kids: number[] = [];
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((p, i) => {
    const pageNo = 5 + i * 2;
    kids.push(pageNo);
    const foot = `${footer ? `${footer}   ` : ""}Page ${i + 1} of ${pages.length}`;
    const footOp = `BT /F1 8 Tf ${MARGIN} ${MARGIN - 20} Td (${esc(clean(foot))}) Tj ET`;
    const stream = [...p, footOp].join("\n");
    objs[pageNo] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageNo + 1} 0 R >>`;
    objs[pageNo + 1] = `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`;
  });
  objs[2] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) {
    offsets[i] = Buffer.byteLength(out, "latin1");
    out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
