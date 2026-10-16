import "server-only";
import { aiUsageCol, getShopByOwnerUid, shopDoc, slugsCol, subscriptionsCol, usersCol, visitsCol } from "@/lib/db";
import { auth, bucket, db } from "@/lib/firebase/admin";
import { revalidateShopPages } from "@/lib/revalidate";
import type { Query } from "firebase-admin/firestore";
import type { SessionUser } from "@/lib/types";
import { deleteConsents } from "./consentStore";

/**
 * 회원 탈퇴 — 원장님 본인의 데이터와 로그인 계정을 지운다 (개인정보 파기).
 *
 * 지우는 것: 가게 문서와 그 아래 전부(문구·생성 기록·글·월간 계획), 가게 주소(slug), 사진 파일,
 *            방문 기록, 구독 문서(결제 키 참조 포함), AI 사용 기록, 동의 기록, users 문서, 로그인 계정.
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

  await deleteConsents(user.uid);
  await usersCol().doc(user.uid).delete();
  await auth.deleteUser(user.uid);
}

/** 조건에 맞는 문서를 400개씩 지운다 */
async function deleteWhere(query: Query): Promise<void> {
  for (;;) {
    const snap = await query.limit(400).get();
    if (snap.empty) return;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    if (snap.size < 400) return;
  }
}
