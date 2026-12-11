import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserPopupRedirectResolver,
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  type Auth,
} from "firebase/auth";

/**
 * 브라우저용 Firebase. 이 서비스에서는 "로그인(Firebase Auth)"에만 쓴다.
 * Firestore·Storage 는 브라우저에서 직접 쓰지 않고, 모두 서버 API 를 거친다.
 *
 * 로그인 상태는 브라우저에 남기지 않는다(inMemoryPersistence).
 * 로그인하면 서버가 httpOnly 쿠키(세션)를 만들고, 그 뒤로는 쿠키로 사용자를 확인한다.
 */

// NEXT_PUBLIC_ 값은 빌드할 때 그대로 코드에 들어간다. (공개돼도 되는 값만)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let cachedAuth: Auth | null = null;

function getClientApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

/** 브라우저에서만 부른다 (버튼 클릭 같은 이벤트 안에서). */
export function getClientAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  // initializeAuth 는 getAuth 와 달리 구글 로그인 창(signInWithPopup)용 도구를 직접 넣어 줘야 한다
  const auth = initializeAuth(getClientApp(), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === "true") {
    const url = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL ?? "http://127.0.0.1:9099";
    connectAuthEmulator(auth, url, { disableWarnings: true });
  }
  cachedAuth = auth;
  return auth;
}
