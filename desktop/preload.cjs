const { contextBridge, ipcRenderer, webUtils } = require("electron");
const call = (name) => (...args) => ipcRenderer.invoke(name, ...args);
contextBridge.exposeInMainWorld("studio", {
  list: call("projects:list"),
  open: call("projects:open"),
  save: call("projects:save"),
  saveNow: (p, rev) => ipcRenderer.sendSync("projects:save-now", p, rev) === true,
  saveCopy: call("projects:save-copy"),
  bring: call("projects:bring"),
  copy: call("projects:copy"),
  trash: call("projects:trash"),
  pick: call("media:pick"),
  drop: (id, files) => ipcRenderer.invoke("media:drop", id, files.map((f) => webUtils.getPathForFile(f))),
  take: call("media:take"),
  pickBack: call("work:pick"),
  dropBack: call("work:drop"),
  savePack: call("work:pack"),
  saveBack: call("work:export"),
  exportVideo: call("export:save"),
  exportPoster: call("export:poster"),
  showFile: call("export:show"),
  connected: call("account:status"),
  login: call("account:login"),
  logout: call("account:logout"),
  onAccount: (fn) => {
    const on = (_e, ok) => fn(ok);
    ipcRenderer.on("account", on);
    return () => ipcRenderer.off("account", on);
  },
  showSite: call("site:show"),
  hideSite: call("site:hide"),
  onSite: (fn) => {
    const on = (_e, now) => fn(now);
    ipcRenderer.on("site", on);
    return () => ipcRenderer.off("site", on);
  },
  doSite: call("site:do"),
  draft: call("site:draft"),
  narrow: call("window:narrow"),
  chats: call("site:chats"),
  designs: call("site:designs"),
  look: call("sources:look"),
  makeReview: call("review:make"),
  reviewNews: call("review:news"),
  refs: call("refs:list"),
  saveRef: call("refs:save"),
  trashRef: call("refs:trash"),
  pickRef: call("refs:pick"),
  habit: call("habit:read"),
  saveHabit: call("habit:save"),
});
