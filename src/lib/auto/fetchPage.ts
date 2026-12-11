import "server-only";
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";

/**
 * 원장님이 넣은 가게 홈페이지 주소를 서버가 대신 열어 글만 뽑아 온다.
 *
 * 보안 (우리 서버가 남의 내부망을 들여다보는 통로가 되지 않게):
 * - http/https, 포트 80·443 만
 * - 주소를 IP 로 바꾼 뒤 내부·사설·예약 IP 면 거절. 실제 연결도 검사한 그 IP 로만 한다 (DNS 바꿔치기 방지)
 * - 다른 주소로 넘기기(redirect)는 3번까지, 넘어갈 때마다 다시 검사
 * - 전체 8초, 1.5MB 까지만 읽고, HTML·글 문서만 받는다
 * - 네이버 플레이스는 열지 않는다 (공식 검색 API 로 따로 처리하기로 함)
 */

export type PageResult =
  | { ok: true; url: string; title: string; text: string }
  | {
      ok: false;
      reason:
        | "naver"
        | "invalid"
        | "blocked"
        | "timeout"
        | "too_large"
        | "not_html"
        | "http_error"
        | "network";
    };

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;
const MAX_TEXT = 12_000;

export function isNaverPlace(href: string): boolean {
  try {
    const h = new URL(href).hostname.toLowerCase();
    return (
      h === "naver.me" ||
      h.endsWith(".naver.me") ||
      h.endsWith("place.naver.com") ||
      h === "map.naver.com" ||
      h.endsWith(".map.naver.com")
    );
  } catch {
    return false;
  }
}

/** 내부·사설·예약 IP 인지 */
export function isBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedIp(mapped[1]);
    return (
      v === "::" ||
      v === "::1" ||
      v.startsWith("fc") ||
      v.startsWith("fd") ||
      /^fe[89ab]/.test(v) ||
      v.startsWith("ff") ||
      v.startsWith("64:ff9b")
    );
  }
  return true;
}

/** 연결할 때 쓰는 이름풀이: 막힌 IP 가 하나라도 섞이면 거절 */
function safeLookup(
  hostname: string,
  options: unknown,
  callback: (
    err: Error | null,
    address: string | { address: string; family: number }[],
    family?: number,
  ) => void,
) {
  lookup(hostname, { all: true })
    .then((addrs) => {
      if (!addrs.length || addrs.some((a) => isBlockedIp(a.address))) throw new Error("blocked_ip");
      const opts = options as { all?: boolean };
      if (opts?.all) callback(null, addrs);
      else callback(null, addrs[0].address, addrs[0].family);
    })
    .catch((e: Error) => callback(e, ""));
}

function checkUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (u.username || u.password) return null;
  const port = u.port ? Number(u.port) : u.protocol === "https:" ? 443 : 80;
  if (port !== 80 && port !== 443) return null;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isBlockedIp(host)) return null;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  )
    return null;
  return u;
}

type Raw = { status: number; location: string | null; type: string; body: Buffer };

function requestOnce(u: URL, deadline: number): Promise<Raw> {
  return new Promise((resolve, reject) => {
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(
      u,
      {
        method: "GET",
        lookup: safeLookup as unknown as net.LookupFunction,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; ShopPromoBot/1.0)",
          accept: "text/html,text/plain;q=0.9",
          "accept-language": "ko,en;q=0.5",
        },
        timeout: Math.max(1, deadline - Date.now()),
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_BYTES) {
            req.destroy(new Error("too_large"));
            return;
          }
          chunks.push(c);
        });
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            location: (res.headers.location as string | undefined) ?? null,
            type: String(res.headers["content-type"] ?? ""),
            body: Buffer.concat(chunks),
          }),
        );
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

function decode(body: Buffer, type: string): string {
  const head = body.subarray(0, 4096).toString("latin1");
  const charset = (
    type.match(/charset=([\w-]+)/i)?.[1] ??
    head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ??
    "utf-8"
  ).toLowerCase();
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

/** HTML 에서 사람이 읽는 글만 남긴다 */
export function htmlToText(html: string): { title: string; text: string } {
  const pick = (re: RegExp) => html.match(re)?.[1]?.trim() ?? "";
  const title = pick(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metas = [
    pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i),
    pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)/i),
    pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)/i),
  ].filter(Boolean);
  const body = html
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  return { title: title.slice(0, 200), text: [...metas, body].join("\n").slice(0, MAX_TEXT) };
}

export async function fetchPageText(raw: string): Promise<PageResult> {
  if (isNaverPlace(raw)) return { ok: false, reason: "naver" };
  let u = checkUrl(raw);
  if (!u) return { ok: false, reason: "invalid" };
  const deadline = Date.now() + TIMEOUT_MS;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await requestOnce(u, deadline);
      if (res.status >= 300 && res.status < 400 && res.location) {
        const next = checkUrl(new URL(res.location, u).toString());
        if (!next) return { ok: false, reason: "blocked" };
        if (isNaverPlace(next.toString())) return { ok: false, reason: "naver" };
        u = next;
        continue;
      }
      if (res.status < 200 || res.status >= 300) return { ok: false, reason: "http_error" };
      if (!/text\/html|text\/plain|application\/xhtml/i.test(res.type))
        return { ok: false, reason: "not_html" };
      const { title, text } = htmlToText(decode(res.body, res.type));
      return { ok: true, url: u.toString(), title, text };
    }
    return { ok: false, reason: "blocked" };
  } catch (e) {
    const m = (e as Error)?.message;
    if (m === "timeout") return { ok: false, reason: "timeout" };
    if (m === "too_large") return { ok: false, reason: "too_large" };
    if (m === "blocked_ip") return { ok: false, reason: "blocked" };
    return { ok: false, reason: "network" };
  }
}
