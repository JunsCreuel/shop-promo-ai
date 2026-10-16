/**
 * 저장소(repository) 함수 모음. Firestore 는 반드시 이 함수들로만 읽고 쓴다.
 * 서버 전용이다 (server-only). 화면(클라이언트 컴포넌트)에서는 API 를 거친다.
 *
 * 예: import { getShop, updateShop } from "@/lib/db";
 */
export * from "./collections";
export * from "./users";
export * from "./shops";
export * from "./slugs";
export * from "./shopRules";
export * from "./content";
export * from "./contentKeys";
export * from "./generations";
export * from "./posts";
export * from "./monthly";
export * from "./visits";
export * from "./subscriptions";
export * from "./payments";
export * from "./aiUsage";
