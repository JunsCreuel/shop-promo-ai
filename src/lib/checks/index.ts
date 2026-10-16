/**
 * 서버 코드 검사 (모듈 A). 순수 함수라 다른 모듈도 쓸 수 있다.
 * 예: 원장님이 직접 고친 문구를 저장하기 전에 checkCopy 로 확인, P3-1 제안을 저장하기 전에 checkConditionsShort 로 다시 확인.
 * 기준: docs/design/engine-prompts.md "서버 코드 검사 목록"
 */
export { checkCopy, makeCheckContext, NEEDS_CHECK, CheckConfigError, warningLine, type CheckShopContext, type CopyRules, type CopyCheckResult } from "./copy";
export { landingRules, bannerRules } from "./tasks/landing";
export { checkConditionsShort } from "./tasks/banner";
export { scrubReviewText } from "./tasks/review";
export { graphemeLength, normalizeForCompare, stripControlChars } from "./text";
