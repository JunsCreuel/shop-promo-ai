import "server-only";
import {
  adoptedTextSchema,
  bannersContentSchema,
  landingContentSchema,
  type BannerSize,
  type BannerType,
  type BannersContent,
  type CopySource,
  type LandingContent,
} from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { bannersDoc, landingDoc } from "./collections";
import { bannerKey } from "./contentKeys";
import { parseWith } from "./parse";

/**
 * shops/{shopId}/content/landing, content/banners 저장소 (채택된 문구).
 *
 * slotId 에 점(.)이 있어도 안전하도록 set(..., { merge: true }) 로 저장한다.
 * (set 의 객체 키는 "필드 이름"으로 다뤄져서 점이 경로로 해석되지 않는다.)
 */

export interface AdoptTextInput {
  text: string;
  source: CopySource;
  generationId?: string | null;
}

// ── 랜딩 ──

export async function getLandingContent(shopId: string): Promise<LandingContent | null> {
  const snap = await landingDoc(shopId).get();
  return snap.exists
    ? parseWith(landingContentSchema, snap.data(), `shops/${shopId}/content/landing`)
    : null;
}

/** 칸 하나의 채택 문구를 저장한다. 원장님이 직접 고친 칸은 source: "owner". */
export async function setLandingSlot(
  shopId: string,
  slotId: string,
  input: AdoptTextInput,
): Promise<void> {
  await setLandingSlots(shopId, { [slotId]: input });
}

/** 여러 칸을 한 번에 저장한다. templateId 를 주면 같이 기록한다. */
export async function setLandingSlots(
  shopId: string,
  values: Record<string, AdoptTextInput>,
  options: { templateId?: string } = {},
): Promise<void> {
  const now = nowIso();
  const slots = Object.fromEntries(
    Object.entries(values).map(([slotId, v]) => [
      slotId,
      adoptedTextSchema.parse({ ...v, updatedAt: now }),
    ]),
  );
  await landingDoc(shopId).set(
    { slots, updatedAt: now, ...(options.templateId ? { templateId: options.templateId } : {}) },
    { merge: true },
  );
}

// ── 배너 ──

export async function getBannersContent(shopId: string): Promise<BannersContent | null> {
  const snap = await bannersDoc(shopId).get();
  return snap.exists
    ? parseWith(bannersContentSchema, snap.data(), `shops/${shopId}/content/banners`)
    : null;
}

/** 배너 칸 하나만 저장한다 (원장님이 한 칸만 고칠 때). 배너가 없으면 새로 만든다. */
export async function setBannerSlot(
  shopId: string,
  where: { bannerType: BannerType; targetId?: string; size: BannerSize; slotId: string },
  input: AdoptTextInput,
): Promise<void> {
  const now = nowIso();
  const key = bannerKey(where.bannerType, where.targetId);
  const text = adoptedTextSchema.parse({ ...input, updatedAt: now });
  await bannersDoc(shopId).set(
    {
      banners: {
        [key]: {
          bannerType: where.bannerType,
          targetId: where.targetId && where.targetId.length > 0 ? where.targetId : where.bannerType,
          sizes: { [where.size]: { [where.slotId]: text } },
          updatedAt: now,
        },
      },
      updatedAt: now,
    },
    { merge: true },
  );
}
