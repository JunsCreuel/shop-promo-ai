/**
 * 내 디자인 하나를 다시 여는 주소 — 종류와 상관없이 디자인 화면 /designs/{id} 하나 (P-016 구조 3, 2026-11-28 대표 승인).
 * 예전엔 mode 로 결과 화면·수정 화면이 갈려 "어떤 건 수정 화면, 어떤 건 결과 화면"으로 열렸다. 카드뉴스·블로그 글(손님에게 닫힘)만 예전 화면.
 * 서버 화면(/designs)과 브라우저 화면(최근 작업)이 같이 쓰므로 "use client" 파일에 두지 않는다
 * (서버에서 브라우저 전용 파일의 함수를 부르면 화면 전체가 깨진다).
 */
export const designHref = (d: { id: string; mode: string }) =>
  d.mode === "cards"
    ? `/create/cards?d=${d.id}`
    : d.mode === "blog"
      ? `/create/blog?d=${d.id}`
      : `/designs/${d.id}`;
