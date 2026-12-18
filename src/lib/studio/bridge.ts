/**
 * 윈도우 프로그램의 포스터 화면(desktop/src/Room.tsx)과 사이트 제작 대화가 주고받는 값.
 * 본체(desktop/main.cjs cleanState)가 모양과 길이를 다시 확인한다
 */
export type BridgeSlot = {
  slot: number;
  state: "loading" | "done" | "error";
  /** 디자인 이름 */
  look: string;
  /** 내 디자인에 저장된 그림 주소. 아직 저장 전이면 빈 글 */
  src: string;
  /** 고치기 전 그림 주소 */
  prev: string;
  message: string;
};
export type BridgePhase =
  | "idle"
  /** 의뢰 내용을 주고받는 중 */
  | "talk"
  | "reading"
  /** 의뢰를 정리하는 중. 이때까지만 멈출 수 있다 */
  | "making"
  /** 그릴 사진을 고를 차례 */
  | "photo"
  | "drawing"
  | "done"
  | "failed";
export type BridgeState = {
  phase: BridgePhase;
  /** 시안을 만들 수 있을 만큼 정해짐 */
  ready: boolean;
  /** 고칠 말을 읽는 중 */
  asking: boolean;
  why: string;
  /** 누르면 줄어드는 횟수 ("1회 사용"). 세지 않는 계정이면 빈 글 */
  cost: { make: string; fix: string; retry: string; more: string };
  /** 다른 시안 세트를 더 만들 수 있음 */
  more: boolean;
  photos: number;
  /** "이렇게 만들게요"의 줄. 대화를 벗어나면 null */
  rows: { key: string; label: string; value: string }[] | null;
  /** 이 대화에서 담당자가 적은 말 */
  said: string[] | null;
  slots: BridgeSlot[];
};
export const BLANK: BridgeState = { phase: "idle", ready: false, asking: false, why: "", cost: { make: "", fix: "", retry: "", more: "" }, more: false, photos: 0, rows: null, said: null, slots: [] };

export type BridgeCommand =
  | { do: "make" }
  | { do: "stop" }
  | { do: "retry" }
  | { do: "say"; text: string }
  | { do: "photos"; photos: string[] }
  | { do: "pick"; slot: number }
  | { do: "more" }
  /** photo 가 있으면 그 사진으로 배경 사진을 바꾼다 (긴 변 1600 JPEG) */
  | { do: "fix"; slot: number; text: string; photo?: string };

/** 고칠 말 한 번의 길이 */
export const FIX_MAX = 400;

export type PromoHost = { post(state: BridgeState): void; on(fn: (cmd: BridgeCommand) => void): () => void };
