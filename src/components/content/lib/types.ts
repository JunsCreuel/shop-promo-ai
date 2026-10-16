import type { Booking, EventBenefitType, PhotoKind, Post, Region } from "@/lib/types";

/**
 * SNS·플레이스 글 화면(모듈 E)이 쓰는 모양.
 *
 * 화면(브라우저)에는 가게 문서를 통째로 보내지 않는다.
 * 글을 만들고 붙여 넣기 좋게 조립하는 데 필요한 값만 골라 ContentShop 으로 보낸다 (toContentShop).
 * 메모(ownerMemo, managerMemo)·주인 uid·구독 정보는 여기에 없다.
 */

export interface ContentEvent {
  id: string;
  title: string;
  /** 혜택 원문. 예: "첫 방문 20% 할인" (서버·화면이 데이터 그대로 붙인다) */
  benefitText: string;
  conditions: string;
  target: string;
  startDate: string | null;
  endDate: string | null;
  active: boolean;
  benefitType: EventBenefitType;
}

export interface ContentMenu {
  id: string;
  name: string;
  /** 메뉴 설명이 있는지 (메뉴 소개 글의 근거) */
  hasDescription: boolean;
  isSignature: boolean;
}

export interface ContentPhoto {
  id: string;
  url: string;
  note: string;
  kind: PhotoKind;
}

export interface ContentShop {
  id: string;
  name: string;
  category: string;
  /** 동네·역 (가게 페이지에 공개되는 값) */
  region: Region;
  /** 예약 경로 (가게 페이지에 공개되는 값) */
  booking: Booking;
  /** 가게 대표 전화 (가게 페이지에 공개되는 값. 예약 경로가 전화일 때 안내에 씀) */
  phone: string;
  /** 공간 소개 글의 근거(소개·장점·사진 설명)가 하나라도 있는지 */
  hasSpaceInfo: boolean;
  menus: ContentMenu[];
  events: ContentEvent[];
  photos: ContentPhoto[];
}

/** kind 별로 나눠서 Omit (그냥 Omit 하면 kind 구분이 사라진다) */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** 화면에 보내는 글 초안 (만든 사람 uid 는 빼고 보낸다) */
export type ClientPost = DistributiveOmit<Post, "createdByUid">;
export type ClientPostOf<K extends Post["kind"]> = Extract<ClientPost, { kind: K }>;
