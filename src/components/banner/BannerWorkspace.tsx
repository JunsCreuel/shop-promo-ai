"use client";

import { useState } from "react";
import { Card } from "@/components/ui";
import type { P3_1Output, QuotaRemaining } from "@/lib/ai/types";
import { clientBannerKey, type BannerWorkspaceData, type ClientBannerEntry, type ClientEvent } from "@/lib/banner/clientData";
import type { BannerSize, BannerType } from "@/lib/banner/spec";
import { BannerPreview } from "./BannerPreview";
import { ConditionsShortPanel } from "./ConditionsShortPanel";
import { CopyPanel } from "./CopyPanel";
import { EventPanel } from "./EventPanel";
import { KindPicker } from "./KindPicker";
import { MenuBoardPanel } from "./MenuBoardPanel";
import { NEW_NOTICE, NoticePanel } from "./NoticePanel";

/** 처음 고를 이벤트: 진행 중인 것 먼저 */
function firstEventId(events: ClientEvent[]): string | null {
  return (events.find((e) => e.active && !e.ended) ?? events[0])?.id ?? null;
}

/**
 * 배너 만들기 화면 전체 (/dashboard/banners).
 * 1 종류 고르기 → 2 내용(이벤트·메뉴·공지) → 3 문구 만들기·고르기·저장 → 4 미리보기·내려받기
 *
 * 가게 데이터는 서버(page.tsx)가 필요한 필드만 골라 넘긴다. 저장은 모두 서버 API 가 다시 검사한다.
 */
export function BannerWorkspace({
  data,
  canEdit,
  canGenerate,
  initialQuota,
}: {
  data: BannerWorkspaceData;
  /** 저장·미리보기를 쓸 수 있는지 (구독이 살아 있음) */
  canEdit: boolean;
  /** AI 문구 만들기를 쓸 수 있는지 (요금제·구독) */
  canGenerate: boolean;
  initialQuota: QuotaRemaining | null;
}) {
  const [kind, setKind] = useState<BannerType>(data.events.length > 0 ? "event" : "menuBoard");
  const [events, setEvents] = useState(data.events);
  const [eventId, setEventId] = useState<string | null>(firstEventId(data.events));
  const [entries, setEntries] = useState<Record<string, ClientBannerEntry>>(() =>
    Object.fromEntries(data.entries.map((entry) => [entry.key, entry])),
  );
  const notices = Object.values(entries)
    .filter((e) => e.bannerType === "notice")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const [noticeId, setNoticeId] = useState<string>(notices[0]?.targetId ?? NEW_NOTICE);
  const [quota, setQuota] = useState<QuotaRemaining | null>(initialQuota);
  const [proposal, setProposal] = useState<P3_1Output | null>(null);
  // 조건 줄을 바꾸면 미리보기를 새로 받기 위한 번호
  const [previewNonce, setPreviewNonce] = useState(0);

  const event = events.find((e) => e.id === eventId) ?? null;
  const targetId = kind === "event" ? (event?.id ?? undefined) : kind === "notice" && noticeId !== NEW_NOTICE ? noticeId : undefined;
  const key = clientBannerKey(kind, targetId);
  const entry = entries[key] ?? null;
  const ready = kind === "event" ? event !== null : kind === "menuBoard" ? data.menus.length > 0 : entry !== null;

  function rememberEntry(saved: ClientBannerEntry) {
    setEntries((all) => ({ ...all, [saved.key]: saved }));
  }

  function rememberConditionsShort(conditionsShort: Partial<Record<BannerSize, string>>) {
    setEvents((all) => all.map((e) => (e.id === eventId ? { ...e, conditionsShort } : e)));
    setPreviewNonce((n) => n + 1);
  }

  return (
    <div className="space-y-5">
      <Card title="1. 배너 종류">
        <KindPicker
          value={kind}
          onChange={(next) => {
            setKind(next);
            setProposal(null);
          }}
        />
      </Card>

      <Card title={kind === "event" ? "2. 알릴 이벤트" : kind === "menuBoard" ? "2. 가격표에 들어갈 메뉴" : "2. 공지 내용"}>
        {kind === "event" && (
          <div className="space-y-4">
            <EventPanel
              events={events}
              selectedId={eventId}
              onSelect={(id) => {
                setEventId(id);
                setProposal(null);
              }}
            />
            {event && canEdit && (
              <ConditionsShortPanel
                key={event.id}
                shopId={data.shopId}
                event={event}
                canGenerate={canGenerate}
                proposal={proposal}
                onProposal={setProposal}
                onSaved={rememberConditionsShort}
              />
            )}
          </div>
        )}
        {kind === "menuBoard" && <MenuBoardPanel menus={data.menus} hasPhoto={Boolean(entry?.photoId)} />}
        {kind === "notice" && (
          <NoticePanel
            shopId={data.shopId}
            notices={notices}
            selectedId={noticeId}
            canEdit={canEdit}
            onSelect={setNoticeId}
            onSaved={(saved) => {
              rememberEntry(saved);
              setNoticeId(saved.targetId);
            }}
          />
        )}
      </Card>

      {ready && canEdit && (
        <Card title="3. 문구" description="AI 가 만든 후보를 고르거나 직접 고쳐 주세요. 가격·할인·날짜 같은 숫자는 가게 정보에서 그대로 들어가요.">
          {/* key: 배너가 바뀌면 고치던 내용을 새로 시작 (공지 내용이 바뀌어도) */}
          <CopyPanel
            key={`${key}:${kind === "notice" ? JSON.stringify(entry?.notice) : ""}`}
            shopId={data.shopId}
            bannerType={kind}
            targetId={targetId}
            notice={entry?.notice ?? null}
            entry={entry}
            photos={data.photos}
            canGenerate={canGenerate}
            canEdit={canEdit}
            quota={quota}
            onQuota={(remaining) => remaining && setQuota(remaining)}
            onSaved={rememberEntry}
            onConditionsProposal={(next) => kind === "event" && setProposal(next)}
          />
        </Card>
      )}

      {ready && canEdit && (
        <Card title="4. 미리보기·내려받기" description="인스타그램 피드(정사각·세로)와 스토리 크기로 만들어져요.">
          <BannerPreview
            shopId={data.shopId}
            shopName={data.shopName}
            bannerType={kind}
            targetId={targetId}
            version={`${entry?.updatedAt ?? "new"}-${previewNonce}`}
          />
        </Card>
      )}
    </div>
  );
}
