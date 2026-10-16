/**
 * 요청한 사람의 IP 주소 (속도 제한 열쇠용).
 * 배포 환경(Vercel, Firebase App Hosting)은 앞단 프록시가 x-forwarded-for 맨 앞에 실제 IP 를 넣는다.
 * 알 수 없으면 "unknown" (같은 열쇠로 묶여서 더 엄격해진다).
 */
export function clientIpFrom(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  return "unknown";
}
