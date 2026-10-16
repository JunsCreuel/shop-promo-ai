import type { PromptShopData, ServerCheckFinding, ServerCheckKind } from "@/lib/ai/types";
import {
  findAvoidWord,
  findBannedClaim,
  findBenefitSizeWord,
  findCompensation,
  findOfferWord,
  findPriceLevel,
  findUnconditionalOffer,
} from "./claims";
import { countEmoji, countExclamations, flattenNewlines, hasMarkdown, hasNewline, tidySpaces } from "./format";
import { findContact, findPlaceholder } from "./leaks";
import { findDigitViolation, findNumberWord, shopAllowsOneToOne, type NumberCheckContext } from "./numbers";
import { findRegionGuess, findRouteMismatch } from "./region";
import { graphemeLength } from "./text";

/**
 * 문구 하나에 공통 코드 검사를 한다 (engine-prompts.md "서버 코드 검사 목록").
 * 검사는 손님에게 보이는 경로(copyPaths)에만 한다. 작업별 규칙(CopyRules)은 checks/tasks 가 정한다.
 *
 * 결과: action "remove" 가 하나라도 있으면 그 후보는 탈락. "warn" 은 저장하되 경고(P9 로 넘김).
 */

/** "(확인 필요)" 표시 */
export const NEEDS_CHECK = "(확인 필요)";

/** 설정 오류 (예: offerAllowed 값이 없음). 그 호출은 저장하지 않는다. */
export class CheckConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckConfigError";
  }
}

/** 가게마다 한 번 만드는 검사 재료 */
export interface CheckShopContext {
  data: PromptShopData;
  numbers: NumberCheckContext;
  /** 금지어 검사에서 예외인 이름 (메뉴명, 상호, 지역 이름 — 그대로 써야 하는 고유명사) */
  exemptNames: string[];
  /** 재촉 표현(선착순 등)의 근거가 되는 이벤트 데이터 글 */
  urgencyBasis: string;
}

export function makeCheckContext(data: PromptShopData, options: { extraAllowedNumberTerms?: string[] } = {}): CheckShopContext {
  return {
    data,
    numbers: {
      allowedTerms: [
        data.name,
        ...data.menus.map((m) => m.name),
        data.region.neighborhood,
        data.region.station,
        data.region.stationExit,
        ...data.region.searchNames,
        ...(options.extraAllowedNumberTerms ?? []),
      ].filter(Boolean),
      allowOneToOne: shopAllowsOneToOne(data),
    },
    exemptNames: [
      data.name,
      ...data.menus.map((m) => m.name),
      data.region.neighborhood,
      data.region.station,
      data.region.stationExit,
      ...data.region.searchNames,
    ].filter(Boolean),
    urgencyBasis: data.events.map((e) => [e.title, e.benefitText, e.conditions, e.target].join(" ")).join(" "),
  };
}

export interface CopyRules {
  /** 문구 위치. 예: "hero.headline[0]" */
  path: string;
  /** 최대 글자 수 (그래핌). 없으면 글자 수 검사 안 함 */
  maxChars?: number;
  /** 최소 글자 수 (P4 body 등) */
  minChars?: number;
  /** 이 칸에 혜택 단어를 써도 되는지. undefined 면 설정 오류 */
  offerAllowed: boolean | undefined;
  /** 줄바꿈 허용 (P4 body, P5 본문, P8 카톡) */
  allowNewlines?: boolean;
  /** 이모지 허용 (P4 light 의 hook·body 만. 개수는 작업 검사가 센다) */
  allowEmoji?: boolean;
  /** "(확인 필요)": allowWhole = 칸 전체가 "(확인 필요)"면 통과(랜딩), forbid = 쓰면 탈락 */
  needsCheck: "allowWhole" | "forbid";
  /** 숫자·자리표시자 검사를 뺄지 (P3-1 조건 줄: 숫자 대조로 대신함) */
  skipNumberAndPlaceholder?: boolean;
  /** 예약 경로 이름 검사 (예약을 안내하는 글) */
  bookingRoute?: boolean;
  /** 혜택 크기 단어(무료·반값·퍼센트): 배너는 remove, 그 밖은 warn */
  benefitSize?: "remove" | "warn";
  /** P10 보상·대가 표현 검사 */
  compensation?: boolean;
}

export interface CopyCheckResult {
  /** 정리한 문구 (앞뒤 공백, 허용되지 않은 줄바꿈 정리) */
  text: string;
  findings: ServerCheckFinding[];
  /** 탈락인지 (remove 가 하나라도 있음) */
  rejected: boolean;
  /** 칸 전체가 "(확인 필요)" */
  needsCheck: boolean;
}

export function checkCopy(raw: string, ctx: CheckShopContext, rules: CopyRules): CopyCheckResult {
  if (rules.offerAllowed === undefined) {
    throw new CheckConfigError(`[checks] ${rules.path} 의 offerAllowed 설정이 없어요.`);
  }
  const findings: ServerCheckFinding[] = [];
  let text = tidySpaces(raw ?? "");
  const add = (kind: ServerCheckKind, action: "remove" | "warn", reason: string) =>
    findings.push({ path: rules.path, kind, action, text, reason });

  // 줄바꿈: 허용되지 않은 칸은 공백으로 정리한다 (후보는 남김)
  if (!rules.allowNewlines && hasNewline(text)) {
    text = flattenNewlines(text);
    add("format", "warn", "줄바꿈을 넣을 수 없는 칸이라 한 줄로 정리했어요.");
  }

  if (text.length === 0) {
    add("count", "remove", "비어 있는 문구예요.");
    return { text, findings, rejected: true, needsCheck: false };
  }

  // "(확인 필요)"
  const isWholeNeedsCheck = text === NEEDS_CHECK;
  if (text.includes("확인 필요") || text.includes("확인필요")) {
    if (rules.needsCheck === "forbid") {
      add("needsCheck", "remove", "이 글에는 \"(확인 필요)\"를 쓸 수 없어요. 데이터로 확인되는 내용만 써야 해요.");
    } else if (!isWholeNeedsCheck) {
      add("needsCheck", "remove", "\"(확인 필요)\"는 문장 중간이 아니라 칸 전체로만 써야 해요.");
    }
  }
  if (isWholeNeedsCheck && rules.needsCheck === "allowWhole") {
    return { text, findings, rejected: findings.some((f) => f.action === "remove"), needsCheck: true };
  }

  // 글자 수
  const length = graphemeLength(text);
  if (rules.maxChars !== undefined && length > rules.maxChars) {
    add("length", "remove", `글자 수가 ${rules.maxChars}자를 넘어요 (${length}자).`);
  }
  if (rules.minChars !== undefined && length < rules.minChars) {
    add("length", "remove", `글이 너무 짧아요 (${length}자, ${rules.minChars}자 이상).`);
  }

  // 숫자
  if (!rules.skipNumberAndPlaceholder) {
    const digit = findDigitViolation(text, ctx.numbers);
    if (digit) add("number", "remove", `숫자가 들어 있어요(${digit}). 가격·할인율·시간 같은 숫자는 템플릿이 데이터로 보여 줘요.`);
  }
  const numberWord = findNumberWord(text);
  if (numberWord) add("numberWord", "warn", `숫자를 글로 풀어 쓴 표현이 있어요(${numberWord}). 공개 전에 확인해 주세요.`);

  // 가격 수준·비교
  const price = findPriceLevel(text, ctx.exemptNames);
  if (price) add("priceLevel", "remove", `${price.label}이에요(${price.term}).`);

  // 금지어 (avoidWords)
  const avoid = findAvoidWord(text, ctx.data.avoidWords);
  if (avoid) add("avoidWord", "remove", `원장님이 쓰지 않기로 한 말이 들어 있어요(${avoid}).`);

  // 의료·효과 단정·최상급
  const banned = findBannedClaim(text, ctx.exemptNames);
  if (banned) add("bannedClaim", "remove", `${banned.label}이 들어 있어요(${banned.term}).`);

  // 조건 없는 혜택, offerAllowed 가 false 인 칸의 혜택 단어
  const unconditional = findUnconditionalOffer(text, ctx.urgencyBasis);
  if (unconditional) add("unconditionalOffer", "remove", `${unconditional.label}이 들어 있어요(${unconditional.term}).`);
  if (!rules.offerAllowed) {
    const offer = findOfferWord(text, ctx.exemptNames);
    if (offer) add("unconditionalOffer", "remove", `이 칸 옆에는 이벤트 조건이 보이지 않아서 혜택 표현을 쓸 수 없어요(${offer.term}).`);
  } else {
    const size = findBenefitSizeWord(text, ctx.exemptNames);
    if (size) {
      add("numberWord", rules.benefitSize ?? "warn", `혜택 크기를 뜻하는 말이 있어요(${size.term}). 혜택은 템플릿이 데이터로 보여 줘요.`);
    }
  }
  if (rules.compensation) {
    const comp = findCompensation(text);
    if (comp) add("unconditionalOffer", "remove", `답글에서 ${comp.label}을 쓸 수 없어요(${comp.term}).`);
  }

  // 지역·경로 짐작
  const region = findRegionGuess(text, ctx.data.region);
  if (region) add("regionGuess", "warn", `가게 정보에 없는 지역 이름이 있어요(${region}). 공개 전에 확인해 주세요.`);
  if (rules.bookingRoute) {
    const route = findRouteMismatch(text, ctx.data.booking.channel);
    if (route) add("bookingRoute", "remove", `가게 예약 경로와 다른 경로 이름이 있어요(${route}).`);
  }

  // 자리표시자·누출, 연락처·링크
  if (!rules.skipNumberAndPlaceholder) {
    const placeholder = findPlaceholder(text);
    if (placeholder) add("placeholder", "remove", `글에 남으면 안 되는 표시가 있어요(${placeholder}).`);
  }
  const contact = findContact(text);
  if (contact) add("contact", "remove", `연락처나 링크(${contact})는 문구에 넣지 않아요. 서버가 데이터로 붙여요.`);

  // 형식
  if (!rules.allowEmoji && countEmoji(text) > 0) add("format", "remove", "이 칸에는 이모지를 쓸 수 없어요.");
  if (hasMarkdown(text)) add("format", "remove", "마크다운 기호(*, #, 목록 기호)는 쓸 수 없어요.");
  if (countExclamations(text) > 1) add("format", "warn", "느낌표는 한 문구에 하나까지 권해요.");

  return { text, findings, rejected: findings.some((f) => f.action === "remove"), needsCheck: false };
}

/** 원장님께 보여 줄 경고 한 줄. 예: "hero.subcopy[1]: 가게 정보에 없는 지역 이름이 있어요(서면역)." */
export function warningLine(finding: ServerCheckFinding): string {
  return `${finding.path}: ${finding.reason}`;
}
