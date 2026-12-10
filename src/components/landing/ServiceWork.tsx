/** 관리 서비스가 해 드리는 일 (첫 화면 · 관리 서비스 화면이 같이 씀) */
const WORK = [
  ["매장 홍보물", "포스터 · 이벤트 안내"],
  ["인스타그램", "게시물 기획과 제작"],
  ["네이버 플레이스", "소식 · 사진 · 메뉴 정리"],
  ["월간 리포트", "이번 달 한 일과 반응"],
] as const;

/** limit = 앞에서 몇 줄만 (지금 코드로 하는 일만 보일 때) */
export function ServiceWork({ className = "", limit }: { className?: string; limit?: number }) {
  return (
    <ul className={`grid grid-cols-2 gap-2.5 md:gap-4 ${className}`}>
      {WORK.slice(0, limit).map(([title, sub]) => (
        <li key={title} className="rounded-card border border-line-soft p-4 md:p-6">
          <p className="text-base font-bold md:text-lg">{title}</p>
          <p className="mt-1 break-keep text-sm text-body md:text-base">{sub}</p>
        </li>
      ))}
    </ul>
  );
}
