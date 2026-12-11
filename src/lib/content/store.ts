import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { db } from "@/lib/firebase/admin";
import { DEFAULT_AI_DATA, REFERENCE_GROUPS, type AiData } from "@/lib/auto/references";

/**
 * 관리자가 화면에서 바로 고치는 내용 (코드·배포 없이 바로 반영).
 *
 * siteContent/main = {
 *   texts: { "faq.0.q": "…" }        첫 화면 글자 (없는 키는 코드 기본값)
 *   lists: { heroLines: [], examples: [] }  첫 화면 질문 문장 · 예시 문장
 *   ai: AiData                          AI 가 참고하는 레퍼런스·광고 멘트
 *   updatedAt, updatedBy
 * }
 * 서버 인스턴스마다 30초 캐시. 고치면 그 인스턴스 캐시는 바로 비운다.
 */

const DOC = db.collection("siteContent").doc("main");
const TTL = 30_000;

export const TEXT_KEY = /^[a-z0-9_.-]{1,60}$/;
const line = (max: number) => z.string().trim().min(1).max(max);
export const listsSchema = z.object({
  heroLines: z.array(line(40)).max(10),
  examples: z.array(line(200)).max(20),
});
export type SiteLists = z.infer<typeof listsSchema>;

const GROUP_IDS = REFERENCE_GROUPS.map((g) => g.id) as [
  AiData["groups"][number]["id"],
  ...AiData["groups"][number]["id"][],
];
const field = (max: number) => z.string().trim().max(max);
export const aiDataSchema = z.object({
  principles: z.array(line(300)).max(20),
  techniques: z.array(line(400)).max(10),
  groups: z
    .array(
      z.object({
        id: z.enum(GROUP_IDS),
        name: line(40),
        industry: z.enum(["관리샵", "음식점", "행사"]),
        tone: z.enum(["calm", "bold"]),
        when: field(300),
        principles: z.array(line(300)).max(12),
      }),
    )
    .max(GROUP_IDS.length),
  patterns: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        group: z.enum(GROUP_IDS),
        name: line(40),
        fits: field(200),
        flow: field(400),
        color: field(200),
        type: field(200),
        devices: field(200),
      }),
    )
    .max(40),
  copies: z.array(z.object({ text: line(80), tag: field(30) })).max(300),
  trends: z.array(line(400)).max(20),
});

export type SiteContent = { texts: Record<string, string>; lists: Partial<SiteLists>; ai: AiData };

let cache: { at: number; value: SiteContent } | null = null;

function clean(raw: Record<string, unknown> | undefined): SiteContent {
  const texts: Record<string, string> = {};
  const t = raw?.texts;
  if (t && typeof t === "object")
    for (const [k, v] of Object.entries(t))
      if (TEXT_KEY.test(k) && typeof v === "string") texts[k] = v;
  const lists = listsSchema.partial().safeParse(raw?.lists ?? {});
  const ai = aiDataSchema.partial().safeParse(raw?.ai ?? {});
  // 저장된 AI 데이터가 어긋났으면 칸마다 기본값으로 (사이트가 멈추지 않게)
  return {
    texts,
    lists: lists.success ? lists.data : {},
    ai: withNewGroups({ ...DEFAULT_AI_DATA, ...(ai.success ? ai.data : {}) }),
  };
}

/** 저장해 둔 데이터보다 나중에 코드에 생긴 묶음(예: 행사·설명회형)은 그 패턴과 함께 붙인다 */
function withNewGroups(d: AiData): AiData {
  const missing = DEFAULT_AI_DATA.groups.filter((g) => !d.groups.some((x) => x.id === g.id));
  if (!missing.length) return d;
  const ids = new Set(missing.map((g) => g.id));
  return {
    ...d,
    groups: [...d.groups, ...missing],
    patterns: [...d.patterns, ...DEFAULT_AI_DATA.patterns.filter((p) => ids.has(p.group))],
  };
}

export async function getSiteContent(): Promise<SiteContent> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  try {
    // 첫 화면이 Firestore 를 오래 기다리지 않게 3초 넘으면 기본값으로
    const snap = await Promise.race([
      DOC.get(),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000)),
    ]);
    const value = clean(snap.data());
    cache = { at: Date.now(), value };
    return value;
  } catch (e) {
    // 읽기 실패해도 화면·AI 는 기본값으로 돈다
    console.warn("[content] 읽기 실패", e instanceof Error ? e.message.slice(0, 120) : "");
    return cache?.value ?? { texts: {}, lists: {}, ai: DEFAULT_AI_DATA };
  }
}

/** 첫 화면 글자 하나 고치기. 빈 글이면 기본값으로 되돌린다 */
export async function setSiteText(key: string, value: string, by: string): Promise<void> {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(DOC);
    const texts = { ...((snap.data()?.texts as Record<string, string> | undefined) ?? {}) };
    if (value.trim()) texts[key] = value;
    else delete texts[key];
    tx.set(DOC, { texts, updatedAt: new Date().toISOString(), updatedBy: by }, { merge: true });
  });
  cache = null;
}

/** 목록·AI 데이터 저장. null 이면 그 칸을 기본값으로 되돌린다 */
export async function setSiteData(
  patch: { lists?: Partial<SiteLists> | null; ai?: AiData | null },
  by: string,
): Promise<void> {
  const data: Record<string, unknown> = { updatedAt: new Date().toISOString(), updatedBy: by };
  if (patch.lists !== undefined) data.lists = patch.lists ?? FieldValue.delete();
  if (patch.ai !== undefined) data.ai = patch.ai ?? FieldValue.delete();
  await DOC.set(data, { merge: true });
  cache = null;
}
