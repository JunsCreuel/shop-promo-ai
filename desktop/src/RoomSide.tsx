import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Source } from "@/lib/reels/source";
import { FIX_MAX } from "@/lib/studio/bridge";
import { cn } from "@/lib/utils/cn";
import { carryPhotos, fileJpeg } from "./carry";
import { Mark } from "./icons";
import { picOf } from "./Originals";
import type { Facts, Order } from "./roomDrafts";
import { Act, FREE, Tool } from "./RoomParts";

export type Pane = "info" | "photo" | "text" | "color" | "notes";
/** 오른쪽 칸 제목 */
const head = "text-[20px] font-bold tracking-[-0.03em]";

/** 제작 정보: 확인한 정보 넷. 연필은 의뢰 정보 전체 */
export function RoomInfo({ facts, order, onEdit }: { facts: Facts; order: Order | undefined; onEdit: () => void }) {
  const rows = [
    ["매장명", facts.shop],
    ["메뉴명", facts.title],
    ["가격", facts.price],
    ["인쇄 규격", order?.print],
  ] as const;
  return (
    <section className="px-6 pt-6 pb-5">
      <div className="flex items-center justify-between">
        <h2 className={head}>제작 정보</h2>
        <Tool label="의뢰 정보 고치기" className="-mr-1.5" onClick={onEdit}>
          <Icon name="edit" className="h-[18px] w-[18px]" />
        </Tool>
      </div>
      <dl className="mt-4 space-y-3">
        {rows.map(([name, value]) => (
          <div key={name} className="flex gap-3 text-[15px]">
            <dt className="w-[86px] shrink-0 text-muted">{name}</dt>
            <dd className={cn("min-w-0 font-semibold break-keep", !value && "font-normal text-muted")}>{value || FREE}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type Row = { pane: Exclude<Pane, "info">; label: string; mark: ReactNode; count?: number };
const ROWS: readonly Row[] = [
  { pane: "photo", label: "사진 교체", mark: <Icon name="image" className="h-5 w-5" /> },
  { pane: "text", label: "문구 수정", mark: <Mark name="text" className="h-5 w-5" /> },
  { pane: "color", label: "색상 변경", mark: <Mark name="palette" className="h-5 w-5" /> },
  { pane: "notes", label: "수정 요청", mark: <Mark name="rows" className="h-5 w-5" /> },
];
/** 시안 수정: 줄을 누르면 그 도구가 같은 칸에 열린다 */
export function FixRows({ notes, onPane }: { notes: number; onPane: (p: Pane) => void }) {
  return (
    <section className="border-t border-line-soft px-6 pt-6">
      <h2 className={head}>시안 수정</h2>
      <ul className="mt-2">
        {ROWS.map((r) => (
          <li key={r.pane} className="border-b border-line-soft last:border-b-0">
            <button type="button" onClick={() => onPane(r.pane)} className="press flex h-[58px] w-full items-center gap-3.5 text-left text-[16px] font-medium hover:text-brand-600">
              {r.mark}
              <span className="flex-1">{r.label}</span>
              {r.pane === "notes" && notes > 0 && <span className="text-[13px] text-muted tabular-nums">{`${notes}건`}</span>}
              <Icon name="chevronRight" className="h-[18px] w-[18px] text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 도구 칸 위: 돌아가기 + 이름 */
export function PaneHead({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-line-soft py-3 pr-4 pl-3">
      <Tool label="시안 수정으로" onClick={onBack}>
        <Icon name="chevronLeft" className="h-[18px] w-[18px]" />
      </Tool>
      <h2 className="text-[17px] font-bold">{title}</h2>
      {children}
    </div>
  );
}

type Fix = {
  /** 지금 고쳐 그릴 수 있음 */
  ready: boolean;
  /** 못 하는 까닭 */
  why: string;
  /** "1회 사용" 같은 비용 꼬리 */
  cost: string;
  busy: boolean;
  onRun: (text: string, photo?: string) => void;
};
const tail = (c: string) => (c ? ` · ${c}` : "");
function RunBar({ label, can, fix, onClick }: { label: string; can: boolean; fix: Fix; onClick: () => void }) {
  return (
    <div className="shrink-0 border-t border-line-soft px-6 pt-4 pb-5">
      <Act className="h-11 w-full text-[14px]" busy={fix.busy} disabled={!can || !fix.ready} onClick={onClick}>
        {`${label}${tail(fix.cost)}`}
      </Act>
      {fix.why && <p className="mt-2 text-center text-xs text-muted">{fix.why}</p>}
    </div>
  );
}

/** 사진 교체: 받은 자료나 파일에서 고른 사진을 새 배경으로. 글은 그대로 */
export const PHOTO_LINE = "배경을 사장님이 올린 사진으로 바꾸기 (글자는 그대로)";
export function PhotoPane({ project, sources, fix }: { project: string; sources: readonly Source[]; fix: Fix }) {
  const [pick, setPick] = useState<{ key: string; src: string; jpeg?: string } | null>(null);
  const [making, setMaking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const run = async () => {
    if (!pick) return;
    setMaking(true);
    try {
      const s = sources.find((x) => x.id === pick.key);
      const jpeg = pick.jpeg ?? (s ? (await carryPhotos(project, [s], 1)).photos[0] : undefined);
      if (jpeg) fix.onRun(PHOTO_LINE, jpeg);
    } finally {
      setMaking(false);
    }
  };
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">받은 자료</h3>
          <button type="button" onClick={() => file.current?.click()} className="press inline-flex h-8 items-center gap-1 rounded-[7px] px-2 text-[13px] font-semibold hover:bg-subtle">
            <Icon name="upload" className="h-4 w-4" />
            파일에서 고르기
          </button>
          <input
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const jpeg = await fileJpeg(f).catch(() => "");
              if (jpeg) setPick({ key: "file", src: jpeg, jpeg });
            }}
          />
        </div>
        {!sources.length && pick?.key !== "file" && <p className="py-6 text-center text-[13px] text-muted">받은 자료 없음</p>}
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {pick?.key === "file" && (
            <li>
              <button type="button" aria-pressed className="block w-full rounded-[6px] border-2 border-brand-500 p-0.5">
                <img src={pick.src} alt="고른 파일" className="aspect-square w-full rounded-[4px] object-cover" />
              </button>
            </li>
          )}
          {sources.map((s) => (
            <li key={s.id}>
              <button type="button" aria-pressed={pick?.key === s.id} title={s.shows || s.name} onClick={() => setPick({ key: s.id, src: picOf(project, s) })} className={cn("press block w-full rounded-[6px] border-2 p-0.5", pick?.key === s.id ? "border-brand-500" : "border-transparent hover:border-line")}>
                <img src={picOf(project, s)} alt={s.shows || s.name} className="aspect-square w-full rounded-[4px] object-cover" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <RunBar label="사진 교체 반영" can={pick !== null && !making} fix={{ ...fix, busy: fix.busy || making }} onClick={() => void run()} />
    </>
  );
}

const TEXT_MAX = 300;
/** 문구 수정: 바꿀 문구를 적으면 그 부분만 고쳐 그린다 */
export function TextPane({ fix }: { fix: Fix }) {
  const [text, setText] = useState("");
  const said = text.trim();
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <label htmlFor="fix-text" className="text-[14px] font-semibold">
          바꿀 문구
        </label>
        <textarea id="fix-text" value={text} maxLength={TEXT_MAX} rows={5} placeholder="예) 가격 6,500원 → 6,000원" onChange={(e) => setText(e.target.value)} className="mt-2 w-full resize-none rounded-[8px] border border-line bg-surface p-3 text-[15px] leading-relaxed focus:border-ink focus:outline-none" />
        <p className="mt-1 text-right text-xs text-muted tabular-nums">{`${text.length}/${TEXT_MAX}`}</p>
      </div>
      <RunBar label="문구 수정 반영" can={said.length > 0} fix={fix} onClick={() => fix.onRun(`문구 수정: ${said}. 나머지 글 · 사진 · 색은 그대로`.slice(0, FIX_MAX))} />
    </>
  );
}

const TONES = [
  ["밝은 바탕", "바탕을 밝은 색으로"],
  ["어두운 바탕", "바탕을 어두운 색으로"],
  ["따뜻한 색", "전체 색을 따뜻한 색 계열로"],
  ["차분한 색", "전체 색을 채도를 낮춘 차분한 색으로"],
  ["흑백 + 포인트 색", "흑백 바탕에 포인트 색 하나만"],
] as const;
/** 색상 변경: 고른 방향으로 바탕 · 강조색만 고쳐 그린다 */
export function ColorPane({ fix }: { fix: Fix }) {
  const [tone, setTone] = useState<string>("");
  const [memo, setMemo] = useState("");
  const line = TONES.find(([name]) => name === tone)?.[1] ?? "";
  const want = [line, memo.trim() && `색: ${memo.trim()}`].filter(Boolean).join(", ");
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <h3 className="text-[14px] font-semibold">방향</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {TONES.map(([name]) => (
            <button key={name} type="button" aria-pressed={tone === name} onClick={() => setTone((v) => (v === name ? "" : name))} className={cn("press h-9 rounded-full border px-3.5 text-[14px]", tone === name ? "border-brand-500 bg-brand-50 font-semibold" : "border-line hover:bg-subtle")}>
              {name}
            </button>
          ))}
        </div>
        <label htmlFor="fix-color" className="mt-5 block text-[14px] font-semibold">
          원하는 색 <span className="font-normal text-muted">(선택)</span>
        </label>
        <input id="fix-color" value={memo} maxLength={60} placeholder="예) 진한 남색" onChange={(e) => setMemo(e.target.value)} className="mt-2 h-11 w-full rounded-[8px] border border-line bg-surface px-3 text-[15px] focus:border-ink focus:outline-none" />
      </div>
      <RunBar label="색상 변경 반영" can={want.length > 0} fix={fix} onClick={() => fix.onRun(`색상 변경: ${want}. 사진 · 글 · 배치는 그대로`.slice(0, FIX_MAX))} />
    </>
  );
}
