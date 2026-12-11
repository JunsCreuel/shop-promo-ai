/**
 * 블로그 글 한 편 = 조각(blocks)의 차례. 화면 · 서버가 같이 쓴다.
 * photo = 올린 사진 번호 (1부터), 0 이면 빈 자리: scene 이 있으면 만들 수 있는 사진(정보성 글), 없으면 사장님이 찍어 넣을 사진. text = 무엇이 보이는 사진인지
 */
export const BLOCK_KINDS = ["heading", "text", "quote", "list", "photo"] as const;
export type Block = {
  kind: (typeof BLOCK_KINDS)[number];
  text: string;
  photo: number;
  scene: string;
};
/** titles = 고를 제목 3개까지 (첫째가 지금 제목) */
export type Post = { titles: string[]; blocks: Block[]; tags: string[] };

export const BLOCKS_MAX = 60;
export const BLOG_PHOTOS_MAX = 20;

/** 글 AI 가 준 글에서 말하지 않은 숫자가 든 문장 · 빈 조각 · 없는 사진을 뺀다 */
export function cleanPost(post: Post, stray: (text: string) => boolean, photos: number): Post {
  const keep = (text: string) =>
    text
      .split("\n")
      .map((line) => {
        const left = line.split(/(?<=[.!?…])\s+/).filter((s) => !stray(s));
        return left.join(" ").trim();
      })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  const used = new Set<number>();
  const blocks = post.blocks.flatMap((b): Block[] => {
    const text = keep(b.text);
    if (b.kind !== "photo") return text ? [{ kind: b.kind, text, photo: 0, scene: "" }] : [];
    const photo = b.photo >= 1 && b.photo <= photos && !used.has(b.photo) ? b.photo : 0;
    if (b.photo && !photo) return [];
    if (photo) used.add(photo);
    return [{ kind: "photo", text, photo, scene: photo ? "" : b.scene.trim() }];
  });
  // 글이 다 빠진 소제목은 남기지 않는다
  const filled = blocks.filter(
    (b, i) => b.kind !== "heading" || (blocks[i + 1] && blocks[i + 1].kind !== "heading"),
  );
  const titles = [...new Set(post.titles.map((t) => t.trim()).filter((t) => t && !stray(t)))].slice(
    0,
    3,
  );
  return {
    titles,
    blocks: filled.slice(0, BLOCKS_MAX),
    tags: [...new Set(post.tags.map((t) => t.replace(/[#\s]/g, "")).filter(Boolean))].slice(0, 15),
  };
}

/** 포스터로 이어 갈 때 넣을 짧은 줄 (목록, 없으면 소제목) */
export function posterPoints(p: Post): string[] {
  const of = (kind: Block["kind"]) =>
    p.blocks
      .flatMap((b) => (b.kind === kind ? b.text.split("\n") : []))
      .filter((t) => t && t.length <= 20);
  const list = of("list");
  return (list.length > 1 ? list : of("heading")).slice(0, 4);
}

/** 글에 적힌 글 전부 */
export const postText = (p: Post) => [...p.titles, ...p.blocks.map((b) => b.text)].join(" ");

/** 채워진 사진의 차례 (블록 번호 → 1번부터). 다운로드한 사진 이름과 글 속 [사진 N] 이 같은 번호 */
export function photoOrder(p: Post): Map<number, number> {
  const order = new Map<number, number>();
  p.blocks.forEach((b, i) => b.kind === "photo" && b.photo && order.set(i, order.size + 1));
  return order;
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const br = (t: string) => esc(t).replace(/\n/g, "<br>");

/** 블로그 편집기에 붙여 넣을 글: 서식 있는 것(html)과 글자만(plain). 빈 사진 자리는 뺀다 */
export function copyOf(p: Post): { html: string; plain: string } {
  const order = photoOrder(p);
  const html: string[] = [];
  const plain: string[] = [];
  p.blocks.forEach((b, i) => {
    if (b.kind === "photo") {
      if (!order.has(i)) return;
      html.push(`<p>[사진 ${order.get(i)}]</p>`);
      plain.push(`[사진 ${order.get(i)}]`);
    } else if (b.kind === "list") {
      const lines = b.text.split("\n").filter(Boolean);
      html.push(`<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`);
      plain.push(lines.map((l) => `- ${l}`).join("\n"));
    } else {
      if (b.kind === "heading") html.push(`<h3><b>${br(b.text)}</b></h3>`);
      else if (b.kind === "quote") html.push(`<blockquote>${br(b.text)}</blockquote>`);
      else html.push(...b.text.split(/\n{2,}/).map((t) => `<p>${br(t)}</p>`));
      plain.push(b.text);
    }
  });
  if (p.tags.length) {
    const tags = p.tags.map((t) => `#${t}`).join(" ");
    html.push(`<p>${esc(tags)}</p>`);
    plain.push(tags);
  }
  return { html: html.join(""), plain: plain.join("\n\n") };
}
