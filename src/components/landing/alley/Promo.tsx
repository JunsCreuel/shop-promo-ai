/**
 * PROMO 캐릭터 (주황 말풍선 + 눈 + 팔다리). 첫 화면 골목 이야기의 안내자. 납작한 한 가지 주황, 그림자 · 입체 없음.
 * 몸 = 사장님 앱 캐릭터(mobile/src/Mascots.tsx talk)를 더 둥글게: 0..100 x 0..84, 꼬리는 늘 왼쪽 아래.
 * 움직임은 alley.css (al-walk · al-wave · al-blink), 움직임 줄이기 설정이면 멈춤.
 */
const LIMB = { strokeWidth: 12, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

function Body() {
  return (
    <path
      d="M50 0C84 0 100 17 100 43C100 69 84 84 52 84C46 84 41 83.6 36 82.6L21 94.5C18.6 96.4 15.4 94.8 15.4 91.8L15.6 74C5 67 0 57 0 43C0 17 16 0 50 0Z"
      className="fill-brand-500"
    />
  );
}

function Eyes() {
  return (
    <g className="al-look">
      {[38, 63].map((x) => (
        <g key={x} transform={`translate(${x} 37)`}>
          <g className="al-blink">
            <rect x="-5" y="-9" width="10" height="18" rx="5" className="fill-ink" />
            <circle cx="-1" cy="-4" r="2.1" className="fill-white" />
          </g>
        </g>
      ))}
    </g>
  );
}

/** 다리 하나: 엉덩이 자리에서 흔들림. dir = 걷는 쪽 (-1 왼쪽 · 1 오른쪽) */
function Leg({ x, dir, lead }: { x: number; dir: 1 | -1; lead: boolean }) {
  return (
    <g transform={`translate(${x} 76)`}>
      <g className={lead ? "al-leg-lead" : "al-leg-back"} style={{ ["--dir" as string]: dir }}>
        <path d="M0 0V36" className="stroke-brand-500" {...LIMB} />
        <path d="M-7.5 34a7.5 7.5 0 0 1 15 0v3h6a9 9 0 0 1 9 9v1.5h-30z" transform={dir < 0 ? "scale(-1 1)" : undefined} className="fill-ink" />
      </g>
    </g>
  );
}

/** 흔드는 왼팔 (어깨에서 흔들림) */
function WaveArm({ x = 6, y = 54 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="al-wave">
        <path d="M4 2C-8 6-17 2-21-10" className="stroke-brand-500" {...LIMB} />
        <ellipse cx="-23" cy="-17" rx="9" ry="11.5" transform="rotate(-14 -23 -17)" className="fill-brand-500" />
        <path d="M-17-9l5-5" className="stroke-brand-500" {...LIMB} strokeWidth={7} />
      </g>
    </g>
  );
}

/** 걷는 모습: 한 손은 흔들고 한 팔에 둘둘 만 포스터 */
export function PromoWalk({ className = "", dir = -1 }: { className?: string; dir?: 1 | -1 }) {
  return (
    <svg viewBox="-34 -4 168 134" className={className} aria-hidden overflow="visible">
      <ellipse cx="52" cy="122" rx="62" ry="4.5" className="fill-ink" />
      <g className="al-bob">
        <Leg x={52 - dir * 12} dir={dir} lead={false} />
        <Leg x={52 + dir * 12} dir={dir} lead />
        <WaveArm />
        <Body />
        <Eyes />
        <g transform="rotate(-16 92 64)">
          <rect x="68" y="55" width="48" height="18" className="fill-white" />
          <ellipse cx="116" cy="64" rx="5" ry="9" className="fill-white" />
          <ellipse cx="68" cy="64" rx="5" ry="9" className="fill-white stroke-ink" strokeWidth="2.4" />
          <path d="M67 60q3 4 0 8" className="stroke-ink" fill="none" strokeWidth="2" strokeLinecap="round" />
          <path d="M68 55h48M68 73h48" className="stroke-ink" strokeWidth="2.4" />
        </g>
        <path d="M95 44C112 50 112 72 94 73" className="stroke-brand-500" {...LIMB} />
        <circle cx="92" cy="73" r="8.5" className="fill-brand-500" />
      </g>
    </svg>
  );
}

/** 무언가의 뒤에서 올라온 모습: 아래는 보이지 않고 두 손을 턱에 걸침. 턱 = 그림 맨 아래에서 손 두께의 절반 위 */
export function PromoLedge({ className = "", wave = false, hands = true }: { className?: string; wave?: boolean; hands?: boolean }) {
  return (
    <svg viewBox="-34 -4 168 74" className={className} aria-hidden>
      <g className="al-rise">
        <Body />
        <Eyes />
      </g>
      {wave && <WaveArm x={2} y={52} />}
      {hands && !wave && <rect x="-2" y="55" width="26" height="14" rx="7" className="fill-brand-500 stroke-brand-600" strokeWidth="1" />}
      {hands && <rect x="76" y="55" width="26" height="14" rx="7" className="fill-brand-500 stroke-brand-600" strokeWidth="1" />}
    </svg>
  );
}

/** 얼굴 크게 (화면 밖으로 잘리는 칸에 씀) */
export function PromoFace({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 97" className={className} aria-hidden>
      <Body />
      <Eyes />
    </svg>
  );
}

/** 종이를 쥔 손 하나 */
export function PromoHand({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 18" className={className} aria-hidden>
      <rect x="1" y="1" width="28" height="16" rx="8" className="fill-brand-500 stroke-brand-600" strokeWidth="1" />
    </svg>
  );
}

/** 상담 책상 위 컵 (납작한 흰 컵) */
export function Mug({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" className={className} aria-hidden>
      <path d="M44 14h7a11 11 0 0 1 0 24h-7" fill="none" strokeWidth="5" className="stroke-faint" />
      <path d="M4 4h42v38a12 12 0 0 1-12 12H16A12 12 0 0 1 4 42z" className="fill-white stroke-faint" strokeWidth="1.6" />
    </svg>
  );
}
