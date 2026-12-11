import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { auth, db } from "@/lib/firebase/admin";
import { parsePlan, planCard, type CreditPlan } from "@/lib/credits/plans";

/**
 * 회원 관리 (2026-10-28 사용자 지시: 가입한 사람을 번호·이메일로 목록 관리, 결제가 붙기 전에는 관리자가 등급을 직접 지급).
 * 비밀번호는 우리가 갖고 있지 않다 (구글 로그인만, 인증은 Firebase 가 맡음). 목록에는 이메일·이름·가게·등급·크레딧만.
 * 등급 지급 = credits/{uid} 의 plan 을 바꾸고 그 등급의 한 달 크레딧으로 채운다. 누가 언제 바꿨는지 planLogs 에 남긴다.
 */

export type MemberRow = {
  no: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  plan: CreditPlan;
  balance: number;
  shopName: string;
  industry: string;
  planAt: string;
  planBy: string;
};

const chunk = <T>(a: T[], n: number) =>
  Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function listMembers(limit = 1000): Promise<MemberRow[]> {
  const users = await db.collection("users").orderBy("createdAt", "asc").limit(limit).get();
  const ids = users.docs.map((d) => d.id);
  const read = async (col: string) => {
    const out = new Map<string, FirebaseFirestore.DocumentData>();
    for (const part of chunk(ids, 300)) {
      if (!part.length) continue;
      const snaps = await db.getAll(...part.map((id) => db.collection(col).doc(id)));
      for (const s of snaps) if (s.exists) out.set(s.id, s.data()!);
    }
    return out;
  };
  const [credits, onboarding, authNames] = await Promise.all([
    read("credits"),
    read("onboarding"),
    namesFromAuth(users.docs.filter((d) => !String(d.data().name ?? "").trim()).map((d) => d.id)),
  ]);
  return users.docs.map((d, i) => {
    const u = d.data();
    const c = credits.get(d.id);
    const o = onboarding.get(d.id);
    const balance = c
      ? c.unit === 100
        ? Number(c.balance) || 0
        : Math.round((Number(c.balance) || 0) * 100)
      : planCard("free").credits;
    return {
      no: i + 1,
      uid: d.id,
      email: String(u.email ?? ""),
      name: String(u.name ?? "").trim() || authNames.get(d.id) || "",
      role: String(u.role ?? "owner"),
      createdAt: String(u.createdAt ?? ""),
      plan: parsePlan(c?.plan),
      balance,
      shopName: String(o?.shopName ?? ""),
      industry: String(o?.industry ?? ""),
      planAt: String(c?.planAt ?? ""),
      planBy: String(c?.planBy ?? ""),
    };
  });
}

/**
 * 이름이 비어 있는 회원은 로그인 계정(구글)의 이름으로 (2026-11-20 사용자 "회원 관리에서 이름이 떠야 한다":
 * 구글 로그인은 가입 화면을 거치지 않아 users.name 이 늘 비어 있었음). 못 읽으면 빈 이름 그대로.
 */
async function namesFromAuth(uids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const part of chunk(uids, 100)) {
    if (!part.length) continue;
    try {
      const res = await auth.getUsers(part.map((uid) => ({ uid })));
      for (const u of res.users)
        if (u.displayName?.trim()) out.set(u.uid, u.displayName.trim().slice(0, 50));
    } catch (e) {
      console.warn("[members] 이름 읽기 실패", e instanceof Error ? e.message.slice(0, 120) : "");
    }
  }
  return out;
}

/** 등급 지급: plan 을 바꾸고 그 등급의 한 달 크레딧으로 채운다 (남은 크레딧이 더 많으면 그대로 둠) */
export async function grantPlan(
  uid: string,
  plan: CreditPlan,
  by: string,
): Promise<{ plan: CreditPlan; balance: number }> {
  const ref = db.collection("credits").doc(uid);
  const user = await db.collection("users").doc(uid).get();
  if (!user.exists) throw new Error("no_user");
  const now = new Date().toISOString();
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.data() as { plan?: unknown; balance?: number; unit?: number } | undefined;
    const curBalance = cur
      ? cur.unit === 100
        ? Number(cur.balance) || 0
        : Math.round((Number(cur.balance) || 0) * 100)
      : 0;
    const balance = Math.max(curBalance, planCard(plan).credits);
    const data = { plan, balance, unit: 100, planAt: now, planBy: by, updatedAt: now };
    // 무료 체험 마감으로 기다리던 계정에 요금제를 주면 기다림 표시도 지운다 (다음 로그인까지 기다리지 않게)
    if (snap.exists)
      tx.update(
        ref,
        plan === "free"
          ? data
          : { ...data, trial: FieldValue.delete(), trialDeniedBy: FieldValue.delete() },
      );
    else tx.create(ref, { ...data, createdAt: now });
    tx.create(db.collection("planLogs").doc(), {
      uid,
      from: cur ? String(cur.plan ?? "free") : "free",
      to: plan,
      balanceBefore: curBalance,
      balanceAfter: balance,
      by,
      at: now,
    });
    return { plan, balance };
  });
  return result;
}
