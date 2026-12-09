/** 관리 서비스가 해 드리는 일 (첫 화면 · 관리 서비스 화면이 같이 씀) */
const WORK = [
  ["매장 홍보물", "포스터 · 메뉴판 · 이벤트 안내"],
  ["인스타그램", "게시물 기획과 제작"],
  ["네이버 플레이스", "소식 · 사진 · 메뉴 정리"],
  ["월간 리포트", "이번 달 한 일과 반응"],
] as const;

export function ServiceWork({ className = "" }: { className?: string }) {
  return (
    <ul className={`grid gap-3 sm:grid-cols-2 ${className}`}>
      {WORK.map(([title, sub]) => (
        <li key={title} className="rounded-card border border-line-soft p-5">
          <p className="text-lg font-bold">{title}</p>
          <p className="mt-1 text-base text-body">{sub}</p>
        </li>
      ))}
    </ul>
  );
}
