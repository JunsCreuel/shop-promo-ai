import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/firebase/admin";
import { deleteFile, uploadFile } from "@/lib/firebase/storage";
import type { ShowcaseText } from "./card";

/**
 * 첫 화면 예시 띠 (2026-11-17 사용자 결정, 캠펭 배너 페이지처럼 예시가 옆으로 흐르는 줄).
 * 관리자가 자기 가게 행사 세트 중 이미지 마무리까지 끝난 것을 올린다 (손님 세트는 올라가지 않음).
 * - Firestore showcase/{id} = { storeName, area, caption, productName, headline, imageUrl, visible, createdAt, by, storeId, eventId }
 * - Storage public/showcase/{id}.jpg (storage.rules 의 public/ 읽기 허용을 그대로 씀, 규칙은 안 고침)
 * 그림은 카드 크기에 맞춰 720×900 으로 줄여 저장한다 (첫 화면이 무거워지지 않게).
 */

const COL = "showcase";
export const SHOWCASE_ID_RE = /^[a-f0-9]{20}$/;
const imagePath = (id: string) => `public/showcase/${id}.jpg`;
/** 첫 화면에 보일 최대 장수 */
export const LANDING_MAX = 16;

export type ShowcaseItem = ShowcaseText & {
  id: string;
  storeName: string;
  area: string;
  imageUrl: string;
  visible: boolean;
  createdAt: string;
  by: string;
  storeId: string;
  eventId: string;
};

/** 첫 화면에 넘기는 값 (관리 정보는 빼고) */
export type ShowcaseCard = Pick<ShowcaseItem, "id" | "imageUrl" | "caption" | "productName" | "storeName">;

let cache: { at: number; cards: ShowcaseCard[] } | null = null;
const CACHE_MS = 60_000;

export async function listShowcase(): Promise<ShowcaseItem[]> {
  const snap = await db.collection(COL).orderBy("createdAt", "desc").limit(100).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShowcaseItem, "id">) }));
}

/** 첫 화면용: 보이기로 둔 것만, 최근 순, 1분 캐시. 읽기가 안 되면 빈 목록 (첫 화면은 띠 없이 그대로) */
export async function landingShowcase(): Promise<ShowcaseCard[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.cards;
  try {
    // 보이기 + 날짜 순은 복합 색인이 필요해서(App Hosting 이 색인을 올리지 않음) 날짜 순으로 읽고 코드에서 거른다
    const cards = (await listShowcase())
      .filter((x) => x.visible)
      .slice(0, LANDING_MAX)
      .map((x) => ({ id: x.id, imageUrl: x.imageUrl, caption: x.caption, productName: x.productName, storeName: x.storeName }));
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
