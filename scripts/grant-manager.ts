/**
 * 매니저 지정 (운영자가 직접 실행하는 서버 전용 스크립트).
 *
 * 왜 필요한가
 * - MANAGER_EMAILS 는 "이메일 인증이 끝난 주소"일 때만 자동으로 매니저가 된다 (가로채기 방지, lib/auth/roles.ts).
 * - 이메일·비밀번호 가입은 인증 메일을 보내지 않으므로, 진짜 매니저도 처음에는 원장님(owner)으로 만들어진다.
 * - 그래서 진짜 매니저 계정은 가입한 뒤 이 스크립트로 지정한다. (서버 열쇠를 가진 사람만 실행할 수 있음)
 *
 * 실행
 *   에뮬레이터:  npm run grant-manager -- manager2@example.com
 *   배포 환경:   npm run grant-manager -- 매니저이메일 --env .env.production.local --yes
 *                (그 파일에 FIREBASE_SERVICE_ACCOUNT_BASE64 를 넣고, 에뮬레이터 주소는 넣지 않는다)
 *
 * 하는 일
 * 1. Firebase Auth 에서 그 이메일의 계정을 찾는다 (먼저 /signup 으로 가입해 두어야 함).
 * 2. 그 계정에 가게가 있으면(원장님으로 쓰던 계정) 바꾸지 않고 멈춘다.
 * 3. users/{uid}.role 을 manager 로 바꾼다 (문서가 없으면 만든다).
 * 4. 그 계정의 로그인을 끊는다 → 다시 로그인하면 관리자 화면(/admin)으로 간다.
 */

/** 명령 뒤에 붙인 값 읽기: 이메일, --env 파일, --yes */
function parseArgs(argv: string[]) {
  let email: string | undefined;
  let envFile = ".env.development";
  let confirmed = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--env") envFile = argv[++i] ?? envFile;
    else if (arg === "--yes") confirmed = true;
    else if (!arg.startsWith("--")) email = arg.trim().toLowerCase();
  }
  return { email, envFile, confirmed };
}

async function main() {
  const { email, envFile, confirmed } = parseArgs(process.argv.slice(2));
  if (!email || !email.includes("@")) {
    console.error(
      "[grant-manager] 매니저로 지정할 이메일을 넣어 주세요. 예: npm run grant-manager -- manager2@example.com",
    );
    process.exit(1);
  }

  // 환경 변수를 먼저 읽은 뒤 Firebase 를 불러온다 (불러오는 순간 설정이 정해지므로).
  try {
    process.loadEnvFile(envFile);
  } catch {
    console.error(`[grant-manager] 환경 변수 파일을 찾을 수 없어요: ${envFile}`);
    process.exit(1);
  }
  const { auth } = await import("@/lib/firebase/admin");
  const { getProjectId, isUsingEmulators } = await import("@/lib/env");
  const { getShopByOwnerUid } = await import("@/lib/db/shops");
  const { getUser, setUser, updateUser } = await import("@/lib/db/users");
  const { nowIso } = await import("@/lib/utils/time");

  const target = isUsingEmulators() ? "에뮬레이터" : "실제 서비스";
  console.log(`[grant-manager] 대상: ${target} (프로젝트 ${getProjectId()}), 이메일: ${email}`);
  if (!isUsingEmulators() && !confirmed) {
    console.error(
      "[grant-manager] 실제 서비스의 권한을 바꿔요. 확인했으면 명령 끝에 --yes 를 붙여 다시 실행하세요.",
    );
    process.exit(1);
  }

  let authUser;
  try {
    authUser = await auth.getUserByEmail(email);
  } catch {
    console.error(
      "[grant-manager] 이 이메일로 가입한 계정이 없어요. 먼저 /signup 에서 가입해 주세요.",
    );
    process.exit(1);
  }

  const shop = await getShopByOwnerUid(authUser.uid);
  if (shop) {
    console.error(
      `[grant-manager] 이 계정은 가게("${shop.name || shop.id}")를 가진 원장님 계정이라 바꾸지 않았어요.`,
    );
    process.exit(1);
  }

  const existing = await getUser(authUser.uid);
  if (existing?.role === "manager") {
    console.log("[grant-manager] 이미 매니저예요. 바꿀 것이 없어요.");
    process.exit(0);
  }
  if (existing) {
    await updateUser(authUser.uid, { role: "manager" });
  } else {
    await setUser({
      uid: authUser.uid,
      role: "manager",
      email: authUser.email ?? email,
      name: authUser.displayName ?? "",
      phone: "",
      createdAt: nowIso(),
    });
  }
  await auth.revokeRefreshTokens(authUser.uid);

  console.log("[grant-manager] 완료! 이 계정으로 다시 로그인하면 관리자 화면으로 가요.");
  process.exit(0);
}

main().catch((err) => {
  console.error("[grant-manager] 실패", err);
  process.exit(1);
});

// 이 파일을 모듈로 만든다 (다른 스크립트와 이름이 겹치지 않게).
export {};
