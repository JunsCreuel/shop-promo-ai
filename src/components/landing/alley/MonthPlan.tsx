/** 한 달 홍보 계획 예시 (가상 온라인 쇼핑몰). 날짜 칸 하나에 붙는 쪽지, span = 차지하는 칸 수 */
const PLAN = [
  { day: 1, label: "새해 첫 할인", span: 2 },
  { day: 13, label: "신상품 공개", span: 2 },
  { day: 25, label: "설 배송 안내", span: 2 },
];
/** 2027년 1월: 금요일에 시작, 31일까지 */
const MONTH = { name: "1월", blanks: 5, days: 31 };

/** 벽걸이 달력. 크기는 모두 em (바깥에서 글자 크기로 조절) */
export function MonthPlan({ className = "" }: { className?: string }) {
  return (
    <div className={className} role="img" aria-label={`${MONTH.name} 홍보 달력: ${PLAN.map((p) => `${p.day}일 ${p.label}`).join(", ")}`}>
      <div className="relative rounded-print bg-white p-[1.6em] text-ink shadow-object">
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
                    className="al-stick absolute left-[0.25em] top-[1.65em] z-10 flex h-[2em] items-center justify-center whitespace-nowrap rounded-print bg-brand-500 text-[1em] font-bold text-ink"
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
