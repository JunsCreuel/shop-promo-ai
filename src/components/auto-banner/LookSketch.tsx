import type { CustomerLook } from "./fullEngine";

/**
 * 레퍼런스 그림이 아직 없는 디자인의 짜임 그림 (가는 선, 주문서 "오픈 예정" 그림과 같은 방식).
 * 2026-11-20 새 디자인(풀 사진·컬러 블록·미니멀)을 만들었지만 그날 그림 시험 횟수를 다 써 실제 결과를 못 그렸다 → 배포 뒤 실제 결과로 바꾼다.
 */
export function LookSketch({ look }: { look: CustomerLook }) {
  const line = "stroke-current text-faint";
  return (
    <span className="flex aspect-[4/5] w-full items-center justify-center bg-subtle" aria-hidden>
      <svg viewBox="0 0 80 100" className="h-[82%] w-auto" fill="none" strokeWidth="1.4">
        <rect x="2" y="2" width="76" height="96" rx="2" className={line} />
        {look === "bleed" && (
          <>
            {/* 사진이 화면 가득: 탁자 선 · 접시 · 위쪽 글 */}
            <path d="M2 62h76" className={line} />
            <ellipse cx="40" cy="70" rx="22" ry="8" className={line} />
            <path d="M24 66c4-10 28-10 32 0" className={line} />
            <path d="M14 14h22M14 21h40M14 27h30M14 33h18" className={line} strokeWidth="2" />
          </>
        )}
        {look === "block" && (
          <>
            {/* 큰 원 + 원 밖으로 튀어나온 상품 · 왼쪽 위 굵은 제목 */}
            <circle cx="46" cy="62" r="22" className={line} />
            <path d="M40 36h14l-2 50H42z" className={line} />
            <path d="M10 12h34M10 20h28" className={line} strokeWidth="4" />
            <rect x="10" y="86" width="20" height="6" rx="3" className={line} />
          </>
        )}
        {look === "minimal" && (
          <>
            {/* 넓은 여백 · 가운데 작은 상품 · 가는 줄 */}
            <rect x="32" y="22" width="16" height="20" rx="2" className={line} />
            <path d="M30 56h20" className={line} />
            <path d="M34 62h12M36 67h8" className={line} />
            <path d="M36 88h8" className={line} />
          </>
        )}
        {(look === "studio" || look === "free" || look === "now" || look === "real") && <path d="M20 30h40M20 38h28" className={line} />}
      </svg>
    </span>
  );
}
