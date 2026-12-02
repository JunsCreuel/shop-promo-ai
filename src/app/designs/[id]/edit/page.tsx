import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import { EditStart } from "@/components/design/EditStart";
import { getSessionUser } from "@/lib/auth/session";
import { LOGIN_PATH } from "@/lib/auth/constants";
import { getCreditStatus } from "@/lib/credits/credits";
import { watermarkOn } from "@/lib/credits/plans";
import { getDesign, splitSlotsOf } from "@/lib/designs/designs";
import { copyMatchesSlot } from "@/lib/designs/slotEdit";

export const metadata: Metadata = { title: "디자인 수정" };

/** 새 홍보물은 나누기 편집기 대신 결과 화면 수정(글자 고치기 · 말로 고치기)으로 (2026-12-02 대표). 되돌리려면 false */
const EDIT_TOOLS_ONLY = true;

/**
 * 수정 모드 ( /designs/{id}/edit?slot=… ) — P-025 2026-11-29 대표 "수정 모드로 통합해": 예전 "무엇을 고칠까요?" 다섯 갈래 대신 곧장 편집기 하나.
 * - 새 홍보물이 아니면 그 디자인을 편집기로 (비용 없음)
 * - 새 홍보물이고 그 시안을 이미 열었으면(사본이 그 칸 비율 그대로) 그 사본을 편집기로 (무료)
 * - 처음 여는 시안이면 시안 고르기 + "수정하기 · 수정 1번 사용" (누르기 전에 비용, 기준집)
 */
export default async function DesignEditPage({ params, searchParams }: PageProps<"/designs/[id]/edit">) {
  const { id } = await params;
  const { slot, tool } = await searchParams;
  // 펼친 채로 열 도구 (?tool=, 예전 ?fix= 는 text)
  const pickTool = tool === "text" || tool === "photo" || tool === "size" || tool === "move" ? tool : null;
  const toolQ = pickTool ? `&tool=${pickTool}` : "";
  const user = await getSessionUser();
  if (!user) redirect(`${LOGIN_PATH}?next=${encodeURIComponent(`/designs/${id.slice(0, 40)}/edit`)}`);
  const d = await getDesign(user, id).catch(() => null);
  if (!d) notFound();
  if (d.mode === "cards") redirect(`/create/cards?d=${d.id}`);
  if (d.mode === "blog") redirect(`/create/blog?d=${d.id}`);
  if (d.mode !== "full") redirect(`/banner?d=${d.id}${toolQ}`);
  // 새 홍보물의 수정 = 결과 화면의 글자 고치기 · 말로 고치기 (2026-12-02 대표 "누끼 · 위치 · 지우기 · 크기 변경 · 사진 추가 다 빼") — 예전 나누기 편집기로 보내지 않음
  if (EDIT_TOOLS_ONLY) redirect(`/designs/${d.id}${typeof slot === "string" ? `?slot=${encodeURIComponent(slot)}` : ""}`);
  const full = (d.meta as { full?: { edits?: unknown; edited?: unknown; aspect?: unknown } } | undefined)?.full ?? {};
  const pages = d.pages?.length ? d.pages : [{ background: d.background, layers: d.layers }];
  const own = (src: unknown) => (typeof src === "string" && src.startsWith(`/api/designs/${d.id}/asset/`) ? src : null);
  // 고친 모습이 있으면 그 그림 (P-016 구조 4)
  const edited = Array.isArray(full.edited) ? full.edited : [];
  const images = pages.map((p, i) => own(edited[i]) ?? own((p.layers[0] as { src?: unknown } | undefined)?.src));
  const edits = Array.isArray(full.edits) ? full.edits.map((e) => (typeof e === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(e) ? e : null)) : [];
  const want = Number(typeof slot === "string" ? slot : NaN);
  const pick = Number.isInteger(want) && images[want] ? want : Math.max(0, images.findIndex(Boolean));
  // 이미 연 시안: 사본이 살아 있고 그 칸 비율 그대로면 곧장 편집기 (다른 비율로 다시 그린 사본이면 아래 "수정하기"가 서버에서 새로 나눔 · 무료)
  const known = edits[pick];
  const copy = known ? await getDesign(user, known).catch(() => null) : null;
  if (known && copy && copyMatchesSlot(copy.layers, full.aspect)) redirect(`/banner?d=${known}${toolQ}`);
  const credits = await getCreditStatus(user).catch(() => null);
  const unlimited = Boolean(credits?.unlimited);
  return (
    <StudioShell admin={user.role === "manager"} owner={user.uid}>
      <EditStart id={d.id} title={d.title} images={images} edits={edits} paid={splitSlotsOf(d)} slot={pick} tool={pickTool} unlimited={unlimited} trial={Boolean(credits && !unlimited && watermarkOn(credits.plan))} />
    </StudioShell>
  );
}
