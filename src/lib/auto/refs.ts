import "server-only";
import { randomBytes } from "node:crypto";
import { db, bucket } from "@/lib/firebase/admin";

/**
 * 실제 상용 배너 레퍼런스 모음 (2026-10-26 사용자 지시 "실제로 쓰이는 배너 디자인을 참고해서").
 * 관리자가 모은 배너 사진을 올려 두면 AI 검수가 비슷한 업종·모양 2장을 함께 보고
 * "상용 배너 수준"과 비교해 위계·크기 대비·여백·대비를 고친다.
 * - 사진은 손님에게 보여 주지 않고(관리자 화면에서만 봄) 따라 그리지도 않는다. 원리 비교에만 쓴다.
 * - Firestore bannerRefs/{id} = { group, shape, note, createdAt }, Storage bannerRefs/{id}.jpg
 */

export const REF_GROUPS = [
  { id: "beauty", label: "뷰티·관리샵" },
  { id: "food", label: "음식점·카페" },
  { id: "fitness", label: "헬스·운동" },
  { id: "clinic", label: "병원·학원" },
  { id: "event", label: "행사·설명회" },
  { id: "etc", label: "기타" },
] as const;
export type RefGroup = (typeof REF_GROUPS)[number]["id"];
export const REF_GROUP_IDS = REF_GROUPS.map((g) => g.id) as [RefGroup, ...RefGroup[]];

export const REF_SHAPES = [
  { id: "tall", label: "X배너 (아주 긴 세로)" },
  { id: "portrait", label: "포스터 (세로)" },
  { id: "landscape", label: "현수막 (가로)" },
  { id: "square", label: "정사각" },
] as const;
export type RefShape = (typeof REF_SHAPES)[number]["id"];
export const REF_SHAPE_IDS = REF_SHAPES.map((s) => s.id) as [RefShape, ...RefShape[]];

export type BannerRef = {
  id: string;
  group: RefGroup;
  shape: RefShape;
  note: string;
  createdAt: string;
};

const COL = "bannerRefs";
const path = (id: string) => `${COL}/${id}.jpg`;

export function shapeOf(w: number, h: number): RefShape {
  const r = h / w;
  if (r >= 2) return "tall";
  if (r >= 1.2) return "portrait";
  if (r <= 0.8) return "landscape";
  return "square";
}

/** AI 가 정한 업종(영문)으로 레퍼런스 묶음 고르기 */
export function groupOf(industry: string): RefGroup {
  const t = industry.toLowerCase();
  if (/skin|esthetic|aesthetic|spa|beauty|nail|hair|salon|lash|brow|wax|massage|makeup/.test(t))
    return "beauty";
  if (
    /restaurant|cafe|coffee|food|bakery|dessert|bar|pub|kitchen|bbq|noodle|chicken|pizza|bistro|dining|sushi|tea/.test(
      t,
    )
  )
    return "food";
  if (/gym|fitness|pilates|yoga|crossfit|boxing|sport|dance|swim|golf/.test(t)) return "fitness";
  if (
    /clinic|hospital|dental|medical|oriental|academy|school|tutor|education|study|english|math/.test(
      t,
    )
  )
    return "clinic";
  return "etc";
}

export async function listRefs(): Promise<BannerRef[]> {
  const snap = await db.collection(COL).orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BannerRef, "id">) }));
}

export async function addRef(input: {
  data: Buffer;
  group: RefGroup;
  shape: RefShape;
  note: string;
}): Promise<BannerRef> {
  const id = randomBytes(10).toString("hex");
  await bucket
    .file(path(id))
    .save(input.data, {
      contentType: "image/jpeg",
      resumable: false,
      metadata: { cacheControl: "private, max-age=31536000" },
    });
  const ref: Omit<BannerRef, "id"> = {
    group: input.group,
    shape: input.shape,
    note: input.note,
    createdAt: new Date().toISOString(),
  };
  await db.collection(COL).doc(id).set(ref);
  return { id, ...ref };
}

export async function removeRef(id: string): Promise<void> {
  if (!/^[a-f0-9]{20}$/.test(id)) return;
  await db.collection(COL).doc(id).delete();
  await bucket
    .file(path(id))
    .delete()
    .catch(() => null);
}

export async function refImage(id: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{20}$/.test(id)) return null;
  const [buf] = await bucket
    .file(path(id))
    .download()
    .catch(() => [null] as const);
  return buf ?? null;
}

/**
 * 검수에 같이 보여 줄 레퍼런스 (최대 n장): 같은 업종·같은 모양 → 같은 모양 아무 업종 → 같은 업종 순서로, 섞어서 고른다.
 * 하나도 없으면 빈 배열 (레퍼런스 없이 원칙만으로 검수).
 */
export async function pickRefs(
  group: RefGroup,
  shape: RefShape,
  n = 2,
): Promise<{ ref: BannerRef; data: string }[]> {
  let all: BannerRef[];
  try {
    all = await listRefs();
  } catch {
    return [];
  }
  const shuffle = <T>(a: T[]) =>
    a
      .map((v) => [Math.random(), v] as const)
      .sort((x, y) => x[0] - y[0])
      .map(([, v]) => v);
  const tiers = [
    all.filter((r) => r.group === group && r.shape === shape),
    all.filter((r) => r.shape === shape && r.group !== group),
    all.filter((r) => r.group === group && r.shape !== shape),
  ];
  const picked: BannerRef[] = [];
  for (const t of tiers)
    for (const r of shuffle(t)) if (picked.length < n && !picked.includes(r)) picked.push(r);
  const out = await Promise.all(picked.map(async (ref) => ({ ref, buf: await refImage(ref.id) })));
  return out.flatMap(({ ref, buf }) => (buf ? [{ ref, data: buf.toString("base64") }] : []));
}
