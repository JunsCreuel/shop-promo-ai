import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/firebase/admin";
import { deleteFile, uploadFile } from "@/lib/firebase/storage";
import type { ShowcaseText } from "./card";
import type { ShowcaseLabel } from "./kinds";

/**
 * 첫 화면 예시 띠 (2026-11-17 사용자 결정, 캠펭 배너 페이지처럼 예시가 옆으로 흐르는 줄).
 * 관리자가 자기 가게 행사 세트 중 이미지 마무리까지 끝난 것을 올린다 (손님 세트는 올라가지 않음).
 * - Firestore showcase/{id} = { storeName, area, caption, productName, headline, imageUrl, visible, createdAt, by, storeId, eventId }
 * - Storage public/showcase/{id}.jpg (storage.rules 의 public/ 읽기 허용을 그대로 씀, 규칙은 안 고침)
 * 그림은 카드 크기에 맞춰 720×900 으로 줄여 저장한다 (첫 화면이 무거워지지 않게).
 *
 * 2026-11-17 범위 재확정(홍보물 5개) 뒤: 첫 화면에는 kind "design" 만 흐른다 — 관리자가 /admin/showcase 에서
 * 다운로드한 결과물 그림(배너·포스터·전단·카드뉴스)을 종류·업종과 함께 올린 것. 그림은 자르지 않고 1200×900 안에 맞춰 줄이고
 * 줄인 크기(w·h)를 같이 저장한다. 예전 세트 카드(kind 없음)는 관리 화면에만 남는다.
 */

const COL = "showcase";
export const SHOWCASE_ID_RE = /^[a-f0-9]{20}$/;
const imagePath = (id: string) => `public/showcase/${id}.jpg`;
/** 첫 화면에 보일 최대 장수 */
export const LANDING_MAX = 16;

export type ShowcaseItem = {
  id: string;
  imageUrl: string;
  visible: boolean;
  createdAt: string;
  by: string;
  /** design = 결과물 그림 (첫 화면에 흐름). 없으면 예전 행사 세트 카드 */
  kind?: "design";
  label?: string;
  industry?: string;
  w?: number;
  h?: number;
  // 아래는 예전 행사 세트 카드
  storeName?: string;
  area?: string;
  storeId?: string;
  eventId?: string;
} & Partial<ShowcaseText>;

/** 첫 화면에 넘기는 값 (관리 정보는 빼고) */
export type ShowcaseCard = { id: string; imageUrl: string; label: string; industry: string; w: number; h: number };

let cache: { at: number; cards: ShowcaseCard[] } | null = null;
const CACHE_MS = 60_000;
const READ_TIMEOUT_MS = 2_000;

export async function listShowcase(): Promise<ShowcaseItem[]> {
  const snap = await db.collection(COL).orderBy("createdAt", "desc").limit(100).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShowcaseItem, "id">) }));
}

/** 첫 화면용: 보이기로 둔 것만, 최근 순, 1분 캐시. 읽기가 안 되면 빈 목록 (첫 화면은 띠 없이 그대로) */
export async function landingShowcase(): Promise<ShowcaseCard[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.cards;
  try {
    // 보이기 + 날짜 순은 복합 색인이 필요해서(App Hosting 이 색인을 올리지 않음) 날짜 순으로 읽고 코드에서 거른다
    // 읽기가 오래 걸리면 첫 화면을 붙잡지 않는다 (2초 넘으면 기본 그림으로)
    const items = await Promise.race([listShowcase(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), READ_TIMEOUT_MS))]);
    const cards = items
      .filter((x) => x.visible && x.kind === "design" && x.w && x.h)
      .slice(0, LANDING_MAX)
      .map((x) => ({ id: x.id, imageUrl: x.imageUrl, label: x.label ?? "", industry: x.industry ?? "", w: x.w ?? 0, h: x.h ?? 0 }));
    cache = { at: Date.now(), cards };
    return cards;
  } catch (e) {
    console.warn("[showcase] 읽기 실패", e instanceof Error ? e.message.slice(0, 120) : "");
    return cache?.cards ?? [];
  }
}

/** 받은 그림(JPEG·PNG)을 카드 크기 JPEG 로. 그림이 아니면 null */
export async function toCardJpeg(data: Buffer): Promise<Buffer | null> {
  try {
    const meta = await sharp(data).metadata();
    if (!meta.width || !meta.height || (meta.format !== "jpeg" && meta.format !== "png")) return null;
    return await sharp(data).resize({ width: 720, height: 900, fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
  } catch {
    return null;
  }
}

/** 결과물 그림(JPEG·PNG)을 자르지 않고 1200×900 안에 맞춰 줄인다. 그림이 아니면 null */
export async function toDesignJpeg(data: Buffer): Promise<{ jpeg: Buffer; w: number; h: number } | null> {
  try {
    const meta = await sharp(data).metadata();
    if (!meta.width || !meta.height || (meta.format !== "jpeg" && meta.format !== "png")) return null;
    const out = await sharp(data).resize({ width: 1200, height: 900, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 84 }).toBuffer({ resolveWithObject: true });
    return { jpeg: out.data, w: out.info.width, h: out.info.height };
  } catch {
    return null;
  }
}

export async function addDesignShowcase(input: { jpeg: Buffer; w: number; h: number; label: ShowcaseLabel; industry: string; by: string }): Promise<ShowcaseItem> {
  const id = randomBytes(10).toString("hex");
  const { url } = await uploadFile(imagePath(id), input.jpeg, "image/jpeg");
  const doc: Omit<ShowcaseItem, "id"> = { kind: "design", label: input.label, industry: input.industry, w: input.w, h: input.h, imageUrl: url, visible: true, createdAt: new Date().toISOString(), by: input.by };
  await db.collection(COL).doc(id).set(doc);
  cache = null;
  return { id, ...doc };
}

export async function addShowcase(input: { jpeg: Buffer; text: ShowcaseText; storeName: string; area: string; by: string; storeId: string; eventId: string }): Promise<ShowcaseItem> {
  const id = randomBytes(10).toString("hex");
  const { url } = await uploadFile(imagePath(id), input.jpeg, "image/jpeg");
  const doc: Omit<ShowcaseItem, "id"> = {
    ...input.text,
    storeName: input.storeName,
    area: input.area,
    imageUrl: url,
    visible: true,
    createdAt: new Date().toISOString(),
    by: input.by,
    storeId: input.storeId,
    eventId: input.eventId,
  };
  await db.collection(COL).doc(id).set(doc);
  cache = null;
  return { id, ...doc };
}

export async function setShowcaseVisible(id: string, visible: boolean): Promise<boolean> {
  if (!SHOWCASE_ID_RE.test(id)) return false;
  const ref = db.collection(COL).doc(id);
  if (!(await ref.get()).exists) return false;
  await ref.update({ visible });
  cache = null;
  return true;
}

export async function removeShowcase(id: string): Promise<boolean> {
  if (!SHOWCASE_ID_RE.test(id)) return false;
  await db.collection(COL).doc(id).delete();
  await deleteFile(imagePath(id)).catch(() => null);
  cache = null;
  return true;
}
