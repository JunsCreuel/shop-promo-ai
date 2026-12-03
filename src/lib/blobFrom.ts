/**
 * 그림 주소 → Blob (P-009 2026-11-25): 보안 헤더 connect-src 가 data: 를 막아 fetch(data URL) 가 실제 사이트에서 실패했다
 * (블로그 사진·메뉴판·사진 편집기·피드 그림·막 그린 포스터 칸의 다운로드·수정이 파일 0개). 팀장 결정: 보안 헤더는 넓히지 않고
 * data URL 은 fetch 없이 바이트로 푼다. 저장소 주소(같은 사이트 /api/designs/…)는 그대로 fetch.
 * 화면·서버 어디서든 쓰는 순수 함수 (atob·Blob 은 브라우저와 Node 18+ 에 있음).
 */
export function dataUrlToBlob(url: string): Blob {
  const comma = url.indexOf(",");
  const head = comma > 0 ? url.slice(0, comma) : "";
  if (!head.startsWith("data:")) throw new Error("data-url");
  const base64 = head.endsWith(";base64");
  const type = head.slice(5, base64 ? -7 : undefined).split(";")[0] || "application/octet-stream";
  const body = url.slice(comma + 1);
  if (!base64) return new Blob([decodeURIComponent(body)], { type });
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Blob → data URL (그림을 서버로 보낼 때, 화면 전용) */
export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(b);
  });
}

export async function blobFrom(src: string): Promise<Blob> {
  if (src.startsWith("data:")) return dataUrlToBlob(src);
  const res = await fetch(src);
  if (!res.ok) throw new Error(`fetch-${res.status}`);
  return res.blob();
}
