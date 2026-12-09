// 화면 미리 보기: 서버 없이 시험 자료로 웹에서 띄운다 (npm run demo)
const { spawn } = require("node:child_process");
spawn("npx", ["expo", "start", "--web", "--port", "8081"], { stdio: "inherit", shell: true, cwd: __dirname, env: { ...process.env, EXPO_PUBLIC_DEMO: "1", CI: "1", BROWSER: "none" } });
