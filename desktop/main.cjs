// PROMO 스튜디오 본체: 창 · 작업 저장 · 로그인 · 사이트 제작 화면 끼워 넣기
const { app, BrowserWindow, WebContentsView, dialog, ipcMain, protocol, session, shell } = require("electron");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { Readable } = require("node:stream");

const SITE = "https://shop-promo-ai--promo-511816.asia-east1.hosted.app";
const PAGES = { poster: "/create", cards: "/create/cards", blog: "/create/blog", designs: "/designs" };
const DIST = path.join(__dirname, "dist");
const ID = /^[0-9a-f-]{36}$/;
const FILE = /^[0-9a-f-]{36}\.[a-z0-9]{1,5}$/;
const MEDIA = ["jpg", "jpeg", "png", "webp", "gif", "mp4", "mov", "m4v", "webm"];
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
let view = null;
let viewPage = "";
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
function saveNow(p) {
  writeSafe(path.join(dirOf(p.id), "project.json"), projectText(p));
}
function writeSafe(to, text) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(`${to}.new`, text);
  fs.renameSync(`${to}.new`, to);
}
async function listProjects() {
  const names = await fsp.readdir(ROOT()).catch(() => []);
  const rows = await Promise.all(names.filter((n) => ID.test(n)).map((id) => readProject(id).then((p) => ({ id, name: p.name, updatedAt: p.updatedAt, cover: p.cover ?? "", shop: p.brief?.shop ?? "", shape: p.shape ?? null })).catch(() => null)));
  return rows.filter(Boolean).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
async function copyIn(id, files, kinds, root) {
  const dir = dirOf(id, root);
  await fsp.mkdir(dir, { recursive: true });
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
async function forget() {
  await siteSession().cookies.remove(SITE, "__session");
  closeView();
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
      await siteSession().cookies.set({ url: SITE, name: "__session", value: body.session, httpOnly: true, secure: true, sameSite: "lax", path: "/", expirationDate: Date.now() / 1000 + 14 * 24 * 3600 });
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
function closeView() {
  if (!view) return;
  win?.contentView.removeChildView(view);
  view.webContents.close();
  view = null;
  viewPage = "";
}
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
function openView(page, box) {
  const bounds = { x: Math.round(box.x), y: Math.round(box.y), width: Math.max(0, Math.round(box.width)), height: Math.max(0, Math.round(box.height)) };
  if (!view) {
    view = new WebContentsView({ webPreferences: { partition: "persist:promo-site", sandbox: true, contextIsolation: true, nodeIntegration: false } });
    const wc = view.webContents;
    wc.setWindowOpenHandler(({ url }) => {
      if (ours(url)) void wc.loadURL(url);
      else outside(url);
      return { action: "deny" };
    });
    wc.on("will-navigate", (e) => {
      if (ours(e.url)) return;
      e.preventDefault();
      outside(e.url);
    });
    // 로그인이 풀렸으면 프로그램의 로그인 화면으로
    const check = (_e, url) => {
      if (ours(url) && new URL(url).pathname === "/login") void forget();
    };
    wc.on("did-navigate", check);
    wc.on("did-navigate-in-page", check);
    win.contentView.addChildView(view);
  }
  view.setBounds(bounds);
  view.setVisible(true);
  if (viewPage !== page) {
    viewPage = page;
    void view.webContents.loadURL(SITE + PAGES[page]).catch(() => undefined);
  }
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
on("projects:save", (p) => saveNow(p));
ipcMain.on("projects:save-now", (e, p) => {
  try {
    if (fromUs(e)) saveNow(p);
  } catch (err) {
    console.warn("[save]", err);
  }
  e.returnValue = true;
});
on("projects:trash", (id) => shell.trashItem(dirOf(id)));
on("media:pick", async (id, kind) => {
  const music = kind === "music";
  const r = await dialog.showOpenDialog(win, { properties: music ? ["openFile"] : ["openFile", "multiSelections"], filters: [{ name: music ? "음악" : "사진 · 영상", extensions: music ? MUSIC : MEDIA }] });
  return r.canceled ? [] : copyIn(id, r.filePaths, music ? MUSIC : MEDIA);
});
on("media:drop", (id, files) => copyIn(id, files.filter((f) => typeof f === "string" && path.isAbsolute(f)), MEDIA));
// ── 참고 영상 · 가게 의견
on("refs:list", async () => {
  const names = await fsp.readdir(REFS()).catch(() => []);
  const rows = await Promise.all(names.filter((n) => ID.test(n)).map((id) => fsp.readFile(path.join(REFS(), id, "ref.json"), "utf8").then(JSON.parse).catch(() => null)));
  return rows.filter(Boolean).sort((a, b) => String(b.addedAt).localeCompare(String(a.addedAt)));
});
on("refs:save", (r) => writeSafe(path.join(dirOf(r?.id, REFS()), "ref.json"), JSON.stringify(r)));
on("refs:trash", (id) => shell.trashItem(dirOf(id, REFS())));
on("refs:pick", async (id) => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"], filters: [{ name: "영상", extensions: ["mp4", "mov", "m4v", "webm"] }] });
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
on("export:show", (file) => {
  if (typeof file === "string" && file.toLowerCase().endsWith(".mp4")) shell.showItemInFolder(file);
});
on("account:status", connected);
on("account:login", login);
on("account:logout", forget);
on("site:show", async (page, box) => {
  if (PAGES[page] && box && (await connected())) openView(page, box);
});
on("site:hide", () => view?.setVisible(false));
on("sources:look", async (body) => {
  const value = await cookie();
  if (!value) return { error: "로그인이 필요해요." };
  const r = await fetch(`${SITE}/api/admin/reels/look`, { method: "POST", headers: { "content-type": "application/json", cookie: `__session=${value}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(70_000) }).catch(() => null);
  if (!r) return { error: "인터넷 연결을 확인해 주세요." };
  const out = await r.json().catch(() => null);
  if (r.status === 401) await forget();
  return r.ok && out?.seen ? { seen: out.seen, won: out.cost?.won } : { error: out?.message ?? "원본을 살펴보지 못했어요. 다시 눌러 주세요." };
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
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
    view = null;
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
  for (const s of [session.defaultSession, siteSession()]) s.setPermissionRequestHandler((_wc, name, ok) => ok(name === "clipboard-sanitized-write"));
  createWindow();
});
app.on("window-all-closed", () => app.quit());
