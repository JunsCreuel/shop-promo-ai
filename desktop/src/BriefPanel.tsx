import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { GOALS, GOAL_IDS, priceLines, type Brief, type Goal } from "@/lib/reels/brief";
import { REEL_INDUSTRIES, REEL_INDUSTRY_IDS, type ReelIndustry } from "@/lib/reels/refs";

type TextKey = "shop" | "product" | "until" | "contact" | "address" | "hours";

/** 예약(주문 · 홍보) 정보: 모든 채널이 같이 쓴다 */
export function BriefPanel({ brief, onBrief }: { brief: Brief; onBrief: (part: Partial<Brief>, key: string) => void }) {
  const goal = GOALS[brief.goal];
  const prices = priceLines(brief);
  const field = (key: TextKey, label: string, placeholder = "") => (
    <FormField label={label} htmlFor={`brief-${key}`}>
      <Input id={`brief-${key}`} value={brief[key]} placeholder={placeholder} maxLength={key === "shop" ? 40 : 60} onChange={(e) => onBrief({ [key]: e.target.value }, `brief-${key}`)} />
    </FormField>
  );
  return (
    <div className="space-y-4">
      <FormField label="홍보 목적" htmlFor="brief-goal">
        <Select id="brief-goal" value={brief.goal} onChange={(e) => onBrief({ goal: e.target.value as Goal }, "")} options={GOAL_IDS.map((id) => ({ value: id, label: GOALS[id].label }))} />
      </FormField>
      <FormField label="업종" htmlFor="brief-industry">
        <Select id="brief-industry" value={brief.industry} onChange={(e) => onBrief({ industry: e.target.value as ReelIndustry }, "")} options={REEL_INDUSTRY_IDS.map((id) => ({ value: id, label: REEL_INDUSTRIES[id].label }))} />
      </FormField>
      {field("shop", "가게 이름")}
      {field("product", "상품명", "딸기 생크림 케이크")}
      <FormField label="가격" htmlFor="brief-price">
        <Textarea id="brief-price" rows={2} value={brief.price} maxLength={200} placeholder="1호 32,000원" onChange={(e) => onBrief({ price: e.target.value }, "brief-price")} />
      </FormField>
      {prices.length > 1 && (
        <FormField label="영상에 넣을 가격" htmlFor="brief-priceLine">
          <Select id="brief-priceLine" value={String(Math.min(brief.priceLine ?? 0, prices.length - 1))} onChange={(e) => onBrief({ priceLine: Number(e.target.value) }, "")} options={prices.map((p, i) => ({ value: String(i), label: p }))} />
        </FormField>
      )}
      {field("until", goal.until, "12월 20일까지")}
      {goal.word && field("contact", goal.channel, "DM · 네이버 예약 · 전화번호")}
      {field("address", "위치")}
      {field("hours", "영업시간")}
      <FormField label="그 밖에 알릴 내용" htmlFor="brief-notice">
        <Textarea id="brief-notice" rows={4} value={brief.notice} maxLength={2000} onChange={(e) => onBrief({ notice: e.target.value }, "brief-notice")} />
      </FormField>
    </div>
  );
}
