import "server-only";
import sharp from "sharp";
import { bucket, db } from "@/lib/firebase/admin";
import { CLIENT_ID } from "./clients";
import { ASSET_ID, ASSET_MAX, type AssetKind, type ClientAsset } from "./assetKinds";

/**
 * 관리 가게 자료 (로고 · 가게 사진). 담당자가 가게 화면에 올려 두면 그 가게로 만들 때 + 판에서 눌러 넣는다.
 * clients/{id}/assets/{assetId} = { kind, at } · 그림은 저장소 clients/{id}/assets/{assetId}.png|jpg (가게를 지우면 같이 지움)
 */
const col = (id: string) => db.collection("clients").doc(id).collection("assets");
const file = (id: string, assetId: string, kind: AssetKind) =>
  `clients/${id}/assets/${assetId}.${kind === "logo" ? "png" : "jpg"}`;

export async function listAssets(id: string): Promise<ClientAsset[]> {
  if (!CLIENT_ID.test(id)) return [];
  const snap = await col(id).get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      kind: (d.get("kind") === "logo" ? "logo" : "photo") as AssetKind,
      at: String(d.get("at") ?? ""),
    }))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** 올린 그림을 다듬어 저장: 로고 = 긴 변 1200 PNG(투명 그대로) · 사진 = 긴 변 2400 JPG. 종류마다 개수 한도를 넘으면 null */
export async function addAsset(
  id: string,
  kind: AssetKind,
  buf: Buffer,
): Promise<ClientAsset | null> {
  if (!CLIENT_ID.test(id)) return null;
  const have = (await listAssets(id)).filter((a) => a.kind === kind).length;
  if (have >= ASSET_MAX[kind]) return null;
  const img = sharp(buf, { failOn: "error" }).rotate();
  const out =
    kind === "logo"
      ? await img.resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).png().toBuffer()
      : await img
          .resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
          .flatten({ background: "#ffffff" })
          .jpeg({ quality: 88 })
          .toBuffer();
  const ref = col(id).doc();
  await bucket
    .file(file(id, ref.id, kind))
    .save(out, {
      contentType: kind === "logo" ? "image/png" : "image/jpeg",
      resumable: false,
      metadata: { cacheControl: "private, max-age=31536000" },
    });
  const at = new Date().toISOString();
  await ref.set({ kind, at });
  return { id: ref.id, kind, at };
}

export async function assetPicture(
  id: string,
  assetId: string,
): Promise<{ buf: Buffer; type: string } | null> {
  if (!CLIENT_ID.test(id) || !ASSET_ID.test(assetId)) return null;
  const snap = await col(id).doc(assetId).get();
  if (!snap.exists) return null;
  const kind = snap.get("kind") === "logo" ? "logo" : "photo";
  const [buf] = await bucket
    .file(file(id, assetId, kind))
    .download()
    .catch(() => [null] as const);
  return buf ? { buf, type: kind === "logo" ? "image/png" : "image/jpeg" } : null;
}

export async function deleteAsset(id: string, assetId: string): Promise<boolean> {
  if (!CLIENT_ID.test(id) || !ASSET_ID.test(assetId)) return false;
  const ref = col(id).doc(assetId);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await bucket
    .file(file(id, assetId, snap.get("kind") === "logo" ? "logo" : "photo"))
    .delete({ ignoreNotFound: true });
  await ref.delete();
  return true;
}
