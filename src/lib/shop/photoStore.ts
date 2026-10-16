import "server-only";
import { getShop, updateShop } from "@/lib/db";
import { deleteFile, shopPhotoPath, uploadFile } from "@/lib/firebase/storage";
import { HttpError } from "@/lib/http";
import type { PhotoKind, PhotoRole, Shop, ShopPhoto } from "@/lib/types";
import { shortId } from "@/lib/utils/id";
import { inspectImage } from "./imageFile";
import { PHOTO_MAX_COUNT } from "./limits";

/**
 * 가게 사진 올리기·지우기 (서버 전용).
 * 저장 위치: shops/{shopId}/photos/{사진 id}.{jpg|png|webp}  (storage.rules 에서 누구나 읽기 — 공개 페이지용)
 */

const INSPECT_MESSAGES = {
  unsupported: "jpg, png, webp 사진만 올릴 수 있어요.",
  broken: "사진 파일을 읽을 수 없어요. 다른 사진으로 해 주세요.",
  too_small: "사진이 너무 작아요. 가로·세로 200픽셀 이상인 사진을 올려 주세요.",
  too_large: "사진이 너무 커요. 더 작은 사진으로 올려 주세요.",
} as const;

export interface NewPhotoMeta {
  kind: PhotoKind;
  role: PhotoRole;
  note: string;
}

function photoLimitError() {
  return new HttpError(409, "conflict", `사진은 ${PHOTO_MAX_COUNT}장까지 올릴 수 있어요. 안 쓰는 사진을 지운 뒤 올려 주세요.`);
}

/** 사진 하나를 올리고 가게 문서에 더한다. 실패하면 올린 파일을 지운다. */
export async function addShopPhoto(shopId: string, file: Uint8Array, meta: NewPhotoMeta): Promise<{ photo: ShopPhoto; shop: Shop }> {
  const inspected = inspectImage(file);
  if (!inspected.ok) throw new HttpError(400, "invalid_request", INSPECT_MESSAGES[inspected.reason]);
  const image = inspected.image;

  const before = await getShop(shopId);
  if (!before) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
  if (before.photos.length >= PHOTO_MAX_COUNT) throw photoLimitError();

  const id = shortId("p");
  const path = shopPhotoPath(shopId, `${id}.${image.ext}`);
  const { url } = await uploadFile(path, image.data, image.mime);

  try {
    // 올리는 동안 다른 창에서 바뀌었을 수 있으니 저장 직전에 다시 읽는다.
    const latest = await getShop(shopId);
    if (!latest) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    if (latest.photos.length >= PHOTO_MAX_COUNT) throw photoLimitError();

    const sorted = [...latest.photos].sort((a, b) => a.order - b.order);
    // 새 사진을 대표 사진으로 고르면 예전 대표 사진은 "기타"로 (대표 사진은 한 장)
    const others = meta.role === "hero" ? sorted.map((p) => (p.role === "hero" ? { ...p, role: "other" as const } : p)) : sorted;
    const photo: ShopPhoto = {
      id,
      kind: meta.kind,
      role: meta.role,
      note: meta.note,
      storagePath: path,
      url,
      order: others.length + 1,
    };
    const photos = [...others, photo].map((p, index) => ({ ...p, order: index + 1 }));
    const shop = await updateShop(shopId, { photos });
    return { photo, shop };
  } catch (err) {
    await deleteFile(path).catch(() => undefined);
    throw err;
  }
}

/** 사진 하나를 가게 문서와 저장소에서 지운다. */
export async function removeShopPhoto(shopId: string, photoId: string): Promise<Shop> {
  const current = await getShop(shopId);
  if (!current) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
  const target = current.photos.find((p) => p.id === photoId);
  if (!target) throw new HttpError(404, "not_found", "이미 지워진 사진이에요. 새로고침해 주세요.");

  const photos = [...current.photos]
    .filter((p) => p.id !== photoId)
    .sort((a, b) => a.order - b.order)
    .map((p, index) => ({ ...p, order: index + 1 }));
  const shop = await updateShop(shopId, { photos });

  // 혹시 문서에 이상한 경로가 들어 있어도 이 가게의 사진 폴더 밖의 파일은 지우지 않는다.
  if (target.storagePath.startsWith(shopPhotoPath(shopId, "")) && !target.storagePath.includes("..")) {
    await deleteFile(target.storagePath).catch((err) => {
      console.warn("[shop] 사진 파일을 지우지 못했어요 (문서에서는 지움)", { shopId, photoId, err: String(err) });
    });
  }
  return shop;
}
