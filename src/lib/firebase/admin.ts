import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { getProjectId, getStorageBucketName, isUsingEmulators } from "@/lib/env";

/**
 * 서버 전용 Firebase Admin SDK.
 *
 * - 에뮬레이터: FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST / FIREBASE_STORAGE_EMULATOR_HOST
 *   값이 있으면 Admin SDK 가 알아서 에뮬레이터로 붙는다. (.env.development 에 들어 있음)
 * - 배포: FIREBASE_SERVICE_ACCOUNT_BASE64 (서비스 계정 JSON 을 base64 로 바꾼 값)
 *   값이 없으면 호스팅의 기본 인증(Firebase App Hosting, Cloud Run 등)을 쓴다.
 *
 * 이 파일은 "server-only" 라서 클라이언트 컴포넌트에서 import 하면 빌드가 실패한다. (비밀 보호)
 */

function createAdminApp(): App {
  const projectId = getProjectId();
  const storageBucket = getStorageBucketName();

  if (isUsingEmulators()) {
    return initializeApp({ projectId, storageBucket });
  }

  const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (base64) {
    const serviceAccount = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
    return initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id ?? projectId,
      storageBucket,
    });
  }

  return initializeApp({ projectId, storageBucket });
}

export const adminApp: App = getApps()[0] ?? createAdminApp();

// 개발 중 파일을 고치면 이 모듈이 다시 실행될 수 있다. Firestore 설정은 한 번만 해야 해서 전역에 보관한다.
const globalStore = globalThis as unknown as { __shopPromoDb?: Firestore };

function createDb(): Firestore {
  const firestore = getFirestore(adminApp);
  // undefined 값이 든 필드는 저장할 때 그냥 빼 준다 (초보자가 자주 만나는 오류 방지).
  firestore.settings({ ignoreUndefinedProperties: true });
  return firestore;
}

/** Firestore (서버 전용) */
export const db: Firestore = globalStore.__shopPromoDb ?? (globalStore.__shopPromoDb = createDb());

/** Firebase Auth 관리자 (서버 전용) */
export const auth = getAuth(adminApp);

/** Storage 기본 버킷 (서버 전용) */
export const bucket = getStorage(adminApp).bucket(getStorageBucketName());
