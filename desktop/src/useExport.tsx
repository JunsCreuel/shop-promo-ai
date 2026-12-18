import { useEffect, useRef, useState } from "react";
import type { ReelMedia } from "@/components/reels/drawReel";
import { encodeReel, seek } from "@/components/reels/encodeReel";
import { CopyButton } from "@/components/ui/CopyButton";
import { Modal } from "@/components/ui/Modal";
import { cutStart, type EditPlan } from "@/lib/reels/edit";
import { changesOf } from "@/lib/reels/planEdits";
import { POSTER_MAX, THUMB_MAX, metaOf } from "@/lib/reviews/review";
import { Go, Plain } from "./controls";
import { soundsOf, type Project, type Version } from "./project";
import type { Work } from "./useProject";

type Made = { data: Uint8Array; name: string; draft: boolean; version?: Version; /** 저장 창에 함께 보일 한 줄 */ note?: string };
/** ratio = 영상 만드는 중 · sending = 링크에 올리는 중 */
type Job = { ratio: number; link?: boolean } | { sending: true } | { file: string; draft: boolean; note?: string } | { link: string; n: number } | { error: string; again?: () => void; login?: boolean; link?: boolean };

/** 정한 글자 수에 들 때까지 낮춘 JPEG. 들지 않으면 빈 글 */
function jpegOf(from: HTMLVideoElement, w: number, h: number, max: number): string {
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  c.getContext("2d")?.drawImage(from, 0, 0, w, h);
  return [0.8, 0.6, 0.4].map((q) => c.toDataURL("image/jpeg", q)).find((u) => u.length <= max) ?? "";
}
/** 첫 화면 그림과 장면마다 작은 그림 하나 */
async function picturesOf(video: Blob, edit: EditPlan): Promise<{ poster: string; thumbs: string[] }> {
  const url = URL.createObjectURL(video);
  const el = document.createElement("video");
  try {
    el.muted = true;
    el.src = url;
    await new Promise((ok, fail) => {
      el.onloadeddata = ok;
      el.onerror = fail;
    });
    let poster = "";
    const thumbs: string[] = [];
    for (const [i, cut] of edit.cuts.entries()) {
      await seek(el, cutStart(edit, i) + cut.seconds / 2);
      if (!i) poster = jpegOf(el, 540, 960, POSTER_MAX);
      thumbs.push(jpegOf(el, 144, 256, THUMB_MAX));
    }
    return { poster, thumbs };
  } finally {
    el.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

/** 이 컴퓨터에 MP4 로 저장하거나 사장님 검토 링크를 만든다. 실제로 된 뒤에만 됐다고 보인다 */
export function useExport(project: Project, media: ReadonlyMap<string, ReelMedia>, stamp: Work["stamp"], nameOf: (source: string) => string) {
  const [job, setJob] = useState<Job | null>(null);
  const stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);

  const addVersion = (version: Version) => stamp((p) => (p.versions.some((v) => v.n === version.n) ? p : { ...p, versions: [...p.versions, version] }));
  /** 저장했으면 true */
  async function save(made: Made): Promise<boolean> {
    const { version, draft, note } = made;
    try {
      const file = await window.studio.exportVideo(made.name, made.data);
      setJob(file ? { file, draft, note } : null);
      if (file && version) addVersion(version);
      return Boolean(file);
    } catch {
      setJob({ error: "영상 파일을 저장하지 못했어요. 저장할 폴더를 다시 골라 주세요.", again: () => void save(made) });
      return false;
    }
  }
  /** 못 만들었거나 멈췄으면 null */
  async function encode(look: Pick<Version, "edit" | "accent" | "music">, scale: 1 | 0.5, link?: boolean): Promise<Blob | null> {
    stop.current = false;
    setJob({ ratio: 0, link });
    try {
      const toneOf = (one: string) => project.sources.find((s) => s.id === one)?.tone ?? "#111111";
      const blob = await encodeReel({ edit: look.edit, media, accent: look.accent, toneOf, scale, sounds: soundsOf({ ...project, music: look.music }, look.edit), onProgress: (ratio) => setJob({ ratio, link }), stopped: () => stop.current });
      if (!blob) setJob(null);
      return blob;
    } catch (e) {
      console.warn("[reels]", e);
      const message = e instanceof Error ? e.message : "";
      setJob({ error: /[가-힣]/.test(message) ? message : "영상을 만들지 못했어요. 다시 눌러 주세요.", link });
      return null;
    }
  }
  /** 저장했으면 true */
  async function make(plan: EditPlan, draft: boolean, name: string, version?: Version, note?: string): Promise<boolean> {
    const blob = await encode({ ...project, edit: plan }, draft ? 0.5 : 1);
    return blob ? save({ data: new Uint8Array(await blob.arrayBuffer()), name, draft, version, note }) : false;
  }
  /** 시안 하나의 검토 링크. 그 시안은 올리기 전에 남겨 두어 링크의 영상과 늘 같다 */
  async function share(version: Version) {
    const blob = await encode(version, 0.5, true);
    if (!blob) return;
    addVersion(version);
    // 사장님이 마지막으로 받은 시안과 견준다
    const seen = project.versions.findLast((v) => v.link && v.n < version.n);
    const changed = seen ? changesOf(seen.edit, version.edit, nameOf) : [];
    const [pictures, data] = await Promise.all([picturesOf(blob, version.edit).catch(() => ({ poster: "", thumbs: [] })), blob.arrayBuffer().then((b) => new Uint8Array(b))]);
    const meta = metaOf({ work: project.id, n: version.n, name: project.name, brief: version.brief, edit: version.edit, changed, nameOf, ...pictures });
    const send = async () => {
      setJob({ sending: true });
      const { link, error, login } = await window.studio.makeReview(meta, data).catch(() => ({ link: undefined, error: undefined, login: undefined }));
      if (!link) return setJob({ error: error ?? "링크를 만들지 못했어요. 다시 눌러 주세요.", login, link: true, again: () => void send() });
      stamp((p) => ({ ...p, versions: p.versions.map((v) => (v.n === version.n ? { ...v, link } : v)) }));
      setJob({ link, n: version.n });
    };
    await send();
  }

  const ratio = job && "ratio" in job ? job.ratio : null;
  const sending = job !== null && "sending" in job;
  const saved = job && "file" in job ? job : null;
  const linked = job && "n" in job ? job : null;
  const failed = job && "error" in job ? job : null;
  const title = saved ? (saved.draft ? "검토용 MP4 저장됨" : "영상 저장됨") : linked ? `${linked.n}차 사장님 검토 링크` : failed ? (failed.link ? "검토 링크 만들기 실패" : "영상 저장 실패") : sending ? "검토 링크에 올리는 중" : job && "link" in job && job.link ? "검토용 영상 만드는 중" : "영상 저장 중";
  // 올리는 동안에는 멈출 수 없어 창을 닫지 않는다
  const close = () => (sending ? undefined : ratio === null ? setJob(null) : void (stop.current = true));
  const dialog = (
    <Modal
      open={job !== null}
      onClose={close}
      title={title}
      footer={
        <>
          <Plain className="h-11!" disabled={sending} onClick={close}>
            {ratio === null ? "닫기" : "멈추기"}
          </Plain>
          {saved && <Go onClick={() => void window.studio.showFile(saved.file)}>폴더 열기</Go>}
          {failed?.login && <Plain className="h-11! border border-line" onClick={() => void window.studio.login()}>로그인</Plain>}
          {failed?.again && <Go onClick={failed.again}>{failed.link ? "다시 만들기" : "다시 저장"}</Go>}
        </>
      }
    >
      {(ratio !== null || sending) && (
        <div className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-line-soft">
            <div className={sending ? "h-full w-full animate-pulse bg-brand-500" : "h-full bg-brand-500"} style={ratio === null ? undefined : { width: `${ratio * 100}%` }} />
          </div>
          {ratio !== null && <p className="text-sm text-muted tabular-nums">{Math.round(ratio * 100)}%</p>}
        </div>
      )}
      {saved && (
        <p className="text-sm break-all text-body">
          <b className="mr-2 text-ink">저장 위치</b>
          {saved.file}
        </p>
      )}
      {saved?.note && <p className="mt-3 text-sm text-body">{saved.note}</p>}
      {linked && (
        <div className="space-y-3">
          <p className="rounded-btn bg-subtle px-4 py-3 text-sm break-all select-text">{linked.link}</p>
          <CopyButton text={linked.link} label="링크 복사" copiedLabel="링크 복사됨" size="md" />
        </div>
      )}
      {failed && <p className="text-base text-danger">{failed.error}</p>}
    </Modal>
  );
  return { make, share, dialog, busy: ratio !== null || sending, open: job !== null };
}
