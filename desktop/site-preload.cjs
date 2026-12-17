// 사이트 포스터 화면에만 붙는다. 제작 상태를 알리고 프로그램이 시킨 일을 받는 두 가지만 내준다
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("promoHost", {
  post: (state) => ipcRenderer.send("room", state),
  on: (fn) => {
    const on = (_e, cmd) => fn(cmd);
    ipcRenderer.on("room", on);
    return () => ipcRenderer.off("room", on);
  },
});
