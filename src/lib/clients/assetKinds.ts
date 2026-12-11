/** 관리 가게 자료 (로고 · 가게 사진) — 화면 · 서버가 같이 쓰는 값 */
export type AssetKind = "logo" | "photo";
export type ClientAsset = { id: string; kind: AssetKind; at: string };

export const ASSET_MAX: Readonly<Record<AssetKind, number>> = { logo: 4, photo: 40 };
export const ASSET_ID = /^[A-Za-z0-9]{10,40}$/;
/** 올리는 그림 한 장 한도 (원본) */
export const ASSET_BYTES = 12 * 1024 * 1024;

/** 관리자 화면 · 만들기 화면이 부르는 그림 주소 */
export const assetUrl = (clientId: string, assetId: string) =>
  `/api/clients/assets/${assetId}?client=${clientId}`;
