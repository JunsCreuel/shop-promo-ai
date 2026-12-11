import "server-only";
import {
  aiUsageCol,
  getShopByOwnerUid,
  shopDoc,
  slugsCol,
  subscriptionsCol,
  usersCol,
  visitsCol,
} from "@/lib/db";
import { auth, bucket, db } from "@/lib/firebase/admin";
import { revalidateShopPages } from "@/lib/revalidate";
import { FieldPath, type Query } from "firebase-admin/firestore";
import type { SessionUser } from "@/lib/types";
import { deleteConsents } from "./consentStore";
import { deleteClient } from "@/lib/clients/store";

/**
 * 회원 탈퇴 — 원장님 본인의 데이터와 로그인 계정을 지운다 (개인정보 파기).
 *
 * 지우는 것: 가게 문서와 그 아래 전부(문구·생성 기록·글·월간 계획), 가게 주소(slug), 사진 파일,
 *            방문 기록, 구독 문서(결제 키 참조 포함), AI 사용 기록, 동의 기록, users 문서, 로그인 계정.
 *            홍보물 쪽(2026-12-03 대표 승인): 내 디자인과 그 사진 · 쿠폰과 사진 먼저 사진 · 남은 이용 횟수 · 가입 질문 답 · 가게 정보 · 다시 요청용 분석 결과 · 행사 가게.
 * 남기는 것: 결제 기록(payments) — 전자상거래법상 대금 결제 기록 보관 의무(5년) 때문.
 *            개인정보처리방침에 적혀 있다. (보관 기간이 지나면 지우는 작업은 운영에서 따로)
 *
 * 순서: 먼저 세션을 끊고 → 데이터를 지우고 → 마지막에 로그인 계정을 지운다.
 * 중간에 실패해도 users 문서·동의 기록이 없으면 다시 로그인할 수 없다(세션 API 가 거절).
 */
export async function deleteOwnerAccount(user: SessionUser): Promise<void> {
  await auth.revokeRefreshTokens(user.uid);

  const shop = user.role === "owner" ? await getShopByOwnerUid(user.uid) : null;
  if (shop) {
    // 사진 파일 (shops/{shopId}/ 아래 전부)
    await bucket.deleteFiles({ prefix: `shops/${shop.id}/`, force: true }).catch((err: Error) => {
      console.warn("[account] 사진 지우기 일부 실패", err?.message);
    });

    // 가게 주소 — 이 가게의 주소일 때만
    if (shop.slug) {
      const slugRef = slugsCol().doc(shop.slug);
      const slugSnap = await slugRef.get();
      if (slugSnap.exists && slugSnap.get("shopId") === shop.id) await slugRef.delete();
    }

    await deleteWhere(visitsCol().where("shopId", "==", shop.id));
    await deleteWhere(aiUsageCol().where("shopId", "==", shop.id));
    await subscriptionsCol().doc(shop.id).delete();
    // 가게 문서와 하위 컬렉션 전부
    await db.recursiveDelete(shopDoc(shop.id));

    try {
      revalidateShopPages(shop);
    } catch {
      // 화면 캐시 새로 고침 실패는 탈퇴를 막지 않는다
    }
  }

  await deleteMemberData(user.uid);
  await deleteConsents(user.uid);
  await usersCol().doc(user.uid).delete();
  await auth.deleteUser(user.uid);
}

/** 홍보물 쪽 회원 자료. 실패하면 던진다 — 로그인 계정이 남아 있어 다시 탈퇴하면 이어서 지운다 */
async function deleteMemberData(uid: string): Promise<void> {
  for (const prefix of [`designs/${uid}/`, `tickets/${uid}/`]) await bucket.deleteFiles({ prefix });
  await deleteWhere(db.collection("designs").where("uid", "==", uid));
  await deleteWhere(db.collection("creditTickets").where("uid", "==", uid));
  const id = FieldPath.documentId();
  await deleteWhere(
    db.collection("requestOnce").where(id, ">=", `${uid}_`).where(id, "<", `${uid}_\uf8ff`),
  );
  const stores = await db.collection("stores").where("ownerUid", "==", uid).get();
  for (const store of stores.docs) await db.recursiveDelete(store.ref);
  for (const col of ["credits", "onboarding", "shopProfiles", "shopTastes"])
    await db.collection(col).doc(uid).delete();
  // 사이트에서 스스로 등록한 가게는 가게째 지운다 (가게 정보 · 사진 · 로고). 담당자가 맡은 관리 서비스 가게는 연결만 푼다 (계약 기록이라 보유 기간까지 남김)
  const owned = await db.collection("clients").where("ownerUid", "==", uid).get();
  for (const d of owned.docs) {
    if (d.get("source") === "web") await deleteClient(d.id);
    else await d.ref.set({ ownerUid: "" }, { merge: true });
  }
}

/** 조건에 맞는 문서를 400개씩 지우고 지운 개수를 돌려준다 (내용은 읽지 않음 — 디자인 문서는 목록 그림이 들어 있어 크다) */
export async function deleteWhere(query: Query): Promise<number> {
  for (let removed = 0; ; removed += 400) {
    const snap = await query.select().limit(400).get();
    if (snap.empty) return removed;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    if (snap.size < 400) return removed + snap.size;
  }
}
