/**
 * 내 디자인 하나를 다시 여는 주소 (종류마다 다른 화면).
 * 서버 화면(/designs)과 브라우저 화면(최근 작업)이 같이 쓰므로 "use client" 파일에 두지 않는다
 * (서버에서 브라우저 전용 파일의 함수를 부르면 화면 전체가 깨진다).
 */
export const designHref = (d: { id: string; mode: string }) =>
  d.mode === "editor" ? `/banner?d=${d.id}` : d.mode === "cards" ? `/create/cards?d=${d.id}` : d.mode === "blog" ? `/create/blog?d=${d.id}` : `/create?d=${d.id}`;
