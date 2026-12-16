const PT = 72 / 25.4;
const num = (v: number) => String(Math.round(v * 1000) / 1000);

export type PdfPage = { jpeg: Uint8Array; /** 그림의 픽셀 */ pw: number; ph: number; /** 재단한 뒤 크기 (mm) */ w: number; h: number; bleed: number };
/** 그림 한 장으로 된 인쇄용 PDF 1.4. 쪽 크기 = 재단 크기 + 사방 여백, 재단선은 TrimBox 로 적는다 */
export function pdfOf({ jpeg, pw, ph, w, h, bleed }: PdfPage): Uint8Array {
  const [bw, bh, b] = [(w + bleed * 2) * PT, (h + bleed * 2) * PT, bleed * PT];
  const draw = `q ${num(bw)} 0 0 ${num(bh)} 0 0 cm /P Do Q`;
  const full = `[0 0 ${num(bw)} ${num(bh)}]`;
  const objects: (string | [string, Uint8Array])[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox ${full} /BleedBox ${full} /TrimBox [${num(b)} ${num(b)} ${num(bw - b)} ${num(bh - b)}] /Resources << /XObject << /P 4 0 R >> >> /Contents 5 0 R >>`,
    [`<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg],
    `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`,
  ];
  const text = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let at = 0;
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? text.encode(part) : part;
    chunks.push(bytes);
    at += bytes.length;
  };
  add("%PDF-1.4\n");
  const starts = objects.map((o, i) => {
    const start = at;
    add(`${i + 1} 0 obj\n`);
    if (typeof o === "string") add(o);
    else {
      add(`${o[0]}\nstream\n`);
      add(o[1]);
      add("\nendstream");
    }
    add("\nendobj\n");
    return start;
  });
  const xref = at;
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(at);
  let to = 0;
  for (const c of chunks) {
    out.set(c, to);
    to += c.length;
  }
  return out;
}
