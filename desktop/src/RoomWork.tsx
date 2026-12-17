import { useEffect, useRef, useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { useCover } from "./controls";
import { draftName, packText, type Back, type Draft, type Facts, type Note, type Order } from "./roomDrafts";
import { picOf } from "./Originals";
import { mediaUrl } from "./project";
import { Act, Line, Quiet, SELECT } from "./RoomParts";
import type { Copied } from "./studio";
import { sizeOf } from "./useDrafts";

const isPic = (file: string) => /\.(jpe?g|png|webp)$/.test(file);
const bare = (name: string) => name.replace(/\.[^.]+$/, "");

type PackProps = { project: string; name: string; draft: Draft | undefined; all: readonly Draft[]; notes: readonly Note[]; facts: Facts; order: Order | undefined; sources: readonly Source[]; onClose: () => void };
/** 작업자에게 건넬 폴더. 의뢰서는 저장하기 전에 담당자가 읽고 고친다 */
export function PackOut({ project, name, draft, all, notes, facts, order, sources, onClose }: PackProps) {
  useCover(true);
  const given = sources.map((s, i) => ({ id: s.id, pic: picOf(project, s), file: s.id, name: `원본 ${String(i + 1).padStart(2, "0")} ${bare(s.shows || s.name)}`, off: s.off }));
  const [off, setOff] = useState<readonly string[]>(() => given.filter((g) => g.off).map((g) => g.id));
  const base = draft ? [{ file: draft.file, name: `기준 시안 V${draft.n}` }, ...(draft.files ?? []).map((f) => ({ file: f.file, name: `V${draft.n} 작업 파일 ${bare(f.name)}` }))] : [];
  const kept = given.filter((g) => !off.includes(g.id));
  const pins = draft ? notes.filter((n) => !n.done && n.draft === draft.id && n.x !== null) : [];
  const names = [...base.map((f) => f.name), ...(pins.length ? ["수정 위치"] : []), ...kept.map((g) => g.name)];
  const auto = packText(facts, order, draft, all, notes, names);
  const [own, setOwn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [told, setTold] = useState("");
  async function save() {
    setBusy(true);
    setTold("");
    try {
      const marked = draft && pins.length ? await markedOf(mediaUrl(project, draft.file), pins) : undefined;
      const files = [...base, ...kept.map((g) => ({ file: g.file, name: g.name }))];
      const to = await window.studio.savePack(project, `${name}${draft ? ` V${draft.n}` : ""} 작업 자료`, { text: own ?? auto, files, marked });
      if (to) setTold(`저장됨: ${to}`);
    } catch {
      setTold("자료를 다 저장하지 못했어요. 폴더를 확인하고 다시 눌러 주세요.");
    }
    setBusy(false);
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="작업 자료"
      footer={
        <Act className="h-10" busy={busy} onClick={() => void save()}>
          폴더에 저장
        </Act>
      }
    >
      <div className="space-y-4">
        <FormField label="의뢰서" htmlFor="pack-text">
          <Textarea id="pack-text" rows={12} value={own ?? auto} onChange={(e) => setOwn(e.target.value)} />
        </FormField>
        {own !== null && <Quiet onClick={() => setOwn(null)}>처음 내용으로</Quiet>}
        {draft && (
          <p className="text-[13px]">
            <b>기준 시안</b> {[`V${draft.n} ${draftName(draft, all)}`, draft.files?.length && `작업 파일 ${draft.files.length}개`, pins.length && `수정 위치 ${pins.length}곳`].filter(Boolean).join(" · ")}
          </p>
        )}
        {given.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-[13px] font-bold">{`받은 자료 ${kept.length}개`}</legend>
            <div className="grid grid-cols-4 gap-2">
              {given.map((g) => (
                <label key={g.id} className={cn("relative block cursor-pointer overflow-hidden rounded-[7px] border border-line", off.includes(g.id) && "opacity-45")}>
                  <img src={g.pic} alt={g.name} className="aspect-square w-full object-cover" />
                  <input type="checkbox" aria-label={g.name} checked={!off.includes(g.id)} onChange={(e) => setOff((v) => (e.target.checked ? v.filter((x) => x !== g.id) : [...v, g.id]))} className="absolute top-1.5 left-1.5 h-4 w-4 accent-[#263c34]" />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p role="status" className="text-[13px] break-all text-muted">
          {told}
        </p>
      </div>
    </Modal>
  );
}
/** 요청 번호를 찍은 시안. 시안 파일에는 손대지 않는다 */
async function markedOf(url: string, pins: readonly Note[]): Promise<Uint8Array> {
  const pic = await createImageBitmap(await (await fetch(url)).blob());
  const c = new OffscreenCanvas(pic.width, pic.height);
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(pic, 0, 0);
  const r = Math.max(14, Math.min(c.width, c.height) * 0.028);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 ${r * 1.15}px sans-serif`;
  for (const n of pins) {
    const [x, y] = [((n.x ?? 0) / 100) * c.width, ((n.y ?? 0) / 100) * c.height];
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = "#ce5e35";
    g.fill();
    g.lineWidth = r * 0.16;
    g.strokeStyle = "#fff";
    g.stroke();
    g.fillStyle = "#fff";
    g.fillText(String(n.n), x, y + r * 0.06);
  }
  return new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.92 })).arrayBuffer());
}

const bytesOf = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
const alike = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

type BackProps = { project: string; got: readonly Copied[]; all: readonly Draft[]; /** 지금 보는 시안 */ draft: Draft | undefined; onPut: (b: Back) => void; onAgain: () => void; onClose: () => void };
/** 작업자가 보낸 파일을 새 버전으로. 확인용 그림 한 장이 시안이 되고 나머지는 그 시안에 붙는다 */
export function BackIn({ project, got, all, draft, onPut, onAgain, onClose }: BackProps) {
  useCover(true);
  const files = got.flatMap((g) => (g.file ? [{ file: g.file, name: g.name }] : []));
  const pics = files.filter((f) => isPic(f.file));
  const bad = got.filter((g) => g.error).map((g) => g.name);
  const [pick, setPick] = useState(pics[0]?.file ?? "");
  const [of, setOf] = useState(String((draft ?? all[all.length - 1])?.n ?? ""));
  const [by, setBy] = useState(() => all.findLast((d) => d.by)?.by ?? "");
  const [size, setSize] = useState<{ file: string; w: number; h: number } | null>(null);
  /** 예전 파일을 다시 보낸 것 같은 시안 */
  const [same, setSame] = useState<{ file: string; n: number } | null>(null);
  const [broken, setBroken] = useState("");
  const [held] = useState(all);
  useEffect(() => {
    if (!pick) return;
    let on = true;
    const url = mediaUrl(project, pick);
    void (async () => {
      const s = await sizeOf(url).catch(() => null);
      if (!on) return;
      if (!s) return setBroken(pick);
      setSize({ file: pick, ...s });
      const mine = await bytesOf(url);
      for (const d of held) {
        const other = await bytesOf(mediaUrl(project, d.file)).catch(() => new Uint8Array());
        if (on && alike(mine, other)) return setSame({ file: pick, n: d.n });
      }
    })();
    return () => void (on = false);
  }, [project, pick, held]);
  const main = files.find((f) => f.file === pick);
  const rest = files.filter((f) => f.file !== pick);
  const ready = main !== undefined && size?.file === pick;
  const put = () => {
    if (main && size) onPut({ ...main, w: size.w, h: size.h, by: by.trim(), ...(of ? { of: Number(of) } : {}), files: rest });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="받은 결과 파일"
      footer={
        <>
          <Line className="h-10" onClick={onAgain}>
            다른 파일
          </Line>
          <Act className="h-10" disabled={!ready} onClick={put}>{`V${Math.max(0, ...all.map((d) => d.n)) + 1} 시안으로 올리기`}</Act>
        </>
      }
    >
      <div className="space-y-4">
        {!pics.length && (
          <p role="alert" className="text-danger">
            확인용 그림이 없어요. JPG나 PNG를 같이 골라 주세요.
          </p>
        )}
        {bad.length > 0 && <p role="alert" className="break-all text-danger">{`열 수 없는 파일: ${bad.join(", ")}`}</p>}
        {broken === pick && pick && (
          <p role="alert" className="text-danger">
            그림을 열지 못했어요. 다른 파일을 골라 주세요.
          </p>
        )}
        {main && broken !== pick && <img src={mediaUrl(project, main.file)} alt={main.name} className="mx-auto max-h-[36vh] rounded-[4px] shadow-[0_2px_10px_#263c3426]" />}
        {same?.file === pick && <p role="alert" className="text-center font-semibold text-[#a8441f]">{`V${same.n} 시안과 같은 파일`}</p>}
        {pics.length > 1 && (
          <FormField label="확인용 그림" htmlFor="back-pic">
            <select id="back-pic" value={pick} onChange={(e) => setPick(e.target.value)} className={cn(SELECT, "w-full")}>
              {pics.map((f) => (
                <option key={f.file} value={f.file}>
                  {f.name}
                </option>
              ))}
            </select>
          </FormField>
        )}
        {main && rest.length > 0 && (
          <p className="text-[13px] break-all">
            <b>같이 붙일 작업 파일</b> {rest.map((f) => f.name).join(", ")}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="기준 시안" htmlFor="back-of">
            <select id="back-of" value={of} onChange={(e) => setOf(e.target.value)} className={cn(SELECT, "w-full")}>
              {all.map((d) => (
                <option key={d.id} value={d.n}>{`V${d.n} 수정`}</option>
              ))}
              <option value="">새 시안</option>
            </select>
          </FormField>
          <FormField label="작업자" htmlFor="back-by">
            <Input id="back-by" value={by} maxLength={30} placeholder="이름" onChange={(e) => setBy(e.target.value)} />
          </FormField>
        </div>
      </div>
    </Modal>
  );
}

/** 파일 고르기 → 올리기 창. 취소하면 복사해 온 파일을 치운다 */
export function useBack(project: string) {
  const [got, setGot] = useState<Copied[] | null>(null);
  const busy = useRef(false);
  const drop = () => {
    const files = (got ?? []).flatMap((g) => (g.file ? [g.file] : []));
    if (files.length) void window.studio.dropBack(project, files);
  };
  const pick = async () => {
    if (busy.current) return;
    busy.current = true;
    const next = await window.studio.pickBack(project).catch((): Copied[] => []);
    busy.current = false;
    if (!next.length) return;
    drop();
    setGot(next);
  };
  return {
    got,
    ask: () => void pick(),
    done: () => setGot(null),
    cancel: () => {
      drop();
      setGot(null);
    },
  };
}
