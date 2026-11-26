import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import EventForm from "@/components/event/EventForm";
import { getSessionUser } from "@/lib/auth/session";
import { findStoreForUser, listTreatments, storeToForm } from "@/lib/event/store";

export const metadata: Metadata = { title: "첫 방문 이벤트" };

/**
 * 행사 홍보 세트 1단계: 행사 입력 양식 ( /create/event ). 로그인해야 들어온다 (proxy.ts).
 * 메뉴에는 아직 없다 (흐름이 다 된 뒤에 넣음, 2026-11-13 사용자 결정). 가게 정보가 저장돼 있으면 채워서 보낸다.
 */
export default async function EventPage() {
  const user = await getSessionUser();
  const store = user ? await findStoreForUser(user.uid).catch(() => null) : null;
  const saved = store ? await listTreatments(store.id).catch(() => []) : [];
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      <EventForm admin={user?.role === "manager"} initialStore={store ? storeToForm(store) : null} savedTreatments={saved.map(({ name, regularPrice, durationMin, steps, recommend }) => ({ name, regularPrice, durationMin, steps, recommend }))} />
    </StudioShell>
  );
}
