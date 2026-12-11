/** 큰 제목 끝 주황 세로 막대 (DESIGN.md 주황 예외 — 공개 화면 큰 제목 · 만들기 첫 질문에 하나씩) */
export function TitleBar() {
  return (
    <span
      aria-hidden
      className="ml-2 inline-block h-[0.85em] w-[3px] translate-y-[0.08em] bg-brand-500 md:w-1"
    />
  );
}
