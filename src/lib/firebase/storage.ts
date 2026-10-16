import "server-only";
import { bucket } from "@/lib/firebase/admin";
import { getStorageBucketName } from "@/lib/env";

/**
 * Storage(사진 저장소) 도우미. 파일 올리기는 언제나 서버에서 한다.
 *
 * 경로 규칙
 * - 가게 사진: shops/{shopId}/photos/{파일이름}  ← storage.rules 에서 누구나 읽기 허용
 * - 그 밖의 공개 파일: public/...                ← 누구나 읽기 허용
 * - 나머지 경로는 브라우저에서 읽을 수 없다.
 */

export function shopPhotoPath(shopId: string, fileName: string): string {
  return `shops/${shopId}/photos/${fileName}`;
}

/** 파일을 올리고 { path, url } 을 돌려준다. url 은 공개 경로일 때만 브라우저에서 열린다. */
export async function uploadFile(
  path: string,
  data: Buffer | Uint8Array,
  contentType: string,
): Promise<{ path: string; url: string }> {
  await bucket.file(path).save(Buffer.from(data), {
    contentType,
    resumable: false, // 작은 파일은 한 번에 올리는 편이 빠르고 에뮬레이터와도 잘 맞는다.
    metadata: { cacheControl: "public, max-age=31536000" },
  });
  return { path, url: publicUrl(path) };
}

export async function deleteFile(path: string): Promise<void> {
  await bucket.file(path).delete({ ignoreNotFound: true });
}

/**
 * 공개 경로 파일의 주소.
 * - 에뮬레이터: http://127.0.0.1:9199/v0/b/{버킷}/o/{경로}?alt=media
 * - 배포:       https://firebasestorage.googleapis.com/v0/b/{버킷}/o/{경로}?alt=media
 */
export function publicUrl(path: string): string {
  const bucketName = getStorageBucketName();
  const encodedPath = encodeURIComponent(path);
  const emulatorHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const origin = emulatorHost ? `http://${emulatorHost}` : "https://firebasestorage.googleapis.com";
  return `${origin}/v0/b/${bucketName}/o/${encodedPath}?alt=media`;
}
