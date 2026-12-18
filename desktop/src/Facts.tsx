import { useEffect, useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { GOALS, GOAL_IDS, SHOWS, SHOW_IDS, priceLines, type Brief, type Goal, type Show } from "@/lib/reels/brief";
import { REEL_INDUSTRIES, REEL_INDUSTRY_IDS, type ReelIndustry } from "@/lib/reels/refs";
import { Go, Plain, Pop } from "./controls";
import { knownShops, type Shop } from "./project";

export const INDUSTRY_LABEL = (i: ReelIndustry) => REEL_INDUSTRIES[i].label;
export type OnBrief = (part: Partial<Brief>, key: string) => void;
type FactProps = { name: keyof Brief; brief: Brief; onBrief: OnBrief };
const HINT: Partial<Record<keyof Brief, string>> = { product: "딸기 생크림 케이크", until: "12월 20일까지", contact: "DM · 네이버 예약 · 전화번호" };
export const factLabel = (name: keyof Brief, b: Brief): string => {
  const goal = GOALS[b.goal];
  return { industry: "업종", goal: "손님이 할 일", shop: "가게 이름", product: "상품명", price: "가격", priceLine: "영상에 넣을 가격", until: goal.until, contact: goal.word ? goal.channel : "연락 받는 곳", address: "위치", hours: "영업시간", notice: "알릴 내용", show: "가격 · 기간 노출" }[name];
};

/** 거래 조건 한 칸 */
export function Fact({ name, brief, onBrief }: FactProps) {
  const id = `fact-${name}`;
  const label = factLabel(name, brief);
  const prices = priceLines(brief);
  const set = (value: string) => onBrief({ [name]: value }, id);
  if (name === "goal") return <FormField label={label} htmlFor={id}><Select id={id} value={brief.goal} onChange={(e) => onBrief({ goal: e.target.value as Goal }, "")} options={GOAL_IDS.map((g) => ({ value: g, label: g === "news" ? "정하지 않음 (소식만)" : GOALS[g].label }))} /></FormField>;
  if (name === "show") return <FormField label={label} htmlFor={id}><Select id={id} value={brief.show ?? "both"} onChange={(e) => onBrief({ show: e.target.value as Show }, "")} options={SHOW_IDS.map((v) => ({ value: v, label: SHOWS[v] }))} /></FormField>;
  if (name === "industry") return <FormField label={label} htmlFor={id}><Select id={id} value={brief.industry} onChange={(e) => onBrief({ industry: e.target.value as ReelIndustry }, "")} options={REEL_INDUSTRY_IDS.map((i) => ({ value: i, label: REEL_INDUSTRIES[i].label }))} /></FormField>;
  if (name === "price")
    return (
      <>
        <FormField label={label} htmlFor={id}><Textarea id={id} rows={2} value={brief.price} maxLength={200} placeholder="1호 32,000원" onChange={(e) => set(e.target.value)} /></FormField>
        {prices.length > 1 && <FormField label="영상에 넣을 가격" htmlFor="fact-priceLine"><Select id="fact-priceLine" value={String(Math.min(brief.priceLine ?? 0, prices.length - 1))} onChange={(e) => onBrief({ priceLine: Number(e.target.value) }, "")} options={prices.map((p, i) => ({ value: String(i), label: p }))} /></FormField>}
      </>
    );
  if (name === "notice") return <FormField label={label} htmlFor={id}><Textarea id={id} rows={4} value={brief.notice} maxLength={2000} onChange={(e) => set(e.target.value)} /></FormField>;
  return <FormField label={label} htmlFor={id}><Input id={id} value={String(brief[name] ?? "")} placeholder={HINT[name]} maxLength={name === "shop" ? 40 : 60} onChange={(e) => set(e.target.value)} /></FormField>;
}

/** 한 칸만 여는 창. 닫으면 보던 자리 그대로 */
export function AskFact({ name, brief, onBrief, onClose }: { name: keyof Brief | null; brief: Brief; onBrief: OnBrief; onClose: () => void }) {
  useEffect(() => {
    if (name) setTimeout(() => document.getElementById(`fact-${name}`)?.focus(), 30);
  }, [name]);
  return (
    <Modal open={name !== null} onClose={onClose} title={name ? factLabel(name, brief) : ""} footer={<Go onClick={onClose}>입력 완료</Go>}>
      {name && (
        <div onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement && onClose()}>
          <Fact name={name} brief={brief} onBrief={onBrief} />
        </div>
      )}
    </Modal>
  );
}

/** 가게 고르기. 전에 쓴 가게를 고르면 확인한 정보를 이 홍보에만 옮겨 온다 */
export function ShopPop({ brief, onBrief }: { brief: Brief; onBrief: OnBrief }) {
  const shop = brief.shop.trim();
  return (
    <Pop label={shop ? `가게: ${shop}` : "가게 선택"} className="flex h-10 max-w-full items-center gap-1 px-2" trigger={<><span className={shop ? "max-w-44 truncate text-base text-body" : "text-base font-semibold whitespace-nowrap text-ink"}>{shop || "가게 선택"}</span><Icon name="chevronRight" className="h-3.5 w-3.5 shrink-0 rotate-90 text-muted" /></>}>
      {(close) => <ShopBox brief={brief} onBrief={onBrief} onClose={close} />}
    </Pop>
  );
}
function ShopBox({ brief, onBrief, onClose }: { brief: Brief; onBrief: OnBrief; onClose: () => void }) {
  const [shops, setShops] = useState<Shop[]>([]);
  const [word, setWord] = useState("");
  const [other, setOther] = useState(!brief.shop.trim());
  useEffect(() => void window.studio.list().then((rows) => setShops(knownShops(rows))), []);
  if (!other)
    return (
      <div className="space-y-4">
        <Fact name="shop" brief={brief} onBrief={onBrief} />
        <Fact name="industry" brief={brief} onBrief={onBrief} />
        <Fact name="contact" brief={brief} onBrief={onBrief} />
        <Fact name="address" brief={brief} onBrief={onBrief} />
        <Fact name="hours" brief={brief} onBrief={onBrief} />
        <Plain className="-ml-3" onClick={() => setOther(true)}>
          다른 가게로 바꾸기
        </Plain>
      </div>
    );
  const name = word.trim();
  const shown = shops.filter((s) => !name || s.name.includes(name));
  const pick = (s: Shop) => {
    onBrief({ shop: s.name, ...s.about }, "");
    onClose();
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const same = shops.find((s) => s.name === name);
        if (same) pick(same);
        else document.getElementById("new-shop-first")?.focus();
      }}
    >
      <Input data-first aria-label="가게 이름" placeholder={shops.length ? "가게 이름 찾기 · 새 가게 입력" : "가게 이름"} value={word} maxLength={40} onChange={(e) => setWord(e.target.value)} />
      {shown.length > 0 && (
        <ul className="-mx-2 max-h-64 overflow-y-auto">
          {shown.slice(0, 30).map((s) => (
            <li key={s.name}>
              <button type="button" onClick={() => pick(s)} className="press flex w-full items-center gap-3 rounded-btn px-2 py-2 text-left text-base hover:bg-subtle">
                <span className="h-10 w-8 shrink-0 overflow-hidden rounded-print bg-line-soft">{s.cover && <img src={s.cover} alt="" className="h-full w-full object-cover" />}</span>
                <span className="truncate">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {name && !shops.some((s) => s.name === name) && (
        <fieldset className="space-y-2">
          <legend className="text-sm text-body">새 가게의 업종</legend>
          <div className="flex flex-wrap gap-1.5">
            {REEL_INDUSTRY_IDS.map((i, n) => (
              <button
                key={i}
                id={n ? undefined : "new-shop-first"}
                type="button"
                onClick={() => {
                  onBrief({ shop: name, industry: i, address: "", hours: "", contact: "" }, "");
                  onClose();
                }}
                className="press h-9 rounded-full border border-line px-3 text-sm font-semibold hover:bg-subtle"
              >
                {REEL_INDUSTRIES[i].label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </form>
  );
}

/** 이번 홍보의 이름과 거래 조건 (가게 정보와 따로) */
export function JobPop({ name, brief, onName, onBrief }: { name: string; brief: Brief; onName: (name: string) => void; onBrief: OnBrief }) {
  return (
    <Pop label={`작업 이름: ${name}`} className="flex h-10 max-w-full items-center gap-1 px-2" trigger={<><span className="max-w-56 truncate text-lg font-bold">{name || "이름 없음"}</span><Icon name="chevronRight" className="h-3.5 w-3.5 shrink-0 rotate-90 text-muted" /></>}>
      {() => (
        <div className="space-y-4">
          <FormField label="작업 이름" htmlFor="job-name">
            <Input id="job-name" data-first value={name} maxLength={60} onFocus={(e) => e.currentTarget.select()} onChange={(e) => onName(e.target.value)} />
          </FormField>
          <Fact name="product" brief={brief} onBrief={onBrief} />
          <Fact name="price" brief={brief} onBrief={onBrief} />
          <Fact name="until" brief={brief} onBrief={onBrief} />
          <Fact name="goal" brief={brief} onBrief={onBrief} />
          <Fact name="notice" brief={brief} onBrief={onBrief} />
        </div>
      )}
    </Pop>
  );
}
