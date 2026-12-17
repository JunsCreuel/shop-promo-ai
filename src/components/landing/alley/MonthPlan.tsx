import { PromoHand, PromoLedge } from "./Promo";

/** 한 달 홍보 계획 예시 (카페). 날짜 칸 하나에 붙는 쪽지, span = 차지하는 칸 수 */
const PLAN = [
  { day: 1, label: "새해 인사", span: 2 },
  { day: 13, label: "신메뉴 출시", span: 2 },
  { day: 25, label: "설 선물 세트", span: 2 },
];
/** 2027년 1월: 금요일에 시작, 31일까지 */
const MONTH = { name: "1월", blanks: 5, days: 31 };

/** 벽걸이 달력 뒤에서 캐릭터가 내다보는 그림. 크기는 모두 em (바깥에서 글자 크기로 조절) */
export function MonthPlan({ className = "" }: { className?: string }) {
  return (
    <div className={className} role="img" aria-label={`${MONTH.name} 홍보 달력: ${PLAN.map((p) => `${p.day}일 ${p.label}`).join(", ")}`}>
      <div className="relative ml-auto mr-[6%] w-[46%]">
        <PromoLedge hands={false} className="block w-full" />
      </div>
      <div className="relative rounded-print bg-white p-[1.6em] text-ink shadow-object">
        {/* 달력 윗변에 걸친 두 손 (PromoLedge 와 같은 자리 · 크기) */}
        <div className="absolute right-[6%] top-0 w-[46%]">
          <PromoHand className="absolute left-[18.5%] w-[17.9%] -translate-y-1/2" />
          <PromoHand className="absolute left-[64.9%] w-[17.9%] -translate-y-1/2" />
        </div>
        <p className="font-display text-[3.2em] font-black leading-none tracking-[-0.04em]">{MONTH.name}</p>
        <div className="mt-[1.2em] grid grid-cols-7 border-l border-t border-line">
          {Array.from({ length: 42 }, (_, i) => {
            const day = i - MONTH.blanks + 1;
            const inMonth = day >= 1 && day <= MONTH.days;
            const plan = PLAN.find((p) => p.day === day);
            return (
              <div key={i} className="relative h-[4.1em] border-b border-r border-line p-[0.35em]">
                {inMonth && <span className={`block text-[1em] font-semibold leading-none ${i % 7 === 0 ? "text-danger" : "text-muted"}`}>{day}</span>}
                {plan && (
                  <span
                    className="al-stick absolute left-[0.25em] top-[1.65em] z-10 flex h-[2em] items-center justify-center whitespace-nowrap rounded-print bg-[#8a1424] text-[1em] font-bold text-white"
                    style={{ width: `calc(${plan.span * 100}% - 0.5em)`, ["--d" as string]: `${500 + PLAN.indexOf(plan) * 300}ms` }}
                  >
                    {plan.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
