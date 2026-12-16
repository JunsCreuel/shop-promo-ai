import { useEffect, useRef, useState, type ReactNode } from "react";
import { openMedia } from "@/components/reels/clips";
import { hitsOf, motionOf } from "@/components/reels/survey";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { GOALS, GOAL_IDS } from "@/lib/reels/brief";
import { AVOIDS, BEATS, LIKES, isPicture, seen, type BeatKind, type Reference } from "@/lib/reels/reference";
import { REEL_INDUSTRIES, REEL_INDUSTRY_IDS } from "@/lib/reels/refs";
import { ROLES } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { isVideo } from "./project";
import { Chips, TextButton, Title, toggled } from "./fields";

const blank = (): Reference => ({ id: crypto.randomUUID(), title: "", file: "", link: "", thumb: "", industry: "all", goal: "all", addedAt: new Date().toISOString(), length: 0, cuts: [], beats: [], likes: [], avoids: [], likeNote: "", avoidNote: "", needs: [] });
const urlOf = (r: Reference) => `/refs/${r.id}/${r.file}`;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** 사진은 그림만, 영상에서 잴 수 있는 것: 길이 · 컷 · 처음 바뀌는 때 · 소리와 화면이 만나는 때. 공개 · 자막 없는 구간은 사람이 표시한다 */
async function measure(url: string): Promise<Pick<Reference, "thumb" | "length" | "cuts" | "beats">> {
  const [media, thumb] = await openMedia(url, isVideo(url));
  if (media.kind === "photo") return { thumb, length: 0, cuts: [], beats: [] };
  const { cuts, changes } = await motionOf(media.el, media.length);
  const hits = (await hitsOf(url, 12)) ?? [];
  const turns = [...cuts, ...changes].sort((a, b) => a - b);
  const meet = hits.filter((h) => turns.some((c) => Math.abs(c - h) <= 0.15)).slice(0, 4);
  const beats: Reference["beats"] = [
    { at: 0, kind: "first", note: "" },
    ...turns.slice(0, 1).map((at) => ({ at, kind: "change" as const, note: "" })),
    ...meet.map((at) => ({ at, kind: "hit" as const, note: "" })),
    ...cuts.slice(-1).map((at) => ({ at, kind: "ending" as const, note: "" })),
  ];
  return { thumb, length: round2(media.length), cuts, beats: beats.sort((a, b) => a.at - b.at) };
}

/** 운영팀이 더하고 빼는 참고 영상. 편집 결정만 읽고 영상 · 문구 · 음악은 쓰지 않는다 */
export function References({ bar }: { bar: ReactNode }) {
  const [rows, setRows] = useState<Reference[]>([]);
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [gone, setGone] = useState<Reference | null>(null);
  useEffect(() => void window.studio.refs().then(setRows), []);
  const now = rows.find((r) => r.id === id);

  async function keep(next: Reference) {
    setRows((all) => (all.some((r) => r.id === next.id) ? all.map((r) => (r.id === next.id ? next : r)) : [next, ...all]));
    await window.studio.saveRef(next).catch(() => setError("저장하지 못했어요."));
  }
  async function addVideo(base: Reference) {
    setError("");
    setBusy(true);
    try {
      const [f] = await window.studio.pickRef(base.id);
      if (!f) return;
      if (!f.file) return setError(`열 수 없는 파일이에요: ${f.name}`);
      const at = { ...base, file: f.file, title: base.title || f.name.replace(/\.[^.]+$/, "") };
      await keep({ ...at, ...(await measure(urlOf(at))) });
      setId(at.id);
    } catch {
      setError("파일을 열지 못했어요.");
    } finally {
      setBusy(false);
    }
  }
  function addLink() {
    const r = { ...blank(), title: "링크 영상" };
    void keep(r);
    setId(r.id);
  }
  async function trash(r: Reference) {
    setGone(null);
    await window.studio.trashRef(r.id).catch(() => setError("지우지 못했어요."));
    setRows(await window.studio.refs());
  }

  return (
    <div className="flex h-full flex-col">
      {bar}
      <div className="flex min-h-0 flex-1">
      <aside className="w-72 shrink-0 space-y-4 overflow-y-auto border-r border-line-soft p-5">
        <Button block loading={busy} onClick={() => void addVideo(blank())}>
          영상 · 사진 추가
        </Button>
        <Button block variant="secondary" onClick={addLink}>
          링크로 추가
        </Button>
        {error && <Notice tone="danger">{error}</Notice>}
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => setId(r.id)} className={cn("press flex w-full items-center gap-3 rounded-btn p-2 text-left", id === r.id ? "bg-brand-50" : "hover:bg-subtle")}>
                <span className="h-14 w-8 shrink-0 overflow-hidden rounded-print bg-line-soft">{r.thumb && <img src={r.thumb} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{r.title}</span>
                  <span className="block text-xs text-muted">{isPicture(r) ? "사진" : seen(r) ? `${r.length}초 · 컷 ${r.cuts.length + 1}개` : "링크만 저장"}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      {now ? <Detail key={now.id} r={now} busy={busy} onChange={(part) => void keep({ ...now, ...part })} onVideo={() => void addVideo(now)} onTrash={() => setGone(now)} /> : <div className="flex-1" />}
      </div>
      <Modal
        open={gone !== null}
        onClose={() => setGone(null)}
        title="이 레퍼런스를 지울까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setGone(null)}>
              취소
            </Button>
            <Button variant="danger" onClick={() => gone && void trash(gone)}>
              휴지통으로 보내기
            </Button>
          </>
        }
      >
        <p className="text-base">{gone?.title}</p>
      </Modal>
    </div>
  );
}

function Detail({ r, busy, onChange, onVideo, onTrash }: { r: Reference; busy: boolean; onChange: (part: Partial<Reference>) => void; onVideo: () => void; onTrash: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [kind, setKind] = useState<BeatKind>("reveal");
  const edges = [0, ...r.cuts, r.length];
  const lengths = edges.slice(1).map((at, i) => Math.round((at - edges[i]) * 10) / 10);
  const addBeat = () => onChange({ beats: [...r.beats, { at: round2(video.current?.currentTime ?? 0), kind, note: "" }].sort((a, b) => a.at - b.at) });
  const jump = (at: number) => {
    if (video.current) video.current.currentTime = at;
  };
  return (
    <div className="grid flex-1 grid-cols-[300px_1fr] items-start gap-8 overflow-y-auto p-6">
      {isPicture(r) ? (
        <img src={urlOf(r)} alt={r.title} className="w-full rounded-print bg-line-soft object-contain" />
      ) : seen(r) ? (
        <video ref={video} src={urlOf(r)} controls className="aspect-[9/16] w-full rounded-print bg-ink" />
      ) : (
        <div className="grid aspect-[9/16] w-full place-items-center rounded-card bg-subtle">
          <Button variant="secondary" loading={busy} onClick={onVideo}>
            영상 파일 추가
          </Button>
        </div>
      )}
      <div className="max-w-2xl space-y-6">
        <div className="flex gap-3">
          <Input aria-label="이름" value={r.title} maxLength={60} onChange={(e) => onChange({ title: e.target.value })} />
          <button type="button" aria-label="레퍼런스 지우기" onClick={onTrash} className="press shrink-0 p-3 text-muted hover:text-ink">
            <Icon name="trash" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="업종" htmlFor="ref-industry">
            <Select id="ref-industry" value={r.industry} onChange={(e) => onChange({ industry: e.target.value as Reference["industry"] })} options={[{ value: "all", label: "모든 업종" }, ...REEL_INDUSTRY_IDS.map((id) => ({ value: id, label: REEL_INDUSTRIES[id].label }))]} />
          </FormField>
          <FormField label="목적" htmlFor="ref-goal">
            <Select id="ref-goal" value={r.goal} onChange={(e) => onChange({ goal: e.target.value as Reference["goal"] })} options={[{ value: "all", label: "모든 목적" }, ...GOAL_IDS.map((id) => ({ value: id, label: GOALS[id].label }))]} />
          </FormField>
        </div>
        <FormField label="링크" htmlFor="ref-link">
          <Input id="ref-link" value={r.link} maxLength={300} onChange={(e) => onChange({ link: e.target.value })} />
        </FormField>
        {seen(r) && (
          <section className="space-y-3">
            <Title>장면 기록</Title>
            <p className="text-sm text-body tabular-nums">컷 길이: {lengths.join(" · ")}초</p>
            <ul className="space-y-1">
              {r.beats.map((b, i) => (
                <li key={`${b.kind}-${b.at}-${i}`} className="flex items-center gap-2">
                  <button type="button" onClick={() => jump(b.at)} className="press w-20 rounded-btn whitespace-nowrap py-1.5 text-left text-sm font-semibold tabular-nums hover:bg-subtle">
                    {b.at}초
                  </button>
                  <span className="w-32 shrink-0 text-sm">{BEATS[b.kind]}</span>
                  <Input aria-label={`${BEATS[b.kind]} 설명`} value={b.note} maxLength={100} onChange={(e) => onChange({ beats: r.beats.map((x, n) => (n === i ? { ...x, note: e.target.value } : x)) })} />
                  <TextButton onClick={() => onChange({ beats: r.beats.filter((_, n) => n !== i) })}>빼기</TextButton>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Select aria-label="표시할 순간" value={kind} onChange={(e) => setKind(e.target.value as BeatKind)} options={(Object.keys(BEATS) as BeatKind[]).map((k) => ({ value: k, label: BEATS[k] }))} />
              <Button variant="secondary" className="shrink-0" onClick={addBeat}>
                지금 순간 표시
              </Button>
            </div>
          </section>
        )}
        <section className="space-y-3">
          <Title>따라 할 점</Title>
          {!isPicture(r) && <Chips label="따라 할 점" options={LIKES} on={r.likes} onToggle={(k) => onChange({ likes: toggled(r.likes, k) })} />}
          <Input aria-label="좋은 이유" placeholder="좋은 이유" value={r.likeNote} maxLength={200} onChange={(e) => onChange({ likeNote: e.target.value })} />
        </section>
        <section className="space-y-3">
          <Title>피할 점</Title>
          {!isPicture(r) && <Chips label="피할 점" options={AVOIDS} on={r.avoids} onToggle={(k) => onChange({ avoids: toggled(r.avoids, k) })} />}
          <Input aria-label="피할 이유" placeholder="피할 이유" value={r.avoidNote} maxLength={200} onChange={(e) => onChange({ avoidNote: e.target.value })} />
        </section>
        {!isPicture(r) && <section className="space-y-3">
          <Title>필요한 자료</Title>
          <Chips label="필요한 자료" options={ROLES} on={r.needs} onToggle={(k) => onChange({ needs: toggled(r.needs, k) })} />
        </section>}
      </div>
    </div>
  );
}
