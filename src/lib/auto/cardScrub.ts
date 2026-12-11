/**
 * P-006 카드뉴스 빈칸 표시 지우기 (2026-11-25 서비스기획팀 재현): 사장님 글에 혜택·대상·기간이 없으면 글 AI 가
 * "혜택 내용 입력 필요" · "대상 확인 필요" · "사장님이 확정해 안내해 주세요" 를 카드에 써서 그대로 그려졌다 (게시 불가).
 * 손님이 보는 카드(title·body·points)에서 그런 말을 지운다. 사장님께 할 말은 notes 에 남는다. 화면·서버 양쪽에서 쓰는 순수 함수.
 */
export type ScrubSlide = {
  kind: "cover" | "content" | "cta";
  tag: string;
  title: string;
  body: string;
  points: string[];
  checklist: boolean;
  subject: string;
};

const PLACEHOLDER: RegExp[] = [
  /(입력|확인|기재|작성)\s*(이\s*)?필요/,
  /확정(해|하여|\s*후|이\s*필요)/,
  /확정된\s*내용/,
  /확정되는\s*대로/,
  /(안내|입력|기재|작성|기입|채워)\s*(해\s*)?주세요/,
  /미정/,
  /추후\s*(공지|안내)/,
  /빈칸/,
  /[○◯□]/,
  /(^|[^A-Za-z])(OO|XX)([^A-Za-z]|$)/,
  /ㅇㅇ/,
  /\[[^\]]{0,20}(내용|입력|이름|가격|기간|날짜|번호|주소|혜택)[^\]]{0,20}\]/,
];

/** 손님에게 보여 주면 안 되는 빈칸 표시·사장님께 하는 말이 들었는지 */
export function hasPlaceholder(text: string): boolean {
  return PLACEHOLDER.some((re) => re.test(text));
}

/** 줄·문장 단위로 빈칸 표시가 든 것만 뺀다 */
function scrubText(text: string): string {
  if (!hasPlaceholder(text)) return text;
  return (
    text
      .split("\n")
      .map((line) => ({
        line,
        kept: line
          .split(/(?<=[.!?])\s+/)
          .filter((s) => !hasPlaceholder(s))
          .join(" ")
          .trim(),
      }))
      // 지워서 빈 줄만 빼고, 원래 빈 줄(문단 사이)은 둔다
      .filter(({ line, kept }) => kept || !line.trim())
      .map(({ kept }) => kept)
      .join("\n")
      .trim()
  );
}

/** 표지·마지막 장 제목: 빈칸 표시가 든 줄을 빼고, 다 빠지면 기호(○○·OO·[…])만 걷어 낸다 */
function scrubTitle(title: string): string {
  const kept = scrubText(title);
  if (kept) return kept;
  return title
    .replace(/[○◯□]+/g, "")
    .replace(/(^|[^A-Za-z])(OO|XX)(?=[^A-Za-z]|$)/g, "$1")
    .replace(/ㅇㅇ/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** 설명 문장 + 항목을 하나씩 센 것 중 빈칸 표시가 든 것의 수 */
function pieces(s: ScrubSlide): { all: number; bad: number } {
  const sentences = s.body
    .split("\n")
    .flatMap((l) => l.split(/(?<=[.!?])\s+/))
    .filter((t) => t.trim());
  const items = [...sentences, ...s.points];
  return { all: items.length, bad: items.filter(hasPlaceholder).length };
}

/**
 * 카드 묶음에서 빈칸 표시를 지운다. 가운데 장은 제목에 빈칸 표시가 있거나, 설명 문장·항목의 절반 넘게 빈칸 표시였거나
 * (실제 세트: "혜택을 준비했어요" 장에 혜택이 없음), 지우고 나니 아무것도 없으면 통째로 뺀다.
 * 표지·마지막 장은 남기고 글만. 3장(표지 + 한 장 + 마지막)보다 적어지지는 않게.
 */
export function scrubSlides(slides: ScrubSlide[]): ScrubSlide[] {
  const out: { s: ScrubSlide; drop: boolean }[] = slides.map((s) => {
    const points = s.points.filter((p) => !hasPlaceholder(p));
    const body = scrubText(s.body);
    const changed = points.length !== s.points.length || body !== s.body;
    if (s.kind !== "content")
      return { s: { ...s, title: scrubTitle(s.title), body, points }, drop: false };
    const { all, bad } = pieces(s);
    const empty = changed && !body && !points.length;
    return { s: { ...s, body, points }, drop: hasPlaceholder(s.title) || bad * 2 > all || empty };
  });
  let room = out.length - 3;
  return out.filter((o) => !o.drop || room-- <= 0).map((o) => o.s);
}
