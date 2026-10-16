import { PHOTO_RESIZE_MAX_EDGE } from "@/lib/shop/limits";

/**
 * 올리기 전에 브라우저에서 사진을 줄인다 (긴 변 2000px, JPEG).
 * - 휴대폰 사진(보통 3~8MB)을 수백 KB 로 줄여서 빨리 올라가고, 손님 페이지도 빨리 열린다.
 * - 그리면서 사진 방향(회전)을 바로잡고, 촬영 위치 같은 숨은 정보도 빠진다.
 *   (서버도 한 번 더 지운다 — 화면 처리는 믿지 않는다)
 * 줄이기에 실패하면(오래된 브라우저 등) 원본을 그대로 보낸다.
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; name: string }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_RESIZE_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    // 투명한 PNG 는 흰 바탕으로
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob) throw new Error("toBlob failed");
    // 줄이지 않아도 되는 작은 사진인데 다시 저장하니 더 커졌으면 원본이 낫다.
    if (scale === 1 && blob.size > file.size && /^image\/(jpeg|png|webp)$/.test(file.type)) {
      return { blob: file, name: file.name };
    }
    return { blob, name: "photo.jpg" };
  } catch {
    return { blob: file, name: file.name };
  }
}
