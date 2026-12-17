import { useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { useCover } from "./controls";
import { askText, draftName, statusOf, whenOf, type Draft, type Facts, type Note, type Order } from "./roomDrafts";
import { mediaUrl } from "./project";
import { Act, Line } from "./RoomParts";

type SendProps = { project: string; draft: Draft; all: readonly Draft[]; notes: readonly Note[]; title: string; name: string; onAsked: (on: boolean) => void; onClose: () => void };
/** 확인 요청 미리보기. 담당자가 글과 그림을 가져가 직접 보낸다. 여기서 보내거나 게시하는 것은 없다 */
export function RoomSend({ project, draft, all, notes, title, name, onAsked, onClose }: SendProps) {
  useCover(true);
  const [text, setText] = useState(() => askText(title, draft, all, notes));
  const [told, setTold] = useState("");
  const open = notes.filter((n) => !n.done).length;
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setTold("메시지 복사됨"),
      () => setTold("메시지를 복사하지 못했어요. 글을 선택해 복사해 주세요."),
    );
  async function save() {
    setTold("");
    try {
      const to = await window.studio.exportPoster(`${name} V${draft.n}`, await jpgOf(mediaUrl(project, draft.file)), "jpg");
      if (to) setTold("시안 그림 저장됨");
    } catch {
      setTold("그림을 저장하지 못했어요. 다시 눌러 주세요.");
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="확인 요청 미리보기"
      footer={
        <>
          <Line onClick={() => void save()}>
            <Icon name="download" className="h-4 w-4" />
            시안 그림 저장
          </Line>
          <Act onClick={() => void copy()}>
            <Icon name="copy" className="h-4 w-4" />
            메시지 복사
          </Act>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p>
            <b>{`${draftName(draft, all)} V${draft.n} · ${statusOf(draft)}`}</b>
            <span className={open ? "ml-2 text-[#a8441f]" : "ml-2 text-muted"}>{`미확인 요청 ${open}건`}</span>
          </p>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={Boolean(draft.asked)} onChange={(e) => onAsked(e.target.checked)} className="h-4 w-4 accent-[#263c34]" />
            {draft.asked ? `전달 기록 ${whenOf(draft.asked)}` : "사장님께 전달함"}
          </label>
        </div>
        <img src={mediaUrl(project, draft.file)} alt={`V${draft.n} 시안`} className="mx-auto max-h-[42vh] rounded-[4px]" />
        <Textarea aria-label="보낼 메시지" rows={5} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
        <p role="status" className="min-h-5 text-[13px] text-muted">
          {told}
        </p>
      </div>
    </Modal>
  );
}
async function jpgOf(url: string): Promise<Uint8Array> {
  const file = await (await fetch(url)).blob();
  if (file.type === "image/jpeg") return new Uint8Array(await file.arrayBuffer());
  const pic = await createImageBitmap(file);
  const c = new OffscreenCanvas(pic.width, pic.height);
  c.getContext("2d")?.drawImage(pic, 0, 0);
  return new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.95 })).arrayBuffer());
}

type Own = Pick<Order, "place" | "print" | "except">;
const OWN = [
  ["place", "사용 장소", "매장 유리문"],
  ["print", "인쇄 규격", "A2 세로"],
  ["except", "제외할 내용", "가격 표기"],
] as const;
type FactsProps = { facts: Facts; order: Order | undefined; /** 대화에 글을 더할 수 있는 때 */ open: boolean; onSave: (own: Own) => void; onSay: (text: string) => void; onClose: () => void };
/** 의뢰 정보 전체. 대화에서 확인한 것은 읽기만 하고, 대화가 묻지 않는 셋만 여기서 적는다 */
export function RoomFacts({ facts, order, open, onSave, onSay, onClose }: FactsProps) {
  useCover(true);
  const [own, setOwn] = useState<Own>({ place: order?.place ?? "", print: order?.print ?? "", except: order?.except ?? "" });
  const changed = OWN.filter(([k]) => own[k].trim() && own[k].trim() !== (order?.[k] ?? ""));
  const rows = [...(facts.shop ? [{ key: "shop", label: "매장", value: facts.shop }] : []), ...(facts.price ? [{ key: "price", label: "가격", value: facts.price }] : []), ...(order?.rows.filter((r) => r.value.trim()) ?? [])];
  const save = () => {
    onSave({ place: own.place.trim(), print: own.print.trim(), except: own.except.trim() });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="의뢰 정보"
      footer={
        <>
          {open && (
            <Line
              disabled={!changed.length}
              onClick={() => {
                onSay(changed.map(([k, label]) => `${label}: ${own[k].trim()}`).join(", "));
                save();
              }}
            >
              저장하고 대화에 추가
            </Line>
          )}
          <Act onClick={save}>저장</Act>
        </>
      }
    >
      <div className="space-y-4">
        {OWN.map(([k, label, hint]) => (
          <FormField key={k} label={label} htmlFor={`own-${k}`}>
            <Input id={`own-${k}`} value={own[k]} placeholder={hint} maxLength={60} onChange={(e) => setOwn((v) => ({ ...v, [k]: e.target.value }))} />
          </FormField>
        ))}
        {rows.length > 0 && (
          <dl className="border-t border-line-soft">
            {rows.map((r) => (
              <div key={r.key} className="flex gap-3 border-b border-line-soft py-2.5">
                <dt className="w-24 shrink-0 text-muted">{r.label}</dt>
                <dd className="min-w-0 whitespace-pre-line">{r.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {facts.said && <p className="rounded-[7px] bg-[#f0f3ed] p-3 whitespace-pre-line">{facts.said}</p>}
      </div>
    </Modal>
  );
}
