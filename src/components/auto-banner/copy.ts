import type { AutoOptions, MenuItem, Purpose, ShopInput, Tone } from "./options";

/**
 * 배너에 들어갈 글 (1단계: 규칙으로 고름, 2단계에서 Claude 가 대신 쓴다).
 * 가격·기간·혜택은 원장님이 넣은 값을 그대로 쓴다 (지어내지 않는다).
 */
export type Content = {
  label: string;
  title: string;
  sub?: string;
  offer?: string;
  menus?: MenuItem[];
  period?: string;
  /** 가게 장점·안내 (AI 가 사장님 글에서 뽑음) */
  points?: string[];
  /** 주소 (맨 아래 작은 줄) */
  address?: string;
  /** 가게 이름·전화 (트렌디 배치는 따로 크게 쓴다) */
  name?: string;
  phone?: string;
  footer: string;
};

function season(month: number): string {
  if (month >= 3 && month <= 5) return "봄";
  if (month >= 6 && month <= 8) return "여름";
  if (month >= 9 && month <= 11) return "가을";
  return "겨울";
}

const LABELS: Record<Purpose, string> = {
  open: "GRAND OPEN",
  event: "SPECIAL EVENT",
  welcome: "WELCOME",
  price: "PRICE LIST",
  holiday: "NOTICE",
  membership: "MEMBERSHIP",
};

/** 용도 × 말투별 제목 후보. {name} 은 가게 이름, {season} 은 지금 계절 */
const TITLES: Record<Purpose, Record<Tone, string[]>> = {
  open: {
    polite: ["{name}\n새롭게 문을 엽니다", "정성을 담아\n오픈합니다"],
    friendly: ["드디어\n문 열었어요!", "{name}\n오픈했어요"],
    bold: ["GRAND\nOPEN", "오픈!"],
  },
  event: {
    polite: ["{season} 맞이\n특별 관리 이벤트", "고객님께 드리는\n특별한 혜택"],
    friendly: ["이번 달만!\n특별 이벤트", "놓치면 아쉬운\n{season} 이벤트"],
    bold: ["{season} EVENT", "지금 이 혜택"],
  },
  welcome: {
    polite: ["처음 오신 고객님께\n드리는 혜택", "첫 방문을\n환영합니다"],
    friendly: ["처음 오셨나요?\n반가워요", "첫 방문이면\n이 혜택 드려요"],
    bold: ["첫 방문\n특가", "WELCOME\n혜택"],
  },
  price: {
    polite: ["관리 메뉴 안내", "{name}\n관리 메뉴"],
    friendly: ["우리 가게\n관리 메뉴", "이런 관리를 해요"],
    bold: ["MENU", "PRICE"],
  },
  holiday: {
    polite: ["휴무 안내", "임시 휴무 안내"],
    friendly: ["잠시 쉬어가요", "며칠 쉬고 올게요"],
    bold: ["휴무", "CLOSED"],
  },
  membership: {
    polite: ["회원권 안내", "{name}\n회원권"],
    friendly: ["회원이 되면\n더 좋아요", "꾸준히 관리하면\n더 예뻐져요"],
    bold: ["MEMBERSHIP", "회원 특가"],
  },
};

const SUBS: Partial<Record<Purpose, Record<Tone, string>>> = {
  open: {
    polite: "편안한 관리로 찾아뵙겠습니다",
    friendly: "편하게 놀러 오세요",
    bold: "지금 바로 만나 보세요",
  },
  event: {
    polite: "기간 한정으로 준비했습니다",
    friendly: "이 기회 놓치지 마세요",
    bold: "기간 한정",
  },
  welcome: {
    polite: "첫 방문 고객님께만 드립니다",
    friendly: "처음 오시면 꼭 챙겨 드려요",
    bold: "첫 방문 한정",
  },
  holiday: {
    polite: "이용에 참고 부탁드립니다",
    friendly: "더 좋은 모습으로 돌아올게요",
    bold: "예약은 미리 해 주세요",
  },
  membership: {
    polite: "꾸준한 관리를 위한 혜택",
    friendly: "자주 오실수록 더 이득이에요",
    bold: "더 자주, 더 저렴하게",
  },
};

/** 70000 → 70,000원. 이미 "원"이 있거나 숫자가 아니면 그대로 */
export function formatPrice(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  if (/^\d[\d,]*$/.test(t)) return `${Number(t.replace(/,/g, "")).toLocaleString("ko-KR")}원`;
  return t;
}

/** AI 담당자가 쓴 문구 (있으면 규칙 문구 대신 쓴다) */
export type AiCopy = {
  label: string;
  titles: string[];
  subs: string[];
  points?: string[];
  /** 사장님이 직접 넣은 문구 (brief.ts ownCopy): 비운 머리글·부제·특징을 규칙 문구·AI 문구로 채우지 않는다 */
  own?: boolean;
  /** 새 엔진 포스터 머리글 (한국어, 분석 AI) · 매거진 커버 배경 큰 글자 (영어 한 단어) — 2026-11-19 */
  tag?: string;
  word?: string;
};

/** variant = 제목 후보 번호, subVariant = 부제 후보 번호 (결과 화면에서 사장님이 따로 고른다) */
export function buildContent(
  shop: ShopInput,
  opt: AutoOptions,
  variant: number,
  now = new Date(),
  ai: AiCopy | null = null,
  address = "",
  subVariant = variant,
): Content {
  const name = shop.name.trim() || "우리 가게";
  const aiTitles = ai?.titles.map((t) => t.trim()).filter(Boolean) ?? [];
  const titles = aiTitles.length ? aiTitles : TITLES[opt.purpose][opt.tone];
  const title = titles[variant % titles.length]
    .replace(/\\n/g, "\n")
    .replaceAll("{name}", name)
    .replaceAll("{season}", season(now.getMonth() + 1));
  const menus = shop.menus
    .filter((m) => m.name.trim())
    .map((m) => ({ name: m.name.trim(), price: formatPrice(m.price) }));
  const footer = [name, shop.phone.trim()].filter(Boolean).join("  ·  ");
  const intro = shop.intro.trim();
  const aiSubs = ai?.subs.map((t) => t.trim()).filter(Boolean) ?? [];
  // 직접 넣기면 부제는 사장님이 적은 것만 (AI 가 찾은 가게 소개·규칙 부제로 채우지 않음)
  const sub = ai?.own
    ? aiSubs[0]
    : intro || (aiSubs.length ? aiSubs[subVariant % aiSubs.length] : SUBS[opt.purpose]?.[opt.tone]);

  const c: Content = {
    label: ai?.own ? ai.label.trim() : ai?.label.trim() || LABELS[opt.purpose],
    title,
    footer,
    name,
    phone: shop.phone.trim() || undefined,
  };
  // 사장님이 적은 정보는 용도와 상관없이 다 넣는다 (두세 줄만 남는 배너 방지)
  const points = (ai?.points ?? [])
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (points.length) c.points = points;
  if (address.trim()) c.address = address.trim();
  switch (opt.purpose) {
    case "price":
    case "membership":
      c.menus = menus.length
        ? menus
        : [
            { name: "메뉴 이름", price: "가격" },
            { name: "메뉴 이름", price: "가격" },
            { name: "메뉴 이름", price: "가격" },
          ];
      if (opt.purpose === "membership") c.sub = sub;
      if (shop.benefit.trim()) c.offer = shop.benefit.trim();
      break;
    case "holiday":
      c.offer = shop.period.trim() ? `${shop.period.trim()} 휴무` : "휴무 기간을 적어 주세요";
      c.sub = sub;
      break;
    default:
      c.sub = sub;
      c.offer =
        shop.benefit.trim() || (opt.purpose === "open" ? "오픈 기념 혜택" : "혜택을 적어 주세요");
      if (shop.period.trim()) c.period = shop.period.trim();
      if (menus.length) c.menus = menus.slice(0, 6);
  }
  return c;
}
