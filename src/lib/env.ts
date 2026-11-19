import "server-only";

/**
 * 서버에서만 읽는 환경 변수 모음.
 * 비밀값(AI 키, 결제 비밀 키, 서비스 계정)은 여기서만 읽고, 화면(클라이언트)으로 내려보내지 않는다.
 * 변수 설명은 .env.example 에 있다.
 */

/** 에뮬레이터에 붙어 있는지 (FIRESTORE_EMULATOR_HOST 가 있으면 에뮬레이터). */
export function isUsingEmulators(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST);
}

/** Firebase App Hosting 이 실행할 때 자동으로 넣어 주는 설정 (FIREBASE_CONFIG). 없으면 빈 객체. */
function hostingFirebaseConfig(): { projectId?: string; storageBucket?: string } {
  try {
    return process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG) : {};
  } catch {
    return {};
  }
}

export function getProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    hostingFirebaseConfig().projectId ||
    process.env.GCLOUD_PROJECT ||
    "demo-shop-promo"
  );
}

export function getStorageBucketName(): string {
  return (
    process.env.FIREBASE_STORAGE_BUCKET ||
    hostingFirebaseConfig().storageBucket ||
    `${getProjectId()}.appspot.com`
  );
}

export type AiMode = "mock" | "live";

/**
 * Claude API 인증 방식 (2026-11-19): 페더레이션 설정(규칙 ID + 조직 ID)이 있으면 페더레이션, 없으면 API 키, 둘 다 없으면 null.
 * 연결을 만드는 곳은 lib/ai/claudeClient.ts.
 */
export function claudeAuthMode(): "federation" | "key" | null {
  if (process.env.ANTHROPIC_FEDERATION_RULE_ID?.trim() && process.env.ANTHROPIC_ORGANIZATION_ID?.trim()) return "federation";
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "key";
  return null;
}

/**
 * AI 동작 방식.
 * - AI_MODE=live 이고 Claude 인증(페더레이션 또는 ANTHROPIC_API_KEY)이 있으면 실제 호출
 * - 그 밖에는 언제나 mock (인증이 없으면 live 로 적어도 mock)
 */
export function getAiMode(): AiMode {
  const hasKey = claudeAuthMode() !== null;
  if (!hasKey) return "mock";
  return process.env.AI_MODE === "mock" ? "mock" : "live";
}

/** 서비스 주소 (끝의 / 없음). */
export function getAppUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** 정기결제 예약 작업 호출용 비밀값. 비어 있으면 null. */
export function getCronSecret(): string | null {
  return process.env.CRON_SECRET || null;
}

/** MANAGER_EMAILS 원문 (쉼표로 구분). 해석은 lib/auth/roles.ts 의 parseManagerEmails. */
export function getManagerEmailsRaw(): string {
  return process.env.MANAGER_EMAILS ?? "";
}

/** 토스페이먼츠 키. 클라이언트 키는 결제창용으로 화면에 넘겨도 되지만, 시크릿 키는 절대 안 된다. */
export function getTossKeys(): { clientKey: string | null; secretKey: string | null } {
  return {
    clientKey: process.env.TOSS_CLIENT_KEY || null,
    secretKey: process.env.TOSS_SECRET_KEY || null,
  };
}
