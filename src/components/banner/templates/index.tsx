import type { BannerModel } from "@/lib/banner/model";
import { EventTemplate } from "./EventTemplate";
import { MenuBoardTemplate } from "./MenuBoardTemplate";
import { NoticeTemplate } from "./NoticeTemplate";

/**
 * 배너 종류에 맞는 템플릿 (next/og ImageResponse 로 PNG 가 된다 — 서버 전용).
 * photoSrc: 배경 사진 (data: 주소). 없으면 null.
 */
export function BannerTemplate({ model, photoSrc }: { model: BannerModel; photoSrc: string | null }) {
  switch (model.kind) {
    case "event":
      return <EventTemplate model={model} photoSrc={photoSrc} />;
    case "menuBoard":
      return <MenuBoardTemplate model={model} photoSrc={photoSrc} />;
    case "notice":
      return <NoticeTemplate model={model} photoSrc={photoSrc} />;
  }
}
