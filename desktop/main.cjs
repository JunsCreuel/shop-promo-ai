// PROMO 스튜디오 본체: 창 · 작업 저장 · 로그인 · 사이트 제작 화면 끼워 넣기
const { app, BrowserWindow, WebContentsView, dialog, ipcMain, protocol, session, shell } = require("electron");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { Readable } = require("node:stream");
const { cleanState, cleanCommand } = require("./bridge.cjs");

// 시험할 때만 이 컴퓨터 안의 가짜 사이트로
const SITE = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.PROMO_STUDIO_SITE ?? "") ? process.env.PROMO_STUDIO_SITE : "https://shop-promo-ai--promo-511816.asia-east1.hosted.app";
const SECURE = SITE.startsWith("https:");
const PAGES = { poster: "/create", cards: "/create/cards", blog: "/create/blog", designs: "/designs" };
const DIST = path.join(__dirname, "dist");
const ID = /^[0-9a-f-]{36}$/;
const FILE = /^[0-9a-f-]{36}\.[a-z0-9]{1,5}$/;
const MEDIA = ["jpg", "jpeg", "png", "webp", "gif", "mp4", "mov", "m4v", "webm"];
// 작업자가 보낸 파일. 화면에 보이는 것은 그림뿐이고 나머지는 시안에 붙여 둔다
const BACKS = ["jpg", "jpeg", "png", "webp", "pdf", "ai", "psd", "eps", "svg", "indd", "zip"];
const MUSIC = ["mp3", "m4a", "wav", "aac", "ogg"];
const MIME = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", woff: "font/woff", woff2: "font/woff2", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg" };
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

// 시험할 때는 작업 폴더를 따로 둔다
if (process.env.PROMO_STUDIO_HOME) app.setPath("userData", path.join(process.env.PROMO_STUDIO_HOME, "app"));
const BASE = () => path.join(process.env.PROMO_STUDIO_HOME || app.getPath("documents"), "PROMO 스튜디오");
const ROOT = () => path.join(BASE(), "작업");
const REFS = () => path.join(BASE(), "참고 영상");
const SHOPS = () => path.join(BASE(), "가게 의견");

protocol.registerSchemesAsPrivileged([{ scheme: "promo", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
/** 열어 둔 사이트 화면들. 다른 결과물에 다녀와도 보던 장 · 문단이 그대로 남는다 */
const sites = new Set();
/** 지금 보이는 사이트 화면 */
let shown = null;
const KEEP_SITES = 4;
const siteSession = () => session.fromPartition("persist:promo-site");

// ── 파일 내주기: 화면(dist)과 작업 폴더의 사진 · 영상. 영상은 원하는 자리부터 읽게 나눠 준다
async function serve(request) {
  const url = new URL(request.url);
  const parts = decodeURIComponent(url.pathname).split("/").filter(Boolean);
  let file;
  if (parts[0] === "media" || parts[0] === "refs") {
    if (parts.length !== 3 || !ID.test(parts[1]) || !FILE.test(parts[2])) return new Response(null, { status: 404 });
    file = path.join(parts[0] === "refs" ? REFS() : ROOT(), parts[1], parts[2]);
  } else {
    file = path.join(DIST, ...(parts.length ? parts : ["index.html"]));
    if (!file.startsWith(DIST + path.sep)) return new Response(null, { status: 404 });
  }
  const stat = await fsp.stat(file).catch(() => null);
  if (!stat?.isFile()) return new Response(null, { status: 404 });
  const headers = { "content-type": MIME[path.extname(file).slice(1).toLowerCase()] ?? "application/octet-stream", "accept-ranges": "bytes", "content-security-policy": CSP };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  let start = 0;
  let end = stat.size - 1;
  if (range) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else start = Math.max(0, stat.size - Number(range[2]));
    if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${stat.size}` } });
    headers["content-range"] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers["content-length"] = String(stat.size ? end - start + 1 : 0);
  const body = stat.size ? Readable.toWeb(fs.createReadStream(file, { start, end })) : null;
  return new Response(body, { status: range ? 206 : 200, headers });
}

// ── 작업(프로젝트): 폴더 하나 = project.json + 넣은 파일 사본
const dirOf = (id, root = ROOT()) => {
  if (typeof id !== "string" || !ID.test(id)) throw new Error("작업을 찾을 수 없어요.");
  return path.join(root, id);
};
async function readProject(id) {
  return JSON.parse(await fsp.readFile(path.join(dirOf(id), "project.json"), "utf8"));
}
function projectText(p) {
  if (!p || typeof p !== "object" || !ID.test(p.id)) throw new Error("저장하지 못했어요.");
  return JSON.stringify({ ...p, updatedAt: new Date().toISOString() });
}
// 쓰다가 꺼져도 예전 내용이 남게 새 파일에 쓰고 이름을 바꾼다
// rev = 화면이 붙인 수정 번호. 더 새 것을 이미 썼으면 늦게 온 예전 것은 버린다
const wrote = new Map();
function saveNow(p, rev = 0) {
  const text = projectText(p);
  if (rev && rev < (wrote.get(p.id) ?? 0)) return;
  writeSafe(path.join(dirOf(p.id), "project.json"), text);
  if (rev) wrote.set(p.id, rev);
}
function writeSafe(to, text) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(`${to}.new`, text);
  fs.renameSync(`${to}.new`, to);
}
async function listProjects() {
  const names = await fsp.readdir(ROOT()).catch(() => []);
  const rows = await Promise.all(names.filter((n) => ID.test(n)).map((id) => readProject(id).then(rowOf).catch(() => null)));
  return rows.filter(Boolean).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
/** 목록에 크게 보일 원본 한 화면: 고른 장면, 없으면 첫 장면이나 첫 자료 */
function frameOf(p, cut) {
  const cuts = p.edit?.cuts ?? [];
  const c = cuts.find((x) => x.id === cut) ?? cuts[0];
  const file = c?.source ?? p.sources?.[0]?.id;
  return FILE.test(file ?? "") ? { file, at: c ? c.from + Math.min(0.4, c.seconds / 2) : 0 } : null;
}
function rowOf(p) {
  const versions = p.versions ?? [];
  const last = versions[versions.length - 1];
  return {
    id: p.id,
    name: p.name,
    updatedAt: p.updatedAt,
    cover: p.cover ?? "",
    shop: p.brief?.shop ?? "",
    about: { industry: p.brief?.industry ?? "cafe", address: p.brief?.address ?? "", hours: p.brief?.hours ?? "", contact: p.brief?.contact ?? "" },
    until: p.brief?.until ?? "",
    channels: p.channels ?? ["reels"],
    chat: Boolean(p.chatAt),
    asks: (p.asks ?? []).filter((a) => !a.done).length,
    open: (p.asks ?? []).filter((a) => !a.done).slice(0, 3).map((a) => ({ id: a.id, text: a.text, at: a.at, frame: frameOf(p, a.cut) })),
    frame: frameOf(p),
    media: (p.sources ?? []).filter((s) => FILE.test(s.id)).map((s) => ({ id: s.id, name: s.name, kind: s.kind, thumb: s.thumb ?? "", shows: s.shows ?? "" })),
    reel: Boolean(p.edit?.cuts?.length),
    seconds: (p.edit?.cuts ?? []).reduce((n, c) => n + (Number(c.seconds) || 0), 0),
    poster: p.poster ? { band: p.poster.band, saves: (p.poster.saves ?? []).map((s) => ({ n: s.n, out: s.out, at: s.at, thumb: s.thumb })) } : null,
    draft: (p.drafts ?? []).filter((d) => FILE.test(d.file)).map((d) => ({ n: d.n, file: d.file })).pop() ?? null,
    words: String(p.brief?.notice ?? "").slice(0, 200),
    version: last ? { n: last.n, ok: Boolean(last.ok) } : null,
    linked: versions.some((v) => v.link),
    shape: p.shape ?? null,
  };
}
// 작업 폴더에 쓸 수 없을 때 다른 곳에 통째로 남긴다 (원본 파일까지)
async function saveCopy(p) {
  const text = projectText(p);
  const r = await dialog.showOpenDialog(win, { title: "사본을 저장할 폴더", properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths[0]) return null;
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const to = path.join(r.filePaths[0], `${String(p.name).replace(/[\\/:*?"<>|]/g, "").trim() || "작업"} 사본 ${stamp}`);
  await fsp.mkdir(to, { recursive: true });
  await fsp.writeFile(path.join(to, "project.json"), text);
  await copyMedia(dirOf(p.id), to);
  return to;
}
async function copyMedia(from, to, skip = []) {
  const files = await fsp.readdir(from).catch(() => []);
  for (const f of files) if (FILE.test(f) && !skip.includes(f)) await fsp.copyFile(path.join(from, f), path.join(to, f));
}
/** 폴더(사본 · 지난 작업)를 새 작업으로 옮겨 온다. 예전 것은 그대로 둔다 */
async function bringIn(from, change) {
  const p = JSON.parse(await fsp.readFile(path.join(from, "project.json"), "utf8"));
  const next = { ...p, ...change(p), id: randomUUID() };
  await fsp.mkdir(dirOf(next.id), { recursive: true });
  const kept = new Set((next.drafts ?? []).flatMap(filesOf));
  await copyMedia(from, dirOf(next.id), (p.drafts ?? []).flatMap(filesOf).filter((f) => !kept.has(f)));
  saveNow(next);
  return next.id;
}
/** 시안의 그림과 같이 붙여 둔 작업 파일 */
const filesOf = (d) => [d.file, ...(d.files ?? []).map((f) => f.file)];
const plain = (name, or) => String(name ?? "").replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80).replace(/[. ]+$/, "") || or;
async function copyIn(id, files, kinds, root) {
  const dir = dirOf(id, root);
  // 고르다 만 새 작업에 빈 폴더가 남지 않게
  if (files.length) await fsp.mkdir(dir, { recursive: true });
  const out = [];
  for (const from of files) {
    const ext = path.extname(from).slice(1).toLowerCase();
    if (!kinds.includes(ext)) {
      out.push({ name: path.basename(from), error: true });
      continue;
    }
    const file = `${randomUUID()}.${ext}`;
    await fsp.copyFile(from, path.join(dir, file));
    out.push({ file, name: path.basename(from) });
  }
  return out;
}

// ── 로그인: 평소 쓰는 브라우저에서 확인하고 이 컴퓨터로 돌아온다 (비밀번호는 프로그램을 거치지 않는다)
async function cookie() {
  const [c] = await siteSession().cookies.get({ url: SITE, name: "__session" });
  return c?.value ?? "";
}
const connected = async () => Boolean(await cookie());
async function tell() {
  win?.webContents.send("account", await connected());
}
/** 로그인이 풀림. 만들던 대화는 열어 둔 채로 두어 다시 로그인하면 그대로 이어 간다 */
async function forget() {
  await siteSession().cookies.remove(SITE, "__session");
  await tell();
}
let waiting = null;
async function login() {
  waiting?.close();
  const verifier = randomBytes(32).toString("base64url");
  const state = randomBytes(32).toString("base64url");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const page = (text) => {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", connection: "close" });
      res.end(`<!doctype html><meta charset="utf-8"><title>PROMO 스튜디오</title><body style="font:600 20px/1.6 sans-serif;display:grid;place-items:center;height:90vh;margin:0">${text}</body>`);
    };
    if (url.pathname !== "/connected" || url.searchParams.get("state") !== state) {
      res.writeHead(404).end();
      return;
    }
    server.close();
    try {
      const r = await fetch(`${SITE}/api/studio/session`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: url.searchParams.get("code"), verifier }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.message);
      await siteSession().cookies.set({ url: SITE, name: "__session", value: body.session, httpOnly: true, secure: SECURE, sameSite: "lax", path: "/", expirationDate: Date.now() / 1000 + 14 * 24 * 3600 });
      await siteSession().cookies.flushStore();
      page("연결했어요. 이 창을 닫고 PROMO 스튜디오로 돌아가 주세요.");
      await tell();
      if (win?.isMinimized()) win.restore();
      win?.focus();
    } catch (e) {
      console.warn("[login]", e instanceof Error ? e.message : "error");
      page("연결하지 못했어요. PROMO 스튜디오에서 로그인을 다시 눌러 주세요.");
    }
  });
  waiting = server;
  await new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", ok));
  setTimeout(() => server.close(), 10 * 60 * 1000).unref();
  const q = new URLSearchParams({ port: String(server.address().port), state, challenge: createHash("sha256").update(verifier).digest("base64url") });
  await shell.openExternal(`${SITE}/admin/studio?${q}`);
}

// ── 사이트 제작 화면(포스터 · 카드뉴스 · 블로그)을 창 안에 그대로 연다
function closeSite(s) {
  clearTimeout(s.timer);
  sites.delete(s);
  if (shown === s) shown = null;
  win?.contentView.removeChildView(s.view);
  s.view.webContents.close();
}
const closeSites = () => [...sites].forEach(closeSite);
const siteOf = (key) => [...sites].find((s) => s.key === key);
/** 열리는 동안과 실패했을 때는 사이트 화면을 치우고 프로그램 화면이 상태를 보여 준다 */
function siteIs(s, state) {
  if (!sites.has(s)) return;
  s.state = state;
  if (state !== "loading") clearTimeout(s.timer);
  s.view.setVisible(shown === s && state === "ready");
  tellSite(s);
}
// 대화에서 막 만든 시안은 화면 주소에 디자인 번호가 없어 저장된 그림 주소에서 읽는다
const designOf = (s) => designIn(s.view.webContents.getURL()) || (s.room?.slots ?? []).map((x) => /^\/api\/designs\/([A-Za-z0-9_-]{6,40})\/asset\//.exec(x.src)?.[1]).find(Boolean) || "";
const tellSite = (s) => win?.webContents.send("site", { key: s.key, work: s.work, state: s.state, design: designOf(s), used: s.touched, room: s.room });
const ours = (url) => {
  try {
    return new URL(url).origin === SITE;
  } catch {
    return false;
  }
};
const outside = (url) => {
  if (/^https:\/\//.test(url)) void shell.openExternal(url);
};
/** 그 화면에 열려 있는 저장한 디자인 (만든 뒤 주소가 바뀌어도 같은 것으로 안다) */
function designIn(url) {
  if (!ours(url)) return "";
  const u = new URL(url);
  return u.searchParams.get("d") ?? /^\/designs\/([A-Za-z0-9_-]{6,40})(?:\/|$)/.exec(u.pathname)?.[1] ?? "";
}
function makeSite(key, page, work) {
  const view = new WebContentsView({ webPreferences: { partition: "persist:promo-site", sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, ...(page === "poster" ? { preload: path.join(__dirname, "site-preload.cjs") } : {}) } });
  view.setVisible(false);
  const s = { key, page, work, view, state: "loading", first: null, timer: null, used: 0, touched: false, room: null };
  sites.add(s);
  const wc = view.webContents;
  wc.setWindowOpenHandler(({ url }) => {
    if (ours(url)) void wc.loadURL(url).catch(() => undefined);
    else outside(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e) => {
    if (ours(e.url)) return;
    e.preventDefault();
    outside(e.url);
  });
  // 로그인이 풀렸으면 프로그램의 로그인 화면으로. 여는 중에 첫 화면으로 돌려보냈으면 이 계정으로는 제작 화면을 쓸 수 없다
  const check = (url) => {
    const at = ours(url) ? new URL(url).pathname : "";
    if (at === "/login") {
      closeSite(s);
      void forget();
    } else if (at === "/" && s.state === "loading") {
      s.first = null;
      siteIs(s, "denied");
    } else return false;
    return true;
  };
  wc.on("did-navigate", (_e, url, code) => {
    if (!check(url) && code >= 500) siteIs(s, "failed");
  });
  // 만들던 것이 저장되면 주소에 디자인 번호가 생긴다
  wc.on("did-navigate-in-page", (_e, url, main) => {
    if (main && !check(url) && sites.has(s)) tellSite(s);
  });
  // -3 = 다른 주소로 바뀌어 그만둔 것
  wc.on("did-fail-load", (_e, code, _text, _url, main) => {
    if (main && code !== -3) siteIs(s, "failed");
  });
  // 담당자가 대화에 손을 댔으면 그 작업을 남긴다
  wc.on("input-event", (_e, input) => {
    if (s.touched || s.state !== "ready" || !["mouseDown", "keyDown", "rawKeyDown", "char"].includes(input.type)) return;
    s.touched = true;
    tellSite(s);
  });
  wc.on("render-process-gone", () => siteIs(s, "failed"));
  wc.on("did-finish-load", () => {
    if (s.state === "loading" && !s.first) siteIs(s, "ready");
  });
  win.contentView.addChildView(view);
  return s;
}
/** 홍보 건에서 이어 온 첫 부탁과 사진은 화면이 준비된 뒤 창 안에서 건넨다 (주소에는 적지 않는다). 다른 작업에서 사진을 고르다 만 주문이 새 대화에 열리지 않게 잠시 비켜 둔다 */
async function handOver(s, first) {
  const code = `new Promise((done) => {
    const KEY = "promo:pending-order", held = localStorage.getItem(KEY);
    let n = 0;
    const put = () => localStorage.getItem(KEY) ?? localStorage.setItem(KEY, held);
    const back = () => ((location.pathname !== "/admin/studio/start" && document.querySelector("textarea")) || ++n > 600 ? put() : setTimeout(back, 100));
    const go = () => {
      if (!window.promoStart) return ++n > 100 ? done(false) : setTimeout(go, 100);
      if (held) {
        localStorage.removeItem(KEY);
        addEventListener("pagehide", put, { once: true });
      }
      window.promoStart(${JSON.stringify(first)});
      if (held) back();
      done(true);
    };
    go();
  })`;
  const ok = await s.view.webContents.executeJavaScript(code).catch(() => false);
  if (s.first === first && s.state === "loading") siteIs(s, ok ? "ready" : "failed");
}
const ARROW = { poster: "promo", cards: "cards", blog: "blog" };
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
/** 새 대화에 건넬 글과 사진. 포스터는 둘 다 비어도 새 대화로 열고, 글이 없으면 사이트가 아무것도 보내지 않는다 */
function firstOf(want) {
  const text = typeof want.first?.text === "string" ? want.first.text.trim().slice(0, 2000) : "";
  const photos = Array.isArray(want.first?.photos) ? want.first.photos.filter((p) => typeof p === "string" && p.length < 4_000_000 && PHOTO.test(p)).slice(0, 6) : [];
  const blank = want.page === "poster" && !want.design;
  return ARROW[want.page] && (text || photos.length || blank) ? { to: ARROW[want.page], text, photos } : null;
}
async function openSite(want, box) {
  let s = siteOf(want.key);
  // 방금 만든 디자인을 다시 열면 만들던 화면으로
  if (!s && want.design) s = [...sites].find((o) => o.state === "ready" && designOf(o) === want.design);
  const open = s && s.state !== "failed" && s.state !== "denied" && !want.again;
  if (!s) {
    // 저장한 디자인은 다시 열 수 있으니 만들던 대화보다 먼저 닫는다
    if (sites.size >= KEEP_SITES) closeSite([...sites].sort((a, b) => Number(!designOf(a)) - Number(!designOf(b)) || a.used - b.used)[0]);
    s = makeSite(want.key, want.page, want.work ?? "");
  }
  s.key = want.key;
  s.used = Date.now();
  if (box) {
    shown = s;
    for (const o of sites) if (o !== s) o.view.setVisible(false);
    s.view.setBounds({ x: Math.round(box.x), y: Math.round(box.y), width: Math.max(0, Math.round(box.width)), height: Math.max(0, Math.round(box.height)) });
  } else if (!s.view.getBounds().width) s.view.setBounds({ x: 0, y: 0, width: 374, height: 600 });
  if (open) return siteIs(s, s.state);
  const first = firstOf(want);
  s.first = first;
  clearTimeout(s.timer);
  s.timer = setTimeout(() => s.first === first && s.state === "loading" && siteIs(s, "failed"), 45_000);
  s.room = null;
  siteIs(s, "loading");
  // 사이트 왼쪽 메뉴 없이 (src/lib/site/inStudio.ts)
  await siteSession().cookies.set({ url: SITE, name: "promo_studio", value: "1", secure: SECURE, sameSite: "lax", path: "/" });
  if (!sites.has(s)) return;
  const url = SITE + (first ? "/admin/studio/start" : !want.design ? PAGES[want.page] : ["cards", "blog"].includes(want.page) ? `${PAGES[want.page]}?d=${want.design}` : `/designs/${want.design}`);
  await s.view.webContents.loadURL(url).catch(() => undefined);
  if (first && s.first === first && s.state === "loading") await handOver(s, first);
}

/** 만든 디자인에 홍보 건을 적는 쿠키는 화면마다 제 작업 번호로. 다른 작업을 연 사이에 다 그려져도 시킨 작업에 남는다 */
function nameWork(details, done) {
  const s = [...sites].find((o) => o.view.webContents.id === details.webContentsId);
  const key = Object.keys(details.requestHeaders).find((k) => k.toLowerCase() === "cookie") ?? "Cookie";
  const rest = (details.requestHeaders[key] ?? "").split(/;\s*/).filter((c) => c && !c.startsWith("promo_work="));
  if (s?.work) rest.push(`promo_work=${s.work}`);
  done({ requestHeaders: { ...details.requestHeaders, ...(rest.length ? { [key]: rest.join("; ") } : {}) } });
}

// ── 화면이 부르는 일. 우리 화면에서 온 것만 받는다
const fromUs = (e) => e.senderFrame?.url.startsWith("promo://app/") === true;
const on = (name, fn) =>
  ipcMain.handle(name, (e, ...args) => {
    if (!fromUs(e)) throw new Error("forbidden");
    return fn(...args);
  });

on("projects:list", listProjects);
on("projects:open", readProject);
on("projects:save", (p, rev) => saveNow(p, rev));
ipcMain.on("projects:save-now", (e, p, rev) => {
  let ok = false;
  try {
    if (fromUs(e)) {
      saveNow(p, rev);
      ok = true;
    }
  } catch (err) {
    console.warn("[save]", err instanceof Error ? err.message : "error");
  }
  e.returnValue = ok;
});
on("projects:save-copy", saveCopy);
on("projects:bring", async () => {
  const r = await dialog.showOpenDialog(win, { title: "사본 폴더 열기", properties: ["openDirectory"] });
  return r.canceled || !r.filePaths[0] ? null : bringIn(r.filePaths[0], (p) => ({ versions: (p.versions ?? []).map((v) => ({ ...v, link: undefined })) }));
});
// 지난 홍보를 다시 쓸 때 가격과 기한은 비워 두고 새로 적는다
on("projects:copy", (id) => bringIn(dirOf(id), (p) => ({ name: `${p.name} 복사`, brief: { ...p.brief, price: "", until: "", priceLine: 0 }, versions: [], asks: [], checked: {}, factsAt: "", chatAt: "", drafts: [], notes: [], orders: [], poster: p.poster ? { ...p.poster, words: {}, locks: [], saves: [] } : null })));
on("projects:trash", (id) => shell.trashItem(dirOf(id)));
on("media:pick", async (id, kind) => {
  const music = kind === "music";
  const r = await dialog.showOpenDialog(win, { properties: music ? ["openFile"] : ["openFile", "multiSelections"], filters: [{ name: music ? "음악" : "사진 · 영상", extensions: music ? MUSIC : MEDIA }] });
  return r.canceled ? [] : copyIn(id, r.filePaths, music ? MUSIC : MEDIA);
});
// 자료실에서 고른 파일을 다른 작업으로 복사한다. 못 옮긴 것은 빈 글
on("media:take", async (id, picked) => {
  const to = dirOf(id);
  await fsp.mkdir(to, { recursive: true });
  const out = [];
  for (const h of Array.isArray(picked) ? picked.slice(0, 12) : []) {
    const file = FILE.test(h?.file) ? `${randomUUID()}${path.extname(h.file)}` : "";
    out.push(file && (await fsp.copyFile(path.join(dirOf(h.work), h.file), path.join(to, file)).then(() => true, () => false)) ? file : "");
  }
  return out;
});
on("media:drop", (id, files) => copyIn(id, files.filter((f) => typeof f === "string" && path.isAbsolute(f)), MEDIA));
// ── 작업자와 주고받는 파일. 보내는 일은 담당자가 한다
on("work:pick", async (id) => {
  const r = await dialog.showOpenDialog(win, { title: "작업자가 보낸 파일", properties: ["openFile", "multiSelections"], filters: [{ name: "작업 파일", extensions: BACKS }] });
  return r.canceled ? [] : copyIn(id, r.filePaths, BACKS);
});
/** 올리다 만 파일만 지운다. 저장한 작업에 적힌 파일은 건드리지 않는다 */
on("work:drop", async (id, files) => {
  const text = await fsp.readFile(path.join(dirOf(id), "project.json"), "utf8").catch(() => "");
  for (const f of Array.isArray(files) ? files : []) if (FILE.test(f) && !text.includes(f)) await fsp.rm(path.join(dirOf(id), f), { force: true });
});
/** 의뢰서 · 원본 · 기준 시안을 고른 폴더 안의 새 폴더에. 하나라도 못 옮기면 끝난 것으로 하지 않는다 */
on("work:pack", async (id, name, pack) => {
  const dir = dirOf(id);
  const r = await dialog.showOpenDialog(win, { title: "작업 자료를 저장할 폴더", properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths[0]) return null;
  const base = path.join(r.filePaths[0], plain(name, "작업 자료"));
  let to = base;
  for (let i = 2; fs.existsSync(to); i++) to = `${base} (${i})`;
  await fsp.mkdir(to);
  await fsp.writeFile(path.join(to, "의뢰서.txt"), `\uFEFF${String(pack?.text ?? "").replace(/\r?\n/g, "\r\n")}`);
  for (const f of pack?.files ?? []) {
    if (!FILE.test(f?.file)) throw new Error("file");
    await fsp.copyFile(path.join(dir, f.file), path.join(to, `${plain(f.name, "자료")}${path.extname(f.file)}`));
  }
  if (pack?.marked) await fsp.writeFile(path.join(to, "수정 위치.jpg"), Buffer.from(pack.marked));
  return to;
});
on("work:export", async (id, file, name) => {
  if (!FILE.test(file)) throw new Error("file");
  const ext = path.extname(file);
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath("documents"), `${plain(String(name).replace(/\.[^.]+$/, ""), "작업 파일")}${ext}`), filters: [{ name: "작업 파일", extensions: [ext.slice(1)] }] });
  if (r.canceled || !r.filePath) return null;
  await fsp.copyFile(path.join(dirOf(id), file), r.filePath);
  return r.filePath;
});
// ── 참고 영상 · 가게 의견
on("refs:list", async () => {
  const names = await fsp.readdir(REFS()).catch(() => []);
  const rows = await Promise.all(names.filter((n) => ID.test(n)).map((id) => fsp.readFile(path.join(REFS(), id, "ref.json"), "utf8").then(JSON.parse).catch(() => null)));
  return rows.filter(Boolean).sort((a, b) => String(b.addedAt).localeCompare(String(a.addedAt)));
});
on("refs:save", (r) => writeSafe(path.join(dirOf(r?.id, REFS()), "ref.json"), JSON.stringify(r)));
on("refs:trash", (id) => shell.trashItem(dirOf(id, REFS())));
on("refs:pick", async (id) => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"], filters: [{ name: "영상 · 사진", extensions: MEDIA }] });
  return r.canceled ? [] : copyIn(id, r.filePaths, MEDIA, REFS());
});
const shopFile = (shop) => path.join(SHOPS(), `${createHash("sha256").update(String(shop)).digest("hex").slice(0, 24)}.json`);
on("habit:read", (shop) => fsp.readFile(shopFile(shop), "utf8").then(JSON.parse).catch(() => null));
on("habit:save", (h) => writeSafe(shopFile(h?.shop), JSON.stringify(h)));
on("export:save", async (name, data) => {
  const safe = String(name).replace(/[\\/:*?"<>|]/g, "").trim() || "릴스";
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath("videos"), `${safe}.mp4`), filters: [{ name: "영상", extensions: ["mp4"] }] });
  if (r.canceled || !r.filePath) return null;
  await fsp.writeFile(r.filePath, Buffer.from(data));
  return r.filePath;
});
const PRINTS = { pdf: "인쇄용 PDF", jpg: "사진" };
on("export:poster", async (name, data, kind) => {
  if (!Object.hasOwn(PRINTS, kind)) throw new Error("kind");
  const safe = String(name).replace(/[\\/:*?"<>|]/g, "").trim() || "포스터";
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath(kind === "pdf" ? "documents" : "pictures"), `${safe}.${kind}`), filters: [{ name: PRINTS[kind], extensions: [kind] }] });
  if (r.canceled || !r.filePath) return null;
  await fsp.writeFile(r.filePath, Buffer.from(data));
  return r.filePath;
});
on("export:show", (file) => {
  if (typeof file === "string" && /\.(mp4|pdf|jpg)$/i.test(file)) shell.showItemInFolder(file);
});
on("account:status", connected);
on("account:login", login);
on("account:logout", async () => {
  closeSites();
  await forget();
});
on("site:show", async (want, box) => {
  if (!want || !PAGES[want.page] || typeof want.key !== "string") return;
  if ((want.work && !ID.test(want.work)) || (want.design && !/^[A-Za-z0-9_-]{6,40}$/.test(want.design))) return;
  if (await connected()) await openSite(want, box);
});
// 포스터 화면이 알려 온 제작 상태. 우리가 연 화면의 맨 위 문서에서 온 것만 받는다
ipcMain.on("room", (e, state) => {
  const s = [...sites].find((o) => o.view.webContents === e.sender);
  if (!s || !ours(e.senderFrame?.url ?? "") || e.senderFrame !== e.sender.mainFrame) return;
  s.room = cleanState(state);
  tellSite(s);
});
on("site:do", (key, cmd) => {
  const s = siteOf(key);
  const clean = cleanCommand(cmd);
  if (!s || s.state !== "ready" || !clean) return false;
  s.touched = true;
  s.view.webContents.send("room", clean);
  return true;
});
const ASSET = /^\/api\/designs\/[A-Za-z0-9_-]{6,40}\/asset\/[A-Za-z0-9_-]{4,64}\.(jpg|jpeg|png|webp)$/;
on("site:draft", async (work, src) => {
  const dir = dirOf(work);
  const ext = ASSET.exec(src)?.[1];
  const value = await cookie();
  if (!ext || !value) throw new Error("시안을 가져오지 못했어요.");
  const r = await fetch(SITE + src, { headers: { cookie: `__session=${value}` }, redirect: "error", signal: AbortSignal.timeout(60_000) });
  if (r.status === 401) await forget();
  if (!r.ok || !/^image\//.test(r.headers.get("content-type") ?? "")) throw new Error("시안을 가져오지 못했어요.");
  const body = Buffer.from(await r.arrayBuffer());
  if (!body.length || body.length > 40_000_000) throw new Error("시안을 가져오지 못했어요.");
  await fsp.mkdir(dir, { recursive: true });
  const file = `${randomUUID()}.${ext}`;
  await fsp.writeFile(path.join(dir, file), body);
  return file;
});
const WIDE = 1100;
const NARROW = 720;
on("window:narrow", (on) => {
  if (!win) return;
  const [w, h] = win.getSize();
  win.setMinimumSize(on ? NARROW : WIDE, 680);
  if (!on && w < WIDE && !win.isMaximized()) win.setSize(WIDE, h);
});
/** 그 홍보 건에서 열어 둔, 아직 디자인이 없는 대화들 */
on("site:chats", (work) => [...sites].filter((s) => s.work === work && s.state === "ready" && !designOf(s) && (s.touched || s.first?.text || s.first?.photos.length)).sort((a, b) => a.used - b.used).map((s) => ({ key: s.key, page: s.page, work })));
/** still = 잠깐 치울 때 그 자리에 놓을 지금 모습 (위에 창이 열린 동안) */
on("site:hide", async (still) => {
  const s = shown;
  if (!s) return "";
  const pic = still && s.state === "ready" ? await s.view.webContents.capturePage().catch(() => null) : null;
  if (shown === s) {
    s.view.setVisible(false);
    shown = null;
  }
  return pic?.toDataURL() ?? "";
});
/** 사이트에 저장한 디자인. work = 그 홍보 건에서 만든 것만, 빈 글 = 모두 */
on("site:designs", async (work) => {
  const value = await cookie();
  if (!value || (work && !ID.test(work))) return null;
  const r = await fetch(`${SITE}/api/designs`, { headers: { cookie: `__session=${value}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (r?.status === 401) await forget();
  const out = r?.ok ? await r.json().catch(() => null) : null;
  return Array.isArray(out?.designs) ? out.designs.filter((d) => !work || d.work === work) : null;
});
on("sources:look", async (body) => {
  const value = await cookie();
  if (!value) return { error: "로그인이 필요해요." };
  const r = await fetch(`${SITE}/api/admin/reels/look`, { method: "POST", headers: { "content-type": "application/json", cookie: `__session=${value}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(70_000) }).catch(() => null);
  if (!r) return { error: "인터넷 연결을 확인해 주세요." };
  const out = await r.json().catch(() => null);
  if (r.status === 401) await forget();
  return r.ok && out?.seen ? { seen: out.seen, won: out.cost?.won } : { error: out?.message ?? "자료를 분석하지 못했어요. 다시 눌러 주세요." };
});

// ── 사장님 검토: 시안 하나에 링크 하나. 링크를 보내는 일은 담당자가 한다
on("review:make", async (meta, data) => {
  const value = await cookie();
  if (!value) return { error: "로그인이 필요해요.", login: true };
  const body = new FormData();
  body.set("meta", JSON.stringify(meta));
  body.set("video", new Blob([data], { type: "video/mp4" }), "review.mp4");
  const r = await fetch(`${SITE}/api/admin/reels/review`, { method: "POST", headers: { cookie: `__session=${value}` }, body, signal: AbortSignal.timeout(120_000) }).catch(() => null);
  if (!r) return { error: "인터넷 연결을 확인해 주세요." };
  const out = await r.json().catch(() => null);
  if (r.status === 401) {
    await forget();
    return { error: "로그인이 필요해요.", login: true };
  }
  return r.ok && /^[A-Za-z0-9_-]{32}$/.test(out?.token) ? { link: `${SITE}/review/${out.token}` } : { error: out?.message ?? "링크를 만들지 못했어요. 다시 눌러 주세요." };
});
on("review:news", async (works) => {
  const value = await cookie();
  const ids = Array.isArray(works) ? works.filter((w) => ID.test(w)) : [];
  if (!value) return null;
  const all = [];
  for (let i = 0; i < ids.length; i += 30) {
    const r = await fetch(`${SITE}/api/admin/reels/review?works=${ids.slice(i, i + 30).join(",")}`, { headers: { cookie: `__session=${value}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (r?.status === 401) await forget();
    const out = r?.ok ? await r.json().catch(() => null) : null;
    if (!Array.isArray(out?.news)) return null;
    all.push(...out.news);
  }
  return all;
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: WIDE,
    minHeight: 680,
    show: !process.env.PROMO_STUDIO_HIDE,
    title: "PROMO 스튜디오",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#ffffff",
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(({ url }) => {
    outside(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.on("closed", () => {
    win = null;
    sites.clear();
    shown = null;
  });
  void win.loadURL("promo://app/");
}

app.on("second-instance", () => {
  if (win?.isMinimized()) win.restore();
  win?.focus();
});
app.whenReady().then(() => {
  protocol.handle("promo", serve);
  // 카메라 · 위치 같은 권한은 쓰지 않는다 (글 복사만)
  for (const s of [session.defaultSession, siteSession()]) s.setPermissionRequestHandler((_wc, name, ok) => ok(name === "clipboard-sanitized-write" || name === "fullscreen"));
  siteSession().webRequest.onBeforeSendHeaders({ urls: [`${SITE}/*`] }, nameWork);
  createWindow();
});
app.on("window-all-closed", () => app.quit());
