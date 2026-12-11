/**
 * 예전 수정 사본을 원본에 이어 붙이는 정리 (P-016 구조 5-2, 한 번 돌림). 운영 데이터를 고치므로 대표 확인 뒤에만 실제로 돌린다.
 * 지금까지 새 홍보물의 "수정하기"는 사본을 새 디자인 한 장(mode editor, 제목 "○○ · 수정")으로 만들었고,
 * 원본은 meta.full.edits[시안 번호] 에 사본 id 를, 2026-11-28 뒤의 사본은 meta.source 에 원본 id·시안 번호를 남겼다.
 * 정리 = 사본에 parent·slot 을 써 넣는 것뿐 (지우거나 그림을 옮기지 않음) → 내 디자인 목록에서 원본 카드 하나로 보인다.
 * 이 파일은 계획만 세운다 (Firestore 를 읽고 쓰는 쪽은 copyLinksStore.ts).
 */
export type FullRow = { id: string; uid: string; edits: unknown };
export type EditorRow = {
  id: string;
  uid: string;
  parent?: unknown;
  title?: unknown;
  source?: { designId?: unknown; slot?: unknown };
};
export type CopyLink = { copy: string; parent: string; slot: number };
export type CopyPlan = {
  /** 새 홍보물 원본 수 · 그중 수정 사본을 가리키는 원본 수 */
  fullDesigns: number;
  fullWithEdits: number;
  /** 이번에 parent·slot 을 써 넣을 사본 */
  links: CopyLink[];
  /** 이미 이어 붙은 사본 · 원본이 가리키는데 지워진 사본 · 다른 계정 사본(건너뜀) */
  alreadyLinked: number;
  missingCopies: number;
  otherOwner: number;
  /** 원본을 알 수 없는 예전 사본 ("· 수정" 제목, 이어 붙이지 않음 → 지금처럼 따로 한 장) */
  unknownParent: number;
};

const ID = /^[A-Za-z0-9_-]{6,40}$/;

export function planCopyLinks(fulls: FullRow[], editors: EditorRow[]): CopyPlan {
  const editorById = new Map(editors.map((e) => [e.id, e]));
  const fullById = new Map(fulls.map((f) => [f.id, f]));
  const links = new Map<string, CopyLink>();
  let fullWithEdits = 0;
  let alreadyLinked = 0;
  let missingCopies = 0;
  let otherOwner = 0;
  for (const f of fulls) {
    const edits = Array.isArray(f.edits) ? f.edits : [];
    if (!edits.some((e) => typeof e === "string")) continue;
    fullWithEdits++;
    edits.forEach((cid, slot) => {
      if (typeof cid !== "string" || !ID.test(cid)) return;
      const e = editorById.get(cid);
      if (!e) return void missingCopies++;
      if (e.uid !== f.uid) return void otherOwner++;
      if (typeof e.parent === "string") return void alreadyLinked++;
      if (!links.has(cid)) links.set(cid, { copy: cid, parent: f.id, slot });
    });
  }
  // 원본이 다시 그려 잊은 사본도 meta.source 로 찾는다 (2026-11-28 뒤 사본)
  for (const e of editors) {
    if (typeof e.parent === "string" || links.has(e.id)) continue;
    const pid = e.source?.designId;
    const slot = e.source?.slot;
    if (typeof pid !== "string" || typeof slot !== "number" || !Number.isInteger(slot) || slot < 0)
      continue;
    const f = fullById.get(pid);
    if (f && f.uid === e.uid) links.set(e.id, { copy: e.id, parent: pid, slot });
  }
  const unknownParent = editors.filter(
    (e) =>
      typeof e.parent !== "string" &&
      !links.has(e.id) &&
      typeof e.title === "string" &&
      e.title.endsWith("· 수정"),
  ).length;
  return {
    fullDesigns: fulls.length,
    fullWithEdits,
    links: [...links.values()],
    alreadyLinked,
    missingCopies,
    otherOwner,
    unknownParent,
  };
}

/** 화면·API 에 내보낼 숫자만 (사본 id 는 내보내지 않음) */
export type CopySummary = {
  fullDesigns: number;
  fullWithEdits: number;
  toLink: number;
  alreadyLinked: number;
  missingCopies: number;
  otherOwner: number;
  unknownParent: number;
};
export function copySummary(p: CopyPlan): CopySummary {
  return {
    fullDesigns: p.fullDesigns,
    fullWithEdits: p.fullWithEdits,
    toLink: p.links.length,
    alreadyLinked: p.alreadyLinked,
    missingCopies: p.missingCopies,
    otherOwner: p.otherOwner,
    unknownParent: p.unknownParent,
  };
}
