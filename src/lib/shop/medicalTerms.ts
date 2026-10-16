/**
 * 입력 단계 안내: 의료로 오해될 말·의료 기기 이름 찾기 (순수 함수, 화면에서 씀).
 *
 * engine-prompts.md "보안과 데이터 갱신 > 입력 단계 안내":
 *   메뉴명이나 소개에 의료 표현이나 의료 기기 이름(치료, 시술, 고주파 등)이 있으면
 *   저장할 때 원장님께 바꿀 말을 제안한다. (AI 문구는 메뉴명을 원문 그대로 쓰기 때문)
 *
 * 목록은 P0 "피부·관리 표현"의 쓰지 않는 말 + 의료 시술·기기 이름에서 가져왔다.
 * src/lib/checks 의 BANNED_CLAIMS(모듈 A)와 같은 뿌리이지만, 여기는 "바꿀 말 제안"이 붙은 입력 안내용이다.
 * 막지는 않는다 — 원장님이 "그대로 저장"을 고를 수 있다.
 */

export interface MedicalTerm {
  /** 찾을 말 (띄어쓰기는 있어도 없어도 찾는다) */
  term: string;
  /** 바꿔 쓸 말. null 이면 "빼 주세요" */
  replacement: string | null;
  /** 원장님께 보여 줄 이유 (짧게) */
  reason: string;
}

const MEDICAL = "의료 행위로 오해될 수 있어요.";
const DEVICE = "의료 기기·시술 이름이라 피부관리실 홍보에 쓰기 어려워요.";
const PROMISE = "효과를 약속하는 말로 보일 수 있어요.";
const SUPERLATIVE = "근거를 보여 주기 어려운 최상급 표현이에요.";

export const MEDICAL_TERMS: readonly MedicalTerm[] = [
  // 의료 행위로 오해되는 말 → 바꿔 쓰기 (P0 "바꿔 쓰기" 목록)
  { term: "치료", replacement: "케어", reason: MEDICAL },
  { term: "시술", replacement: "관리", reason: MEDICAL },
  { term: "진단", replacement: "피부 상태 확인", reason: MEDICAL },
  { term: "처방", replacement: "맞춤 관리", reason: MEDICAL },
  { term: "진료", replacement: "상담", reason: MEDICAL },
  { term: "완치", replacement: null, reason: MEDICAL },
  { term: "의학적", replacement: null, reason: MEDICAL },
  { term: "임상", replacement: null, reason: MEDICAL },
  { term: "재생", replacement: null, reason: PROMISE },
  { term: "부작용 없", replacement: null, reason: PROMISE },
  { term: "즉각 효과", replacement: null, reason: PROMISE },
  { term: "효과 보장", replacement: null, reason: PROMISE },
  { term: "리프팅 효과", replacement: null, reason: PROMISE },
  { term: "모공 축소", replacement: "모공 관리", reason: PROMISE },
  { term: "미백", replacement: "톤 관리", reason: PROMISE },
  { term: "주름 개선", replacement: "탄력 관리", reason: PROMISE },
  { term: "주름 제거", replacement: "탄력 관리", reason: PROMISE },
  { term: "기미 제거", replacement: "톤 관리", reason: PROMISE },
  { term: "여드름 치료", replacement: "트러블 피부 관리", reason: MEDICAL },
  { term: "흉터 제거", replacement: null, reason: PROMISE },
  // "동안"만 찾으면 "관리하는 동안"(~하는 사이)까지 걸려서, 외모를 말하는 꼴만 찾는다.
  { term: "동안 피부", replacement: null, reason: PROMISE },
  { term: "동안 얼굴", replacement: null, reason: PROMISE },
  { term: "동안 관리", replacement: null, reason: PROMISE },
  { term: "동안 효과", replacement: null, reason: PROMISE },
  { term: "피부 나이", replacement: null, reason: PROMISE },
  { term: "브이라인", replacement: null, reason: PROMISE },
  { term: "V라인", replacement: null, reason: PROMISE },
  { term: "얼굴이 작아", replacement: null, reason: PROMISE },
  { term: "붓기 제거", replacement: "가볍게 풀어 주는 느낌", reason: PROMISE },
  { term: "붓기 쏙", replacement: "가볍게 풀어 주는 느낌", reason: PROMISE },
  { term: "붓기 빠", replacement: "가볍게 풀어 주는 느낌", reason: PROMISE },
  { term: "노폐물", replacement: null, reason: PROMISE },
  { term: "독소", replacement: null, reason: PROMISE },
  { term: "디톡스", replacement: null, reason: PROMISE },
  { term: "셀룰라이트", replacement: null, reason: PROMISE },
  { term: "지방 분해", replacement: null, reason: PROMISE },
  { term: "살 빠", replacement: null, reason: PROMISE },
  { term: "체형 교정", replacement: "바디 관리", reason: PROMISE },
  { term: "골반 교정", replacement: "바디 관리", reason: PROMISE },
  { term: "비대칭 교정", replacement: null, reason: PROMISE },
  { term: "면역", replacement: null, reason: PROMISE },
  { term: "혈액순환 개선", replacement: "편안하게 풀어 주는", reason: PROMISE },
  // 의료 시술 비교·기기 이름 (P0: "가게 데이터에 있어도 쓰지 않는다")
  { term: "레이저", replacement: null, reason: DEVICE },
  { term: "고주파", replacement: null, reason: DEVICE },
  { term: "초음파", replacement: null, reason: DEVICE },
  { term: "하이푸", replacement: null, reason: DEVICE },
  { term: "MTS", replacement: null, reason: DEVICE },
  { term: "니들", replacement: null, reason: DEVICE },
  { term: "주사", replacement: null, reason: DEVICE },
  { term: "필러", replacement: null, reason: DEVICE },
  { term: "보톡스", replacement: null, reason: DEVICE },
  { term: "시술 없이", replacement: null, reason: DEVICE },
  { term: "병원 대신", replacement: null, reason: DEVICE },
  // 최상급
  { term: "최고", replacement: null, reason: SUPERLATIVE },
  { term: "최초", replacement: null, reason: SUPERLATIVE },
  { term: "유일", replacement: null, reason: SUPERLATIVE },
  { term: "1위", replacement: null, reason: SUPERLATIVE },
];

export interface MedicalTermFinding {
  term: string;
  /** 글 안에 실제로 적힌 모양 (예: "붓기제거") */
  matched: string;
  replacement: string | null;
  reason: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "붓기 제거" → /붓기\s*제거/gi (띄어쓰기를 해도 안 해도 찾는다) */
function termPattern(term: string): RegExp {
  const parts = term.split(/\s+/).map(escapeRegExp);
  return new RegExp(parts.join("\\s*"), "gi");
}

const PATTERNS = MEDICAL_TERMS.map((t) => ({ ...t, pattern: termPattern(t.term) }));

/**
 * 글 안의 의료·효과 단정 표현을 찾는다. 같은 말은 한 번만.
 * 긴 말이 짧은 말을 품고 있으면(예: "여드름 치료" ⊃ "치료") 긴 말만 남긴다.
 */
export function findMedicalTerms(text: string): MedicalTermFinding[] {
  if (!text) return [];
  const found: Array<MedicalTermFinding & { start: number; end: number }> = [];
  for (const t of PATTERNS) {
    t.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = t.pattern.exec(text)) !== null) {
      found.push({ term: t.term, matched: match[0], replacement: t.replacement, reason: t.reason, start: match.index, end: match.index + match[0].length });
      if (match[0].length === 0) t.pattern.lastIndex++;
    }
  }
  // 다른 찾은 말 안에 들어 있는 짧은 말은 뺀다.
  const kept = found.filter(
    (f) => !found.some((g) => g !== f && g.start <= f.start && g.end >= f.end && g.end - g.start > f.end - f.start),
  );
  const seen = new Set<string>();
  const out: MedicalTermFinding[] = [];
  for (const f of kept.sort((a, b) => a.start - b.start)) {
    if (seen.has(f.term)) continue;
    seen.add(f.term);
    out.push({ term: f.term, matched: f.matched, replacement: f.replacement, reason: f.reason });
  }
  return out;
}

/** 찾은 말을 바꿀 말로 바꾼다 (바꿀 말이 없는 항목은 그대로). */
export function replaceMedicalTerm(text: string, finding: MedicalTermFinding): string {
  if (finding.replacement === null) return text;
  return text.replace(termPattern(finding.term), finding.replacement);
}
