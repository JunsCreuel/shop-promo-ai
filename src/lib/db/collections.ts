import "server-only";
import { db } from "@/lib/firebase/admin";

/**
 * 컬렉션 이름과 문서 위치를 한 곳에 모은다. 이름을 직접 문자열로 쓰지 말고 여기 것을 쓴다.
 *
 *   users/{uid}
 *   shops/{shopId}
 *     content/landing, content/banners
 *     generations/{id}
 *     posts/{id}
 *     monthly/{yyyy-mm}
 *   slugs/{slug}
 *   visits/{id}
 *   subscriptions/{shopId}
 *   payments/{id}
 *   aiUsage/{id}
 */
export const COLLECTIONS = {
  users: "users",
  shops: "shops",
  slugs: "slugs",
  visits: "visits",
  subscriptions: "subscriptions",
  payments: "payments",
  aiUsage: "aiUsage",
} as const;

export const SHOP_SUBCOLLECTIONS = {
  content: "content",
  generations: "generations",
  posts: "posts",
  monthly: "monthly",
} as const;

export const CONTENT_DOC_IDS = {
  landing: "landing",
  banners: "banners",
} as const;

export const usersCol = () => db.collection(COLLECTIONS.users);
export const shopsCol = () => db.collection(COLLECTIONS.shops);
export const slugsCol = () => db.collection(COLLECTIONS.slugs);
export const visitsCol = () => db.collection(COLLECTIONS.visits);
export const subscriptionsCol = () => db.collection(COLLECTIONS.subscriptions);
export const paymentsCol = () => db.collection(COLLECTIONS.payments);
export const aiUsageCol = () => db.collection(COLLECTIONS.aiUsage);

export const shopDoc = (shopId: string) => shopsCol().doc(shopId);
export const landingDoc = (shopId: string) =>
  shopDoc(shopId).collection(SHOP_SUBCOLLECTIONS.content).doc(CONTENT_DOC_IDS.landing);
export const bannersDoc = (shopId: string) =>
  shopDoc(shopId).collection(SHOP_SUBCOLLECTIONS.content).doc(CONTENT_DOC_IDS.banners);
export const generationsCol = (shopId: string) =>
  shopDoc(shopId).collection(SHOP_SUBCOLLECTIONS.generations);
export const postsCol = (shopId: string) => shopDoc(shopId).collection(SHOP_SUBCOLLECTIONS.posts);
export const monthlyCol = (shopId: string) =>
  shopDoc(shopId).collection(SHOP_SUBCOLLECTIONS.monthly);
