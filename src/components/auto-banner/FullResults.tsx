"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { DraftAspect, DraftInput } from "@/components/admin/fullDraft";
import { pingFunnel } from "@/components/funnel/ping";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { LOOK_INFO, type Contact, type CustomerLook, type GridCell } from "./fullEngine";
import { loadDesign, saveDesign } from "./designsClient";
import {
  firstShown,
  fullDesignPayload,
  fullJobFromDesign,
  savedLogos,
  type SlotPrev,
} from "./fullSave";
import type { IndustryId } from "./brief";
import { blobFrom, blobToDataUrl } from "@/lib/blobFrom";
import { fullRenderBody } from "./fullBody";
import { placeBoxClass } from "./agent/webFlow";
import { SET_SIZE, extraSetLooks } from "./extraSet";
import { wishLooks } from "./wish";
import { MEDICAL_REVIEW_NOTE } from "./medicalAd";
import { situationById } from "./situations";
import { swapField } from "@/components/banner-editor/pieceText";
import { TALK_KEEP, type TalkLine } from "./agent/agentTalk";
import { OwnerLine } from "./agent/TalkLines";
import { ARROW_SOON, arrowIn, carryStory, passOn } from "./agent/arrows";
import { BLOG_OPEN, CARDS_OPEN } from "./productRules";
import { nextOffer } from "./agent/nextOffer";
import { forgetTaste } from "@/components/profile/TasteList";
import { isTasteLook } from "@/lib/taste/tasteLooks";
import { tasteLabel, type ShopTaste, type TasteId } from "@/lib/taste/tastes";
import {
  actionable,
  nextLines,
  planReply,
  type ResultKind,
  type ResultPlan,
  type SizeTarget,
} from "./agent/resultPlan";
import { ResultSteps } from "./ResultSteps";
import {
  FONTS,
  FONT_IDS,
  nowPx,
  paintTweak,
  sizeSteps,
  tweakLine,
  type FontId,
  type Nat,
} from "./posterTweak";
import { PosterTap } from "./PosterTap";
import { TELL_LABEL, flagged, tellsOf, type Tell } from "@/lib/auto/tells";
import {
  NO_PICK,
  canBeBg,
  keepDone,
  mergePair,
  tasteOf,
  toggleRole,
  type MergePick,
  type MergeRole,
} from "./mergePick";

/**
 * 새 홍보물 결과 (2026-11-19 손님 화면 연결): 서로 다른 기법 4장(무료 체험 2장)을 그리고 오는 대로 보여 준다.
 * ③ 2026-11-24 사용자 "디자인 2개 먼저, 2개는 원할 때": 4장짜리는 처음 2칸만 그리고, 나머지 2칸은 "디자인 2개 더 받기"로 같은 쿠폰을 써서 그린다.
 *   쿠폰은 처음 그리는 칸 · 검사에서 떨어진 칸 · "2개 더"에만 쓴다 (다 그린 칸 다시 받기는 크레딧 — "2개 더" 몫을 몰래 쓰지 않게).
 * 하나를 누르면 크게 보고 다운로드 · 다시 그리기(쿠폰이 남으면 무료, 아니면 150크레딧).
 * 서버(/api/auto/full)가 글자 검사를 통과한 그림만 준다. 못 통과하면 그 칸은 "다시 그리기" (쓴 쿠폰·크레딧은 서버가 돌려줌).
 */
export type FullJob = {
  /** 바뀌면 처음부터 다시 그린다 */
  id: number;
  ticket: string | null;
  /** 만들 것 (a2·sns) — 내 디자인 저장용 */
  sizeId: string;
  draft: DraftInput;
  aspect: DraftAspect;
  looks: CustomerLook[];
  industry: IndustryId | "";
  /** 영어 업종 · 주인공 설명 (분석 AI) */
  industryEn: string;
  subject: string;
  /** 그림에 꼭 보여야 하는 것 (분석 AI 가 홍보마다 정함: 임플란트 → 치아) */
  focus?: string;
  bigWord: string;
  /** 상황 id (situations.ts, 2026-11-20). 서버가 주인공·규칙을 상황 표에서 읽는다 */
  situation?: string;
  /** 디자인 요청 (사장님 말 그대로, wish.ts) */
  wish?: string;
  /** 사장님이 적은 줄 (그림에 한 번만, 서버 되풀이 검사) */
  once?: string[];
  /** 사장님 상품 사진 (data URL) */
  /** 사진 먼저로 고른 장면 사진이면 true — 사진 계열 디자인은 배경째 그대로 (2026-11-25) */
  photoScene?: boolean;
  /** 웹배너 올릴 곳 id (webPlaces.ts WEB_PLACES, P-028 C) — 서버가 그 자리 크기로 늘린다 (포스터 디자인팀 연결 뒤, 그전엔 서버가 무시) */
  place?: string;
  photo: string | null;
  /** 아래 로고 줄 (2026-12-08 대표): 기관 · 후원 로고 (data URL, 저장 뒤엔 이 디자인 저장소 주소) — 서버가 비워 둔 아래 띠에 원본 그대로 붙임 */
  logos?: string[];
  /** 메뉴 이름·가격 (정보 패널·체크·가격 줄이 따로 받음) */
  items?: GridCell[];
  /** 상업 레이아웃 아래 띠의 전화·주소 (2026-11-24) */
  contact?: Contact | null;
  /** 무료 체험 (2026-11-25 부터 서버가 그림에 표시를 박아서 줌 — 긴 변 1600 · PROMO. · QR 배지, lib/auto/freeMark.tsx) */
  watermark: boolean;
  shopName: string;
  /** 내 디자인에 저장된 디자인 (다시 열었을 때) */
  designId?: string | null;
  /** 이 디자인으로 무료로 더 받을 수 있는 인쇄용 고화질 횟수 (0 이면 다음은 "1회 사용", 서버 hqUses) */
  hqFreeLeft?: number;
  /** 장마다 "수정"으로 연 편집 디자인 (한 번 연 장은 다시 나누지 않고 그 디자인을 연다, 2026-11-19) */
  edits?: (string | null)[];
  /** 칸마다 고친 모습 그림 (수정 화면 [완료], P-016 구조 4). 있으면 그 칸은 고친 모습으로 보이고 받아진다 */
  edited?: (string | null)[];
  /** 칸마다 그 그림을 그린 글 (고쳐 그리기가 "무엇을 바꿀지" 알려고, P-018 C13) */
  drawn?: (string[] | null)[];
  /** 칸마다 고치기 전 그림 · 그 글 ("이전 그림으로", 0원) */
  prev?: (SlotPrev | null)[];
  /** 칸마다 다른 크기 결과 { 비율: 그림 주소 } (수정 화면 "이 크기로 다시 그리기", 서버가 원본 디자인에 남김) */
  sizes?: (Record<string, string> | null)[];
  /** 칸마다 두 시안을 합친 칸이면 { 배경 칸, 글자 칸 } (P-024). 합친 칸은 처음 칸들 뒤에 붙고 "2개 더"의 wait 칸과 상관없다 */
  merged?: ({ bg: number; text: number } | null)[];
  /** ③ 지금까지 보여 준 칸 수 (다시 열었을 때, 없으면 전부) */
  shown?: number;
  /** 쿠폰 기한 (지나면 "2개 더"가 크레딧) */
  ticketUntil?: number;
};

/** wait = 아직 안 그린 칸 ("디자인 2개 더 받기"로 그림, 화면·진행 패널에 안 나옴) */
/** pay = 쿠폰 칸이 없어 다시 만들면 1번 쓰는 칸 (P-008 R3: 서버가 ticketOnly 에 409 를 준 칸) */
/** reasons = 글자 검사에서 떨어진 까닭 종류 (서버 422, P-018 B10) */
/** merged = 두 시안을 합친 칸 { 배경 칸, 글자 칸 } (P-024) — 다시 만들기도 같은 두 칸을 다시 합친다 */
type Slot = {
  look: CustomerLook;
  status: "loading" | "done" | "error" | "wait";
  image?: string;
  /** 조잡한 AI 디자인 신호 — 서버가 관리자에게만 줌 (자동 검사 1단계) */ tells?: Tell[];
  message?: string;
  reasons?: string[];
  pay?: boolean;
  merged?: { bg: number; text: number };
};

/** 디자인 한 기록의 칸 수 상한 (서버 designBodySchema pages 10) */
const MAX_SLOTS = 10;

/** 디테일 수정 대화 한 번 (slot = 그때 보던 시안, owner 가 비면 PROMO 가 먼저 한 말, plan = 버튼으로 할 일 — 질문 · 잡담이면 없음, done = 이미 누름) */
type ChatEntry = {
  slot: number;
  owner: string;
  reply: string;
  plan: ResultPlan | null;
  done?: boolean;
  /** 이 말에서 새로 기억한 디자인 취향 */ learned?: TasteId[];
};

/** 다운로드·수정을 누를 때 퍼널 "고름"을 셀지: 손님이 직접 고른 칸이 없고(크게 보이던 첫 칸) 그 칸이 완성일 때만. 떨어진 칸은 세지 않음 */
export function countPickOnUse(chosen: number | null, status: string | undefined): boolean {
  return chosen === null && status === "done";
}

/** 다른 크기 이름 (수정 화면 크기 목록과 같은 말, banner-editor/templates.ts BANNER_SIZES) */
const SIZE_NAME: Record<string, string> = {
  "1:1": "인스타 피드 1:1",
  "4:5": "인스타 피드 4:5",
  "16:9": "블로그·웹 배너 16:9",
  "9:16": "스토리·세로 배너 9:16",
  "3:4": "세로 3:4",
};

/** 인쇄용 고화질 파일의 이름 (버튼 · 작업 중 · 받은 파일 줄) */
const PRINT_NAME = "인쇄용 고화질";

const ASPECT_CLASS: Record<DraftAspect, string> = {
  "1:1": "aspect-square",
  "4:5": "aspect-[4/5]",
  "3:4": "aspect-[3/4]",
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16]",
};

export function FullResults({
  job,
  saved,
  unlimited = false,
  talkHost = null,
  onTaste,
  onCredits,
  onSaved,
  onProgress,
}: {
  job: FullJob;
  saved?: (string | null)[];
  /** 관리자 (세지 않음 → 버튼에 "사용"을 붙이지 않음) */ unlimited?: boolean;
  /** 수정 대화를 놓을 자리 (넓은 화면 왼쪽 칸 — 만들기 대화가 이어지는 곳). 없으면 시안 아래 */ talkHost?: HTMLElement | null;
  /** 기억한 디자인 취향이 바뀜 (다음 만들기가 씀) */ onTaste?: (t: ShopTaste) => void;
  onCredits?: (credits: number | null) => void;
  onSaved?: (designId: string) => void;
  onProgress?: (states: ("loading" | "done" | "error")[]) => void;
}) {
  // 다시 열었으면 저장된 그림 그대로 (그리지 않음), 새로 만들면 처음 칸만 "제작 중" (③ 4장짜리는 2칸)
  // 합친 칸(P-024)은 처음 칸들 뒤에 붙고 "2개 더"의 wait 와 상관없다 — 보여 준 칸 수는 처음 칸들만 센다
  const router = useRouter();
  const [base] = useState(() => job.looks.filter((_, i) => !job.merged?.[i]).length);
  const [firstCount] = useState(() =>
    saved ? Math.min(job.shown ?? base, base) : firstShown(base),
  );
  const [slots, setSlotsState] = useState<Slot[]>(() =>
    job.looks.map((look, i): Slot => {
      const merged = job.merged?.[i] ?? undefined;
      if (!merged && i >= firstCount) return { look, status: "wait" };
      const s: Slot = saved
        ? saved[i]
          ? { look, status: "done", image: saved[i] as string }
          : { look, status: "error", message: "제작 실패." }
        : { look, status: "loading" };
      return merged ? { ...s, merged } : s;
    }),
  );
  const slotsRef = useRef(slots);
  // 2026-11-25 버그: 상태 함수 안에서 slotsRef 를 바꾸면 React 가 다음 그리기 때 계산해서, 바로 뒤 저장(persist)이 방금 끝난 칸을
  // "그리는 중"으로 읽고 빈 쪽으로 저장했다 (마지막에 끝난 칸이 내 디자인에서 "제작 실패"). → 바꾸는 즉시 slotsRef 부터.
  const setSlots = (f: (s: Slot[]) => Slot[]) => {
    const next = f(slotsRef.current);
    slotsRef.current = next;
    setSlotsState(next);
  };

  // 내 디자인 자동 저장 (2026-11-19 보안 점검 1번: 메모리에만 있어 새로고침하면 사라지던 것). 그림이 올 때마다 차례로 저장한다
  const designId = useRef<string | null>(job.designId ?? null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  // 로고는 처음 저장 뒤 저장소 주소로 바꿔 둔다 (저장할 때마다 다시 올리지 않게)
  const logosRef = useRef<string[]>(job.logos ?? []);
  function persist() {
    queue.current = queue.current.then(async () => {
      const cur = slotsRef.current;
      // 이미 저장된 그림은 저장소 주소(아래에서 바꿔 둠)라 다시 올라가지 않는다
      const images = cur.map((x) => (x.status === "done" && x.image ? x.image : null));
      if (!images.some(Boolean)) return;
      const first = images.find(Boolean) as string;
      const thumb = await thumbOf(first).catch(() => undefined);
      const res = await saveDesign(
        designId.current,
        fullDesignPayload(
          {
            ...job,
            logos: logosRef.current,
            wish: wish.current.text || undefined,
            looks: cur.map((x) => x.look),
            merged: cur.map((x) => x.merged ?? null),
            draft: text.current.draft,
            edits: edits.current,
            edited: editedRef.current,
            drawn: drawnTexts.current,
            prev: prevs.current,
            sizes: sizesRef.current,
            shown: cur.filter((x) => x.status !== "wait" && !x.merged).length,
          },
          images,
          thumb,
        ),
      );
      if (!res) return;
      designId.current = res.id;
      rememberShop();
      const pages = res.pages ?? [];
      // 저장소 주소로 바뀐 그림을 화면에도 쓴다 (다음 저장 때 같은 그림을 다시 올리지 않게)
      const urls = pages.map(
        (p) => ((p.layers[0] as { src?: unknown } | undefined)?.src as string | undefined) ?? null,
      );
      setSlots((s) =>
        s.map((x, i) =>
          x.status === "done" && urls[i] && x.image === images[i]
            ? { ...x, image: urls[i] as string }
            : x,
        ),
      );
      const kept = savedLogos(pages, res.id);
      if (kept.length === logosRef.current.length) logosRef.current = kept;
      onSaved?.(res.id);
    });
  }
  // 만들기에서 적은 가게 이름·전화·주소를 마이페이지 가게 정보에 남긴다 — 새 주문의 첫 저장 때 한 번 (P-018 B11, 다시 연 디자인은 안 함)
  const shopKept = useRef(Boolean(saved));
  function rememberShop() {
    if (shopKept.current) return;
    shopKept.current = true;
    const p = {
      name: job.shopName.trim().slice(0, 40),
      phone: (job.contact?.phone ?? "").trim().slice(0, 30),
      address: (job.contact?.address ?? "").trim().slice(0, 80),
    };
    if (!p.name && !p.phone && !p.address) return;
    void fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...p, merge: true }),
    }).catch(() => null);
  }
  // 만드는 과정 패널에 장마다 상태를 알린다 (2026-11-19 만드는 과정 보여 주기)
  useEffect(() => {
    onProgress?.(
      slots.filter((x) => x.status !== "wait").map((x) => x.status as "loading" | "done" | "error"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 상태가 바뀔 때만
  }, [slots]);
  const [chosen, setPicked] = useState<number | null>(null);

  const edits = useRef<(string | null)[]>(job.edits ? [...job.edits] : []);
  // 칸마다 그린 글 (P-018 C13 고쳐 그리기)
  const drawnTexts = useRef<(string[] | null)[]>(job.drawn ? [...job.drawn] : []);
  // 칸마다 고치기 전 그림 (2026-12-07 대표 "되돌리기 만들기": 수정 반영이 그림을 덮어써 돌아갈 수 없었음). 한 단계만, 되돌리면 지금 그림과 자리를 바꿈
  const setDrawn = (i: number, v: string[] | null) => {
    while (drawnTexts.current.length <= i) drawnTexts.current.push(null);
    drawnTexts.current[i] = v;
  };
  const prevs = useRef<(SlotPrev | null)[]>(job.prev ? [...job.prev] : []);
  const [prevOn, setPrevOn] = useState<boolean[]>(() => (job.prev ?? []).map(Boolean));
  const setPrev = (i: number, v: SlotPrev | null) => {
    while (prevs.current.length <= i) prevs.current.push(null);
    prevs.current[i] = v;
    setPrevOn(prevs.current.map(Boolean));
  };
  // 고친 모습 (수정 화면 [완료]). 화면에 보이는 그림 = 고친 모습이 있으면 그것, 없으면 처음 그림 (P-016 구조 4 · 2-2 안 A)
  const [edited, setEditedState] = useState<(string | null)[]>(() => [...(job.edited ?? [])]);
  const editedRef = useRef(edited);
  const setEdited = (i: number, v: string | null) => {
    const next = [...editedRef.current];
    while (next.length <= i) next.push(null);
    next[i] = v;
    editedRef.current = next;
    setEditedState(next);
  };
  // 예전 수정 화면(누끼 나누기 편집기)은 결과 화면에서 빼고 글자 고치기 · 말로 고치기로 바꿈 (2026-12-02 대표 "필요없는 거 다 빼")
  const [editMsg, setEditMsg] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  // 수정 = 글자 고치기 · 말로 고치기 (2026-12-02 대표)
  const [fix, setFix] = useState(false);
  const [fixLines, setFixLines] = useState<string[]>([]);
  const [talk, setTalk] = useState("");
  // 디테일 수정 = PROMO 와 대화 (대화 에이전트 2단계, 2026-12-03 대표 "에이전트 고도화"): 말 → PROMO 가 할 일을 카드로 → 손님이 버튼(비용 표시)을 눌러야 그림
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [asking, setAsking] = useState(false);
  const talkRef = useRef<HTMLTextAreaElement>(null);
  const talkEnd = useRef<HTMLDivElement>(null);
  // 칸마다 다른 크기 결과. 저장(persist)은 서버 저장 주소만 (sizesRef), 화면은 방금 받은 그림도 (sizeView)
  const sizesRef = useRef<(Record<string, string> | null)[]>(job.sizes ? [...job.sizes] : []);
  const [sizeView, setSizeView] = useState<(Record<string, string> | null)[]>(() => [
    ...(job.sizes ?? []),
  ]);
  const keepSizes = (next: (Record<string, string> | null)[]) => {
    sizesRef.current = next;
    setSizeView([...next]);
  };
  /** 지금 만드는 다른 크기 · 인쇄용 고화질의 이름 */
  const [working, setWorking] = useState<string | null>(null);
  // 추가 구매 제안 (대화 에이전트 3단계, 2026-12-03 대표): 받은 뒤 다운로드 위에 하나. offOffers = 이미 답한 것
  const [offer, setOffer] = useState<ResultPlan | null>(null);
  const [offOffers, setOffOffers] = useState<ResultKind[]>([]);
  // 인쇄용 고화질: 남은 무료 횟수 · 칸마다 받은 파일 (그 칸 그림이 바뀌면 안 보임)
  const [hqFree, setHqFree] = useState(job.hqFreeLeft ?? 0);
  const [hqFiles, setHqFiles] = useState<Record<number, { of: string; url: string }>>({});
  const { save, retry } = useSaveFiles();
  const live = useRef(job.id);
  const drafts = useRef<Record<number, string>>({});
  /** 이 주문의 글 (그리기 · "2개 더" · 내 디자인 저장). 글 고치기는 수정 모드 "글자 수정 · 추가"에서 (P-025 — 예전 "이 글로 다시 만들기" 칸은 없앰) */
  const text = useRef<{ draft: DraftInput; once: string[] | undefined }>({
    draft: job.draft,
    once: job.once,
  });
  // 결과 화면 위 세 칸 (P-020 B 디자인·UX팀, 팀장 승인 범위): 다운로드를 한 번 눌렀는지 + 누르면 갈 자리 셋 (그리기·저장·차감과 무관)
  const [downloaded, setDownloaded] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLElement>(null);
  const downloadRef = useRef<HTMLDivElement>(null);
  /** 디자인 요청: 결과를 보고 통째로 바꿔 달라고 하면 새로 말한 것만 (앞서 말한 색이 섞이지 않게), 고른 사진의 배경도 새로 (상품은 그대로) */
  const wish = useRef({ text: job.wish ?? "", restage: false });
  const want = (instruction: string) => {
    if (instruction) wish.current = { text: instruction, restage: true };
  };
  /** 칸마다 몇 번 그렸는지 — 다시 받으면 다른 팔레트·사진 방향 (서버 업종 규칙 variant) */
  const tries = useRef<Record<number, number>>({});
  /** 새 홍보물 쿠폰의 남은 칸 수 (서버 응답 rendersLeft, 모르면 null — P-008 R3) */
  const [left, setLeft] = useState<number | null>(null);

  /**
   * useTicket = 쿠폰으로 (처음 칸 · 떨어진 칸 · "2개 더"). 다 그린 칸 다시 받기는 쿠폰 없이 크레딧.
   * P-008 R3 (2026-11-25): 쿠폰으로 보내는 그리기는 ticketOnly — 쿠폰 칸이 없으면 서버가 빼지 않고 409 → 그 칸에 "1회 사용"을 붙여
   * 사장님이 다시 누를 때만 쓴다 (예전엔 표시 없이 150 이 빠졌다). pay = 사장님이 "1회 사용"을 보고 누른 것
   */
  /** revise = 그 칸의 지금 그림을 고쳐 그린다 (글 고치기, P-018 C13). 새 시안 · 다른 시안 · 시안 재생성는 새로 그린다 */
  /** prefer = "다른 시안" 그리기가 고른 시안의 배경·색을 따름 (P-024 2장) */
  async function draw(
    i: number,
    look: CustomerLook,
    first = false,
    useTicket = true,
    pay = false,
    revise?: {
      texts: string[];
      next?: string[];
      instruction?: string;
      swaps?: { old: string; now: string }[];
      photo?: string;
    },
    prefer?: { designId: string; slot: number; aspects: ("bg" | "color")[] },
  ) {
    // 칸 상태만 바꾸고 합친 칸 표시는 그대로 둔다
    const put = (next: Omit<Slot, "merged">) =>
      setSlots((s) =>
        s.map((x, j) => (j === i ? { ...next, ...(x.merged ? { merged: x.merged } : {}) } : x)),
      );
    // 고쳐 그리기 전 그림 (저장된 것만 — 되돌리기용)
    const was = slotsRef.current[i];
    const old =
      revise &&
      designId.current &&
      was?.status === "done" &&
      was.image?.startsWith(`/api/designs/${designId.current}/asset/`)
        ? { image: was.image, drawn: drawnTexts.current[i] ?? null }
        : null;
    if (!first) put({ look, status: "loading" });
    try {
      const { draft, once } = text.current;
      const variant = i + 4 * (tries.current[i] ?? 0);
      tries.current[i] = (tries.current[i] ?? 0) + 1;
      // 합친 칸의 글 밑그림은 글자 쪽 시안(B)의 배치·색으로 (그 시안의 글자 짜임을 따르게)
      const merging = slotsRef.current[i]?.merged;
      const { sketch, body: core } = await fullRenderBody(
        {
          ...job,
          logos: logosRef.current,
          wish: wish.current.text || undefined,
          photoScene: job.photoScene && !wish.current.restage,
        },
        {
          slot: merging && !revise ? merging.text : i,
          look,
          aspect: job.aspect,
          draft,
          once,
          variant,
          sketch: drafts.current[i],
        },
      );
      drafts.current[i] = sketch;
      const ticketOnly = useTicket && !pay && !unlimited;
      // 고쳐 그리기는 내 디자인에 저장된 그 칸 그림을 서버가 읽는다 (그림은 보내지 않음)
      // 그린 글을 모르는 예전 디자인이면 밑그림 글로 (서버 revise.texts 는 한 줄 이상)
      const before = revise
        ? revise.texts.length
          ? revise.texts
          : Array.isArray(core.texts)
            ? (core.texts as string[])
            : []
        : [];
      const rev =
        revise && designId.current && before.length
          ? {
              revise: {
                designId: designId.current,
                slot: i,
                texts: before.slice(0, 18),
                aspect: job.aspect,
                ...(revise.instruction ? { instruction: revise.instruction.slice(0, 200) } : {}),
                ...(revise.photo ? { photo: revise.photo } : {}),
              },
            }
          : {};
      // 글을 바꿨으면 가격 · 정가 · 가게 이름 칸도 바꾼 글로 (글자 검사가 예전 값을 찾지 않게 — 예전 수정 화면 replaceTexts · swapField 와 같은 규칙)
      const swaps = revise?.swaps ?? [];
      const sw = (v: unknown) => (typeof v === "string" && swaps.length ? swapField(v, swaps) : v);
      // 글자 고치기 (2026-12-02): 새 글 = 사장님이 고친 줄 (밑그림 글 대신), 한 번만 나올 줄도 그 안에서만
      const nextCore = revise?.next?.length
        ? {
            ...core,
            price: sw(core.price),
            was: sw(core.was),
            shop: sw(core.shop),
            texts: revise.next.slice(0, 18),
            once: Array.isArray(core.once)
              ? (core.once as string[]).filter((t) => revise.next!.includes(t))
              : core.once,
          }
        : core;
      // 합친 칸은 그리기(처음 · 다시 만들기 · 떨어진 칸)마다 같은 두 칸을 서버가 읽어 다시 합친다 (글 고치기는 이 칸 그림을 고쳐 그림)
      const mergeBody =
        merging && !revise && designId.current
          ? { merge: { designId: designId.current, bgSlot: merging.bg, textSlot: merging.text } }
          : {};
      const body = JSON.stringify({
        ticket: useTicket ? (job.ticket ?? undefined) : undefined,
        ...(ticketOnly ? { ticketOnly: true } : {}),
        ...nextCore,
        ...rev,
        ...mergeBody,
        ...(prefer ? { prefer } : {}),
      });
      const send = () =>
        fetch("/api/auto/full", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
        });
      let res = await send();
      let data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        image?: string;
        tells?: unknown;
        message?: string;
        reasons?: string[];
        credits?: number | null;
        rendersLeft?: number | null;
      } | null;
      // 2026-11-19 실제 사이트: 동시에 보낸 4장 중 1장이 우리 앱에 닿기 전 앞단(App Hosting → Cloud Run)에서 401(HTML)로 막힘.
      // 앱이 처리하지 않은 요청이라(크레딧·쿠폰 안 씀) 한 번 더 보낸다. 앱이 보낸 401 은 JSON 이라 다시 보내지 않음.
      if (
        !data &&
        (res.status === 401 || res.status === 403 || res.status === 502 || res.status === 503)
      ) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await send();
        data = (await res.json().catch(() => null)) as typeof data;
      }
      if (live.current !== job.id) return;
      if (data && "credits" in data) onCredits?.(data.credits ?? null);
      if (typeof data?.rendersLeft === "number") setLeft(data.rendersLeft);
      // 쿠폰 칸이 없음 (ticketOnly → 409): 빼지 않았다. 이 칸은 "다시 만들기 · 1회 사용"으로
      if (res.status === 409 && ticketOnly) {
        setLeft(0);
        put({
          look,
          status: "error",
          message: "무료로 다시 만들 수 있는 횟수를 다 썼어요.",
          pay: true,
        });
        return;
      }
      if (!res.ok || !data?.ok || !data.image) {
        const reasons = Array.isArray(data?.reasons)
          ? data.reasons.filter((r): r is string => typeof r === "string").slice(0, 2)
          : undefined;
        put({
          look,
          status: "error",
          message: data?.message ?? "이 시안은 만들지 못했어요.",
          reasons,
        });
        return;
      }
      put({
        look,
        status: "done",
        image: data.image,
        ...(data.tells !== undefined ? { tells: tellsOf(data.tells) } : {}),
      });
      // 고친 그림이면 고치기 전 그림을 남기고, 새로 그린 그림이면 예전 되돌리기는 버린다
      if (!first) setPrev(i, old);
      while (drawnTexts.current.length <= i) drawnTexts.current.push(null);
      drawnTexts.current[i] = Array.isArray(nextCore.texts) ? (nextCore.texts as string[]) : null;
      if (!first && edits.current[i]) edits.current[i] = null;
      // 새 그림이면 예전 그림을 고친 모습은 버린다
      if (!first && editedRef.current[i]) setEdited(i, null);
      persist();
    } catch {
      if (live.current !== job.id) return;
      put({ look, status: "error", message: "연결이 끊겼습니다. 다시 시도해주세요" });
    }
  }

  // 새 작업마다 부르는 쪽이 key={job.id} 로 새로 만든다 → 처음 한 번 장수만큼 그린다
  const started = useRef(false);
  useEffect(() => {
    // 개발 모드에서 효과가 두 번 돌아도 한 번만 보낸다 (두 번 보내면 쿠폰을 두 번 씀)
    if (started.current) return;
    started.current = true;
    if (saved) return;
    live.current = job.id;
    job.looks.forEach((look, i) => i < firstCount && void draw(i, look, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만
  }, []);

  // "디자인 2개 더 받기": 남은 칸을 같은 쿠폰으로 (쿠폰 기한이 지났으면 칸마다 다시 받기 크레딧)
  const waiting = slots.filter((x) => x.status === "wait").length;
  const ticketLive = Boolean(job.ticket) && (job.ticketUntil ?? Infinity) > now;
  // 쿠폰 칸이 없다고 알고 있으면(기한 지남 · 남은 칸 0) 누르기 전에 "N회 사용"을 보이고, 누르면 그대로 쓴다 (P-008 R3)
  const noFree = !ticketLive || left === 0;
  function more(asked = "") {
    live.current = job.id;
    want(asked);
    const p = preferNow();
    const used = slotsRef.current.filter((x) => x.status !== "wait").map((x) => x.look);
    const fit = asked ? extraSetLooks(job, used, waiting, asked) : [];
    slotsRef.current.forEach(
      (x, i) =>
        x.status === "wait" &&
        void draw(i, fit.shift() ?? x.look, false, true, noFree, undefined, p),
    );
  }
  /** 무료 세트를 다 받은 뒤 유료 세트 (대표 2026-12-02 "유료 세트 추가도 만들어"): 안 쓴 디자인 2개를 새 칸으로 붙여 칸마다 1회 사용 */
  function moreSet(asked = "") {
    const n = slotsRef.current.length;
    if (n + SET_SIZE > MAX_SLOTS) return;
    const looks = extraSetLooks(
      job,
      slotsRef.current.map((x) => x.look),
      SET_SIZE,
      asked,
    );
    if (!looks.length) return;
    live.current = job.id;
    want(asked);
    const p = preferNow();
    setSlots((s) => [...s, ...looks.map((look): Slot => ({ look, status: "loading" }))]);
    setPicked(n);
    looks.forEach((look, k) => void draw(n + k, look, true, false, true, undefined, p));
  }
  const drawn = slots.filter((x) => x.status !== "wait");
  const allFailed = drawn.length > 0 && drawn.every((x) => x.status === "error");
  const busy = drawn.some((x) => x.status === "loading");
  // 2026-11-25 컨설팅: 완성된 시안이 한 장뿐이면 처음부터 골라진 상태로 (한 번 더 눌러야 다운로드가 나오던 것). 손님이 고른 게 아니라 퍼널 "고름"은 세지 않음
  const done = slots.flatMap((x, i) => (x.status === "done" ? [i] : []));
  // 2026-11-25 P-001 #19: 둘 다 완성돼도 처음 화면엔 다운로드가 없어 "골라서 다운로드"인 줄 몰랐다 → 다 그려지면 첫 완성 칸을 골라 둔다 (다른 칸을 누르면 바뀜)
  const picked = chosen ?? (!busy && done.length > 0 ? done[0] : null);
  // 시안 디자인 병합 (P-024): 고른 칸이 다시 그리는 중이거나 떨어지면 그 고르기는 저절로 빠진다
  const [mixRaw, setMix] = useState<MergePick>(NO_PICK);
  const mix = keepDone(mixRaw, (i) => slots[i]?.status === "done");
  const pair = mergePair(mix);
  const [mergeMsg, setMergeMsg] = useState<string | null>(null);
  // 칩은 쓸 곳이 있을 때만: 완성 시안이 둘 이상(합치기)이거나, 하나라도 있고 "다른 시안"이 남았을 때(따라 그리기)
  // 합치기 칩은 손님에게 숨김 (2026-12-07 대표 "이 문구로 칩도 뭔지 모르겠어" → 숨김 선택) — 관리자만, 코드는 남김
  const chipsOn = unlimited && (done.length >= 2 || (done.length >= 1 && waiting > 0));
  function choose(role: MergeRole, i: number) {
    setMergeMsg(null);
    setMix(toggleRole(mix, role, i));
  }
  /** 한쪽만 골랐으면 "다른 시안" 그리기가 그 배경·색을 따른다 ("문구 적용"만 고른 것은 합치기에만, 약속 2장) */
  function preferNow():
    { designId: string; slot: number; aspects: ("bg" | "color")[] } | undefined {
    const t = tasteOf(mix);
    return t?.keep === "bg" && designId.current && !trial
      ? { designId: designId.current, slot: t.slot, aspects: ["bg", "color"] }
      : undefined;
  }
  /** 두 칸을 서버가 저장된 그림에서 읽어 합친 한 장을 새 칸으로 (같은 디자인 기록 안). 비용 = 시안 재생성와 같은 1번 */
  async function mergeNow(p: { bg: number; text: number }) {
    setMergeMsg(null);
    if (slotsRef.current.length >= MAX_SLOTS) return setMergeMsg("시안이 가득 찼어요.");
    await queue.current;
    const id = designId.current;
    const stored = (k: number) =>
      Boolean(id && slotsRef.current[k]?.image?.startsWith(`/api/designs/${id}/asset/`));
    if (!stored(p.bg) || !stored(p.text))
      return setMergeMsg("시안을 저장하는 중이에요. 잠시 뒤 다시 눌러 주세요.");
    const i = slotsRef.current.length;
    const look = slotsRef.current[p.text].look;
    setSlots((s) => [...s, { look, status: "loading", merged: p }]);
    setMix(NO_PICK);
    setPicked(i);
    live.current = job.id;
    void draw(i, look, true, false);
  }
  // 0 시안 고르기(아직 손님이 고르지 않음) · 1 고치기(고름 · 글 고치기 열림) · 2 다운로드(한 번 받음)
  const stage: 0 | 1 | 2 = downloaded ? 2 : chosen !== null ? 1 : 0;
  function goStep(i: 0 | 1 | 2) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    [stageRef, actionsRef, downloadRef][i].current?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "center",
    });
  }
  // 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, P-003 7장 대안 A): 버튼에 "· N회 사용", 관리자는 붙이지 않음.
  // 무료 체험은 체험 한 건 뒤 남는 몫이 없어 누르기 전에 잠금 (P-003 5장 4)
  const trial = job.watermark && !unlimited;
  const tail = (what: string) => (unlimited ? "" : ` · ${what} 사용`);
  const failedPay = drawn.filter((x) => x.status === "error" && (x.pay || noFree)).length;
  function retryFailed() {
    live.current = job.id;
    slotsRef.current.forEach(
      (x, i) => x.status === "error" && void draw(i, x.look, false, true, Boolean(x.pay) || noFree),
    );
  }

  function pick(i: number) {
    setPicked(i);
    pingFunnel("pick");
  }
  /** 칸을 누르지 않고 크게 보이던 첫 완성 칸을 바로 받거나 고치면 그때 "고름"으로 센다 (팀장 P-013 ⑤: 가입→다운로드 퍼널의 "고름"이 비지 않게) */

  async function restoreFirst(i: number) {
    if (!designId.current) return;
    const res = await fetch(`/api/designs/${designId.current}/edited`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slot: i, clear: true }),
    }).catch(() => null);
    if (!res?.ok) return setEditMsg("되돌리지 못했어요. 다시 눌러 주세요.");
    setEdited(i, null);
  }

  /** 이전 그림으로 (0원): 지금 그림과 고치기 전 그림의 자리를 바꾼다 — 다시 누르면 고친 그림으로 */
  function restorePrev(i: number) {
    const p = prevs.current[i];
    const s = slotsRef.current[i];
    if (!p || !s || s.status !== "done" || !s.image) return;
    setPrev(i, { image: s.image, drawn: drawnTexts.current[i] ?? null });
    setDrawn(i, p.drawn);
    setSlots((all) => all.map((x, j) => (j === i ? { ...x, image: p.image } : x)));
    persist();
  }

  function countView(i: number) {
    if (countPickOnUse(chosen, slots[i]?.status)) pick(i);
  }

  /** 그 칸의 다른 크기 결과 받기 */
  async function downloadSize(i: number, aspect: string, url: string) {
    setDownloaded(true);
    countView(i);
    const name =
      `${job.shopName || "promo"}-${LOOK_INFO[slots[i].look].name}-${aspect.replace(":", "x")}${job.watermark ? "-preview" : ""}.jpg`.replace(
        /\s+/g,
        "-",
      );
    if ((await save([{ blob: await blobFrom(url), name }])) !== "cancel")
      setOffer(offerFor(i, offOffers));
  }

  async function download(i: number) {
    setDownloaded(true);
    const s = slots[i];
    if (!s?.image) return;
    // 무료 체험 그림은 서버가 이미 표시를 박았다 (화면에서 다시 얹지 않음). 고친 모습이 있으면 그것을
    const blob = await blobFrom(edited[i] ?? s.image);
    const name =
      `${job.shopName || "promo"}-${LOOK_INFO[s.look].name}${job.watermark ? "-preview" : ""}.jpg`.replace(
        /\s+/g,
        "-",
      );
    if ((await save([{ blob, name }])) === "cancel") return;
    rememberLook(i);
    setOffer(offerFor(i, offOffers));
  }

  /** 이 시안에 맞는 다음 제안 하나 (agent/nextOffer.ts) */
  const offerFor = (i: number, off: readonly ResultKind[]): ResultPlan | null =>
    nextOffer({
      sizeId: job.sizeId,
      aspect: job.aspect,
      sizes: sizeChoices()
        .map((x) => x.id)
        .filter((a) => !sizeView[i]?.[a]),
      canMore: waiting > 0 || (paidSet && !trial),
      off,
    });

  /**
   * 인쇄용 고화질 (2026-12-02 예전 수정 화면을 빼면서 손님이 받을 자리가 없어졌던 것): 지금 보이는 그림 한 장을 서버가 두 배로 키운다.
   * 같은 그림이면 서버가 저장한 것을 돌려줘 다시 빼지 않는다.
   */
  async function printHq(i: number) {
    const shown = editedRef.current[i] ?? slotsRef.current[i]?.image;
    if (!shown || working) return;
    setEditMsg(null);
    setWorking(PRINT_NAME);
    try {
      await queue.current;
      const id = designId.current;
      const of = editedRef.current[i] ?? slotsRef.current[i]?.image ?? shown;
      if (!id) return setEditMsg("시안을 저장하는 중이에요. 잠시 뒤 다시 눌러 주세요.");
      const res = await fetch(`/api/designs/${id}/upscale`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: await blobToDataUrl(await blobFrom(of)) }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        message?: string;
        credits?: number | null;
        hqFreeLeft?: number;
      } | null;
      if (data && "credits" in data) onCredits?.(data.credits ?? null);
      if (!res.ok || !data?.url) return setEditMsg(data?.message ?? "고화질로 만들지 못했어요.");
      if (typeof data.hqFreeLeft === "number") setHqFree(data.hqFreeLeft);
      const url = data.url;
      setHqFiles((v) => ({ ...v, [i]: { of, url } }));
      const off: ResultKind[] = [...offOffers, "print"];
      setOffOffers(off);
      if ((await savePrint(i, url)) !== "cancel") setOffer(offerFor(i, off));
    } catch {
      setEditMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setWorking(null);
    }
  }
  async function savePrint(i: number, url: string) {
    setDownloaded(true);
    return save([
      {
        blob: await blobFrom(url),
        name: `${job.shopName || "promo"}-${LOOK_INFO[slotsRef.current[i].look].name}-인쇄용.jpg`.replace(
          /\s+/g,
          "-",
        ),
      },
    ]);
  }

  /** 같은 디자인을 다시 그릴 수 있는 다른 크기 (웹배너 올릴 곳 크기면 없음 — 그 자리 크기로 늘린 그림이라) */
  const sizeChoices = (): { id: string; name: string }[] =>
    job.place
      ? []
      : Object.entries(SIZE_NAME)
          .filter(([a]) => a !== job.aspect)
          .map(([id, name]) => ({ id, name }));

  /** 그 시안의 글 줄 — 그린 글을 모르면(다시 연 예전 디자인) 주문 글로 (2026-12-07: 빈 줄이라 글자 크기 미리보기가 안 뜸) */
  const linesFor = (i: number): string[] => {
    const had = drawnTexts.current[i];
    if (had?.length) return had;
    const d = text.current.draft;
    return [
      d.label,
      d.shop,
      ...d.headline.split("\n"),
      ...d.points.split("\n"),
      d.price,
      d.was ?? "",
    ]
      .map((l) => (l ?? "").trim())
      .filter(Boolean);
  };
  /** 디테일 수정에 적은 말을 PROMO 에게 (그리지 않음 — 할 일을 카드로). PROMO 가 못 읽으면 예전처럼 사장님 말 = 모양 지시 */
  async function ask(i: number) {
    const said = talk.trim();
    const s = slotsRef.current[i];
    if (!said || asking || !s) return;
    setTalk("");
    const to = arrowIn(said);
    if (to && to !== "promo") {
      if (!((to === "blog" ? BLOG_OPEN : CARDS_OPEN) || unlimited))
        return setChat((v) => [...v, { slot: i, owner: said, reply: ARROW_SOON[to], plan: null }]);
      passOn(to, carryStory(to, said, (drawnTexts.current[i] ?? []).join(" · ")));
      return router.push(`/create/${to}`);
    }
    setAsking(true);
    const history = chat
      .flatMap((x): TalkLine[] => [
        ...(x.owner ? [{ who: "owner" as const, text: x.owner.slice(0, 400) }] : []),
        { who: "promo", text: x.reply },
      ])
      .slice(-TALK_KEEP);
    let plan: ResultPlan | null = null;
    let learned: TasteId[] = [];
    try {
      const res = await fetch("/api/auto/result-talk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: said.slice(0, 400),
          lines: linesFor(i).slice(0, 18),
          look: LOOK_INFO[s.look].name.slice(0, 30),
          aspect: job.aspect,
          sizes: sizeChoices(),
          talk: history,
          ...(designId.current ? { designId: designId.current, slot: i } : {}),
        }),
      });
      const j = res.ok
        ? ((await res.json()) as {
            result?: ResultPlan | null;
            taste?: ShopTaste;
            learned?: TasteId[];
          })
        : null;
      plan = j?.result ?? null;
      learned = j?.learned ?? [];
      if (j?.taste) onTaste?.(j.taste);
    } catch {
      plan = null;
    } finally {
      setAsking(false);
    }
    const p: ResultPlan = plan ?? {
      kind: "edit",
      reply: "",
      changes: [],
      add: [],
      instruction: said.slice(0, 200),
      size: "",
    };
    setChat((v) => [
      ...v,
      {
        slot: i,
        owner: said,
        reply: planReply(p, SIZE_NAME[p.size]),
        plan: actionable(p) ? p : null,
        learned,
      },
    ]);
  }
  /** 방금 기억한 취향을 그 자리에서 지움 */
  async function unlearn(id: TasteId) {
    const left = await forgetTaste(id);
    if (!left) return;
    onTaste?.(left);
    setChat((v) =>
      v.map((x) =>
        x.learned?.includes(id) ? { ...x, learned: x.learned.filter((y) => y !== id) } : x,
      ),
    );
  }
  /** 받은 시안의 디자인을 기억 (다음 홍보물의 첫 시안, 서버가 웹배너 짜임은 받지 않음) */
  function rememberLook(i: number) {
    const look = slotsRef.current[i]?.look;
    if (!look || !isTasteLook(look)) return;
    void fetch("/api/tastes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ look }),
    })
      .then(async (res) =>
        res.ok ? ((await res.json()) as { taste?: ShopTaste }).taste : undefined,
      )
      .then((t) => t && onTaste?.(t))
      .catch(() => null);
  }
  /** 카드의 버튼: 이미 있는 그리기를 그대로 부른다 (비용 · 차감은 같은 버튼과 같음) */
  function runPlan(e: ChatEntry, sized?: string) {
    const p =
      e.plan && sized
        ? { ...e.plan, instruction: `${e.plan.instruction} ${sized}`.trim().slice(0, 200) }
        : e.plan;
    const s = slotsRef.current[e.slot];
    if (!p || !s || s.status === "loading") return;
    setChat((v) => v.map((x) => (x === e ? { ...x, done: true } : x)));
    setPicked(e.slot);
    if (!talkHost) goStep(0);
    act(e.slot, p);
  }
  /** 말한 느낌에 맞는 디자인 (지금 디자인도 맞으면 그대로, 웹배너는 올릴 곳이 짜임을 정해 그대로) */
  function lookFor(now: CustomerLook, asked: string): CustomerLook {
    if (job.place) return now;
    const like = wishLooks(asked, job.industry, situationById(job.situation), job.sizeId).filter(
      (l) => l !== "minimal" || !job.photo,
    );
    return like.includes(now)
      ? now
      : (like.find((l) => !slotsRef.current.some((x) => x.look === l)) ?? now);
  }
  function act(i: number, p: ResultPlan) {
    const s = slotsRef.current[i];
    if (!s) return;
    countView(i);
    // 고친 그림이 나오면 PROMO 가 대화에서 다음 일을 하나 권한다 (대화에서 이미 권한 것은 다시 묻지 않음)
    const suggest = () => {
      if (slotsRef.current[i]?.status !== "done") return;
      setChat((v) => {
        const next = offerFor(i, [
          ...offOffers,
          ...v.flatMap((x) => (!x.owner && x.plan ? [x.plan.kind] : [])),
        ]);
        return next ? [...v, { slot: i, owner: "", reply: next.reply, plan: next }] : v;
      });
    };
    // 두 시안을 합친 칸은 처음부터 다시 그릴 수 없어 그 그림을 고친다
    if (p.kind === "edit" || (p.kind === "redo" && p.instruction && s.merged)) {
      const before = drawnTexts.current[i] ?? [];
      const next = p.changes.length || p.add.length ? nextLines(before, p) : before;
      const swaps = p.changes.filter((c) => c.to).map((c) => ({ old: c.from, now: c.to }));
      void draw(i, s.look, false, false, true, {
        texts: before,
        next: next.length ? next : undefined,
        instruction: p.instruction || undefined,
        swaps,
      }).then(suggest);
    } else if (p.kind === "redo") {
      want(p.instruction);
      void draw(
        i,
        p.instruction ? lookFor(s.look, p.instruction) : s.look,
        false,
        false,
        false,
      ).then(suggest);
    } else if (p.kind === "more") {
      if (waiting > 0) more(p.instruction);
      else moreSet(p.instruction);
    } else if (p.kind === "size") void resizeTo(i, p.size);
    else if (p.kind === "print") void printHq(i);
  }
  /**
   * 같은 디자인을 다른 크기로 (예전 수정 화면 "이 크기로 다시 그리기"와 같은 요청 — 서버가 인쇄용 등급만 받고, 원본 디자인의 "다른 크기"에 남김).
   * 그 시안의 지금 그림을 새 비율로 고쳐 그린다 (revise, 장면 · 글꼴이 바뀌지 않게)
   */
  async function resizeTo(i: number, aspect: string) {
    const s = slotsRef.current[i];
    if (!s || s.status !== "done" || working) return;
    setEditMsg(null);
    setWorking(SIZE_NAME[aspect] ?? aspect);
    try {
      await queue.current;
      const id = designId.current;
      if (!id || !slotsRef.current[i]?.image?.startsWith(`/api/designs/${id}/asset/`))
        return setEditMsg("시안을 저장하는 중이에요. 잠시 뒤 다시 눌러 주세요.");
      const { draft, once } = text.current;
      const { body: core } = await fullRenderBody(
        { ...job, logos: logosRef.current },
        { slot: i, look: s.look, aspect: aspect as DraftAspect, draft, once, variant: i },
      );
      const texts = drawnTexts.current[i]?.length
        ? (drawnTexts.current[i] as string[])
        : Array.isArray(core.texts)
          ? (core.texts as string[])
          : [];
      const res = await fetch("/api/auto/full", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...core,
          resize: true,
          ...(texts.length
            ? { revise: { designId: id, slot: i, texts: texts.slice(0, 18), aspect: job.aspect } }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        image?: string;
        message?: string;
        reasons?: string[];
        credits?: number | null;
      } | null;
      if (data && "credits" in data) onCredits?.(data.credits ?? null);
      if (!res.ok || !data?.ok || !data.image)
        return setEditMsg(
          [
            data?.message ?? "다시 그리지 못했어요.",
            ...(Array.isArray(data?.reasons) ? data.reasons.slice(0, 2) : []),
          ].join(" · "),
        );
      // 서버가 원본 디자인에 남긴 저장 주소로 다시 읽는다 (다음 저장이 그 칸을 지우지 않게). 못 읽으면 화면에만 방금 그림
      const d = await loadDesign(id).catch(() => null);
      const fresh = d ? fullJobFromDesign(d)?.job.sizes : undefined;
      if (fresh?.[i]?.[aspect]) {
        keepSizes(fresh.map((x) => x ?? null));
      } else {
        const image = data.image;
        setSizeView((v) => {
          const next = [...v];
          while (next.length <= i) next.push(null);
          next[i] = { ...(next[i] ?? {}), [aspect]: image };
          return next;
        });
      }
    } catch {
      setEditMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setWorking(null);
    }
  }

  // 보낸 말 · 답이 보이게 (그림이 끝난 뒤 PROMO 가 먼저 하는 말은 휴대폰에서 시안을 밀어내지 않게 그대로)
  const lastOwner = chat[chat.length - 1]?.owner;
  useEffect(() => {
    if (!asking && !(chat.length && (lastOwner || talkHost))) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    talkEnd.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }, [asking, chat.length, lastOwner, talkHost]);

  // 크게 보는 칸 = 고른 칸, 없으면 첫 완성 칸, 그것도 없으면 처음 그리는 칸 (P-013 ⑤ 결과 화면 6-3: 큰 그림이 먼저)
  const firstDrawn = slots.findIndex((x) => x.status !== "wait");
  const view = picked ?? done[0] ?? (firstDrawn >= 0 ? firstDrawn : null);
  const sel = view !== null ? slots[view] : null;
  const ready = Boolean(sel?.image && sel.status === "done");
  /** 고른 칸의 "다시 만들기" (예전 칸마다 아래 글자 버튼과 같은 동작·차감) */
  const redo =
    sel && view !== null && sel.status !== "loading" ? (
      trial && (sel.status !== "error" || sel.pay || noFree) ? (
        <span className="block text-sm text-muted">
          {sel.status === "error" ? "다시 만들기" : "시안 재생성"} · 유료 전용
        </span>
      ) : (
        <button
          type="button"
          onClick={() =>
            void draw(
              view,
              sel.look,
              false,
              sel.status === "error",
              sel.status === "error" && (Boolean(sel.pay) || noFree),
            )
          }
          className="press -ml-1 inline-flex min-h-11 items-center break-keep rounded-btn px-1 text-left text-sm font-semibold text-body hover:text-ink"
        >
          {/* 검사를 못 통과한 칸은 서버가 쿠폰을 돌려줘 무료, 다 그린 칸은 한 장 다시 그리기. 쿠폰 칸이 없으면 "1회 사용" (P-008 R3) */}
          {sel.status === "error"
            ? `다시 만들기${sel.pay || noFree ? tail("1회") : ""}`
            : `시안 재생성${tail("1회")}`}
        </button>
      )
    ) : null;
  // 남은 무료 시안(쿠폰)을 먼저 쓰고, 다 쓰면 "N회 사용" — 예전 "디자인 2개 더 받기"와 한 버튼 (대표 2026-12-02 "그렇게 합쳐", 세트 = 2개 묶음)
  const moreLabel = "다른 시안 세트 추가제작";
  // 웹배너 올릴 곳 크기로 늘린 그림은 그 비율 칸에 (16:9 칸이면 양옆이 잘림, P-028 C)
  const boxClass = placeBoxClass(job.place) ?? ASPECT_CLASS[job.aspect];
  const moreTail = noFree ? tail(`${waiting}회`) : "";
  // 무료 세트를 다 받았으면 같은 자리에 유료 세트 (칸이 가득 차면 숨김)
  const paidSet = waiting === 0 && slots.length + SET_SIZE <= MAX_SLOTS;
  const setTail = trial ? " · 유료 전용" : tail(`${SET_SIZE}회`);
  /** 디테일 수정 대화 카드의 버튼 말 = 같은 일을 하는 버튼과 같은 이름 · 비용 */
  const planName = (p: ResultPlan): string =>
    p.kind === "redo"
      ? "시안 재생성"
      : p.kind === "size"
        ? `${SIZE_NAME[p.size] ?? p.size} 크기로 다시 그리기`
        : p.kind === "print"
          ? `${PRINT_NAME} 다운로드`
          : p.kind === "more"
            ? moreLabel
            : "수정 반영하기";
  const planTail = (p: ResultPlan): string =>
    p.kind === "more"
      ? waiting > 0
        ? moreTail
        : setTail
      : p.kind === "print" && hqFree > 0
        ? unlimited
          ? ""
          : ` · 무료 ${hqFree}회 남음`
        : tail("1회");
  const planLabel = (p: ResultPlan): string => `${planName(p)}${planTail(p)}`;
  /** 누를 수 없는 까닭 (없으면 null) */
  const planLocked = (p: ResultPlan): string | null =>
    p.kind === "more" && waiting > 0
      ? null
      : trial
        ? `${planName(p)} · 유료 전용`
        : p.kind === "more" && !paidSet
          ? "시안이 가득 찼어요."
          : null;
  const hqFile =
    view !== null && hqFiles[view] && hqFiles[view].of === (edited[view] ?? slots[view]?.image)
      ? hqFiles[view].url
      : null;
  const offerOn = offer && !busy && !working ? offer : null;

  /** 디테일 수정 = PROMO 와 대화 (대화 에이전트 2단계): 말 → 답 + 할 일 카드 → 버튼(비용 표시)을 눌러야 그림. 만들기 대화에서 이어진다 */
  const thread = (chat.length > 0 || asking) && (
    <div className="space-y-4">
      {chat.length > 0 && (
        <ul className="space-y-4" aria-label="디테일 수정 대화">
          {chat.map((e, k) => (
            <li key={k} className="space-y-3">
              {e.owner && <OwnerLine text={e.owner} />}
              <p className="max-w-[90%] whitespace-pre-line break-keep text-base leading-relaxed text-ink">
                {e.reply}
              </p>
              {e.learned?.map((id) => (
                <p key={id} className="flex items-center gap-2 text-sm text-muted">
                  디자인 취향 저장 · {tasteLabel(id)}
                  <button
                    type="button"
                    onClick={() => void unlearn(id)}
                    aria-label={`${tasteLabel(id)} 지우기`}
                    className="press inline-flex h-11 items-center rounded-btn px-2 font-semibold text-body hover:bg-subtle hover:text-ink"
                  >
                    지우기
                  </button>
                </p>
              ))}
              {k === chat.length - 1 && e.plan && !e.done && (
                <PlanCard
                  plan={e.plan}
                  image={slots[e.slot]?.image ?? undefined}
                  label={planLabel(e.plan)}
                  locked={planLocked(e.plan)}
                  buy={trial}
                  disabled={busy || asking || working !== null}
                  onRun={(sized) => runPlan(e, sized)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {(asking || (busy && chat[chat.length - 1]?.done)) && (
        <p className="flex items-center gap-2 text-sm text-muted" role="status">
          <span
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-brand-500"
            aria-hidden
          />
          {asking ? "확인하고 있어요" : "수정하고 있어요"}
        </p>
      )}
      <div ref={talkEnd} aria-hidden />
    </div>
  );
  const composer = view !== null && (
    <div className="flex min-w-0 flex-1 items-end rounded-btn border border-line bg-white focus-within:border-ink">
      <textarea
        ref={talkRef}
        className="block max-h-32 min-h-[46px] min-w-0 flex-1 resize-none bg-transparent py-[11px] pl-3 text-base leading-normal text-ink outline-none [field-sizing:content] placeholder:text-faint"
        value={talk}
        maxLength={400}
        rows={1}
        onChange={(e) => setTalk(e.target.value)}
        onKeyDown={(e) => {
          // 한글 조합 중 Enter 는 글자 확정. PC 는 Enter = 보내기 (Shift+Enter 줄바꿈), 휴대폰은 Enter = 줄바꿈
          if (
            e.key !== "Enter" ||
            e.shiftKey ||
            e.nativeEvent.isComposing ||
            !window.matchMedia("(pointer: fine)").matches
          )
            return;
          e.preventDefault();
          void ask(view);
        }}
        placeholder="예) 배경을 밝게"
        aria-label="수정 요청"
        style={{ outline: "none" }}
      />
      <button
        type="button"
        onClick={() => void ask(view)}
        disabled={asking || !talk.trim()}
        aria-label="보내기"
        className="press mb-[5px] mr-[5px] inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white hover:bg-body disabled:cursor-not-allowed disabled:bg-line"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {talkHost &&
        (ready || chat.length > 0) &&
        createPortal(
          <>
            <div className="px-6 pb-6">
              {thread || (
                <p className="font-display text-xl font-bold leading-snug text-ink">
                  수정을 원하시는 부분이 있나요?
                </p>
              )}
            </div>
            <div className="sticky bottom-0 mt-auto flex border-t border-line-soft bg-white px-6 py-4">
              {composer}
            </div>
          </>,
          talkHost,
        )}
      <ResultSteps stage={stage} onGo={goStep} />
      {/* 결과물 무대 (DESIGN.md: subtle 위 종이 처리 · 기울이지 않음). 큰 그림 → 작은 시안 줄 */}
      <div ref={stageRef} className="scroll-mt-20 rounded-panel bg-subtle p-4 sm:p-6">
        {sel && (
          <div className="mx-auto max-w-[440px]">
            {ready && view !== null && !edited[view] && sel.image ? (
              // 시안을 누르면 고르는 카드 (2026-12-07 대표 B안): 글자 크기 · 글꼴 · 위치, 배경 색 · 사진
              <PosterTap
                key={`${view}:${sel.image}`}
                image={sel.image}
                alt={`${LOOK_INFO[sel.look].name} 디자인 크게 보기`}
                where={() => {
                  const id = designId.current;
                  return id &&
                    slotsRef.current[view]?.image?.startsWith(`/api/designs/${id}/asset/`)
                    ? { designId: id, slot: view }
                    : null;
                }}
                lines={() => linesFor(view)}
                label={`수정 반영하기${tail("1회")}`}
                locked={trial ? "수정 반영하기 · 유료 전용" : null}
                buy={trial}
                disabled={busy || working !== null}
                onOpen={() => countView(view)}
                onRun={(instruction, photo) => {
                  setFix(false);
                  void draw(view, sel.look, false, false, true, {
                    texts: drawnTexts.current[view] ?? [],
                    instruction,
                    ...(photo ? { photo } : {}),
                  });
                }}
              />
            ) : ready ? (
              // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 그림 (data URL), 고른 시안 크게
              <img
                src={(view !== null ? edited[view] : null) ?? sel.image ?? ""}
                alt={`${LOOK_INFO[sel.look].name} 디자인 크게 보기`}
                className="block w-full rounded-print bg-white shadow-object"
              />
            ) : sel.status === "loading" ? (
              <span
                className={`flex w-full ${boxClass} animate-pulse items-center justify-center rounded-print bg-white text-sm text-muted shadow-object`}
              >
                {sel.merged ? "PROMO가 두 시안 합치는 중…" : "PROMO가 제작 중…"}
              </span>
            ) : (
              <span
                className={`flex w-full ${boxClass} flex-col items-center justify-center gap-3 rounded-print bg-white px-6 text-center text-sm text-muted shadow-object`}
              >
                {sel.message}
                {sel.reasons?.length ? (
                  <span className="flex flex-col gap-1 text-sm font-semibold text-ink">
                    {sel.reasons.map((r) => (
                      <span key={r}>{r}</span>
                    ))}
                  </span>
                ) : null}
              </span>
            )}
          </div>
        )}
        {/* 작은 시안: 누르면 위 큰 그림이 바뀜 (고른 것 ink 2px). 세 번째 자리 = "다른 시안 세트 추가제작" */}
        <ul className="mx-auto mt-4 grid max-w-[440px] grid-cols-3 gap-3">
          {slots.map((s, i) =>
            s.status === "wait" ? null : (
              <li key={i} className="space-y-1.5">
                <button
                  type="button"
                  disabled={s.status === "loading"}
                  // 완성 칸을 고르면 퍼널 "고름", 떨어진 칸은 다시 만들기를 보려고 고르는 것이라 세지 않음
                  onClick={() => (s.status === "done" ? pick(i) : setPicked(i))}
                  aria-pressed={view === i}
                  aria-label={`${LOOK_INFO[s.look].name} 크게 보기`}
                  className={`relative block w-full overflow-hidden rounded-print bg-white transition-shadow duration-200 ${view === i ? "ring-2 ring-ink ring-offset-2 ring-offset-subtle" : "hover:ring-1 hover:ring-line"}`}
                >
                  {s.status === "done" && s.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 그림 (data URL)
                    <img
                      src={edited[i] ?? s.image}
                      alt=""
                      className={`block w-full ${boxClass} object-cover`}
                    />
                  ) : s.status === "loading" ? (
                    <span className={`block w-full ${boxClass} animate-pulse bg-line-soft`} />
                  ) : (
                    <span
                      className={`flex w-full ${boxClass} items-center justify-center bg-white text-lg font-bold text-danger`}
                      aria-hidden
                    >
                      !
                    </span>
                  )}
                </button>
                {/* 자동 검사 1단계: 관리자에게만 (서버가 관리자에게만 tells 를 줌) */}
                {s.status === "done" && s.tells && (
                  <p
                    className={`text-[11px] leading-snug ${flagged(s.tells) ? "font-semibold text-danger" : "text-muted"}`}
                  >
                    {s.tells.length
                      ? s.tells.map((t) => TELL_LABEL[t]).join(" · ")
                      : "걸린 신호 없음"}
                  </p>
                )}
                {/* 시안 디자인 병합 칩 (P-024): 배경 · 글자를 서로 다른 시안에서 하나씩. 배경은 사진 디자인 시안만 */}
                {chipsOn && s.status === "done" && (
                  <div className="flex flex-col gap-1.5">
                    {/* 배경을 못 쓰는 시안은 칩을 비워 둔다 (2026-12-07 대표 "배경은 사진만 · 문구 적용, 소비자 입장에서 뭘 말하는지 모르겠어") */}
                    {canBeBg(s.look) ? (
                      <MixChip
                        on={mix.bg === i}
                        onClick={() => choose("bg", i)}
                        label={`${LOOK_INFO[s.look].name} 시안의 배경으로 합치기`}
                      >
                        이 배경으로
                      </MixChip>
                    ) : (
                      <span className="block h-9" aria-hidden />
                    )}
                    <MixChip
                      on={mix.text === i}
                      onClick={() => choose("text", i)}
                      label={`${LOOK_INFO[s.look].name} 시안의 문구로 합치기`}
                    >
                      이 문구로
                    </MixChip>
                  </div>
                )}
              </li>
            ),
          )}
          {!allFailed && (waiting > 0 || paidSet) && !busy && (
            <li>
              <button
                type="button"
                onClick={() => (waiting > 0 ? more() : moreSet())}
                disabled={waiting === 0 && trial}
                aria-label={`${moreLabel}${mix.bg !== null && mix.text === null && !trial ? " · 고른 배경으로" : ""}${waiting > 0 ? moreTail : setTail}`}
                className={`press flex w-full ${boxClass} flex-col items-center justify-center gap-1 rounded-print border border-dashed border-line bg-white px-2 text-center ${waiting === 0 && trial ? "cursor-default opacity-60" : "hover:border-ink"}`}
              >
                <span className="text-2xl leading-none text-ink" aria-hidden>
                  +
                </span>
                <span className="break-keep text-sm font-semibold leading-snug text-ink">
                  {moreLabel}
                </span>
                {mix.bg !== null && mix.text === null && !trial && (
                  <span className="break-keep text-xs font-semibold leading-snug text-brand-700">
                    고른 배경으로
                  </span>
                )}
                {(waiting > 0 ? moreTail : setTail) && (
                  <span className="break-keep text-xs leading-snug text-muted">
                    {(waiting > 0 ? moreTail : setTail).replace(/^ · /, "")}
                  </span>
                )}
              </button>
            </li>
          )}
        </ul>
        {/* 서로 다른 두 시안에서 배경 · 글자를 하나씩 골랐으면 합치기 (주 버튼 — 그동안 아래 다운로드는 보조 모양) */}
        {pair && (
          <div className="mx-auto mt-4 max-w-[440px] space-y-2">
            {trial ? (
              <p className="text-center text-sm text-muted">시안 디자인 병합 · 유료 전용</p>
            ) : (
              <button
                type="button"
                onClick={() => void mergeNow(pair)}
                className="press inline-flex h-12 w-full items-center justify-center rounded-btn bg-brand-700 px-4 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900"
              >
                {`시안 디자인 병합${tail("1회")}`}
              </button>
            )}
          </div>
        )}
        {mergeMsg && (
          <p className="mx-auto mt-3 max-w-[440px] text-sm text-danger" role="alert">
            {mergeMsg}
          </p>
        )}
      </div>

      {/* 2026-11-25 닭볶음탕: 그린 칸이 모두 실패했으면 유료 "2개 더" 대신 떨어진 칸을 쿠폰으로 한 번에 다시 */}
      {allFailed &&
        (trial && failedPay > 0 ? (
          <p className="text-center text-sm text-muted">같은 내용으로 다시 만들기 · 유료 전용</p>
        ) : (
          <button
            type="button"
            onClick={retryFailed}
            className="press h-12 w-full rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800"
          >
            {`같은 내용으로 다시 만들기${failedPay ? tail(`${failedPay}회`) : ""}`}
          </button>
        ))}

      {/* 고른 시안: 이름 → 글 고치기 · 수정하기(보조) → 시안 재생성(글자 버튼). 다운로드는 아래 띠 하나. 이름은 디자인·UX팀 p016-structure.md 이름 표(W2·W4·W6)와 같게 */}
      {sel && !allFailed && (
        <section ref={actionsRef} className="space-y-3">
          {/* 디자인 기법 이름("얼굴 클로즈업")은 손님에게 뜻 없는 안쪽 말이라 보이지 않음 (2026-12-07 대표 "이건 뭐야") */}
          {/*
            수정 = 문구 수정 · 디테일 수정 둘만 (2026-12-02 대표, 이름은 대표 선택 — 예전 "글자 고치기 · 말로 고치기" "누끼 · 위치 옮기기 · 지우기 · 크기 변경 · 사진 추가 다 빼"):
            둘 다 그 시안을 고쳐 그린다(revise — 같은 사진 · 색 · 짜임, 글자 검사 다시) · 1회 사용
          */}
          {ready && view !== null && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  countView(view);
                  setFix((f) => !f);
                  setFixLines([...linesFor(view)]);
                }}
                aria-expanded={fix}
                disabled={busy || trial}
                className={`press inline-flex h-12 flex-1 items-center justify-center rounded-btn border px-4 text-base font-semibold sm:flex-none ${fix ? "border-ink bg-subtle text-ink" : "border-line bg-white text-ink hover:bg-subtle"} disabled:text-muted`}
              >
                {`문구 수정${trial ? " · 유료 전용" : ""}`}
              </button>
              <button
                type="button"
                onClick={() => {
                  countView(view);
                  setFix(false);
                  talkRef.current?.focus();
                }}
                className="press inline-flex h-12 flex-1 items-center justify-center rounded-btn border border-line bg-white px-4 text-base font-semibold text-ink hover:bg-subtle sm:flex-none"
              >
                디테일 수정
              </button>
            </div>
          )}
          {ready && view !== null && fix && (
            <div className="space-y-2 rounded-card border border-line bg-white p-4">
              {fixLines.map((t, k) => (
                <div key={k} className="flex gap-2">
                  <input
                    className="h-12 min-w-0 flex-1 rounded-btn border border-line px-3 text-base"
                    value={t}
                    maxLength={40}
                    onChange={(e) =>
                      setFixLines((xs) => xs.map((x, j) => (j === k ? e.target.value : x)))
                    }
                    aria-label={`문구 ${k + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => setFixLines((xs) => xs.filter((_, j) => j !== k))}
                    className="press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-btn text-ink hover:text-body"
                    aria-label="이 문구 빼기"
                  >
                    <CloseMark size={26} />
                  </button>
                </div>
              ))}
              {fixLines.length < 18 && (
                <button
                  type="button"
                  onClick={() => setFixLines((xs) => [...xs, ""])}
                  className="press inline-flex h-10 items-center rounded-btn px-2 text-sm font-semibold text-body hover:text-ink"
                >
                  + 문구 추가
                </button>
              )}
              <button
                type="button"
                disabled={busy || !fixLines.some((t) => t.trim())}
                onClick={() => {
                  const next = fixLines.map((t) => t.trim()).filter(Boolean);
                  const before = drawnTexts.current[view] ?? next;
                  // 줄 수가 같으면 같은 자리 줄끼리 짝지어 가격 · 가게 이름 칸도 바꾼다 (글자 검사가 예전 가격을 찾지 않게)
                  const swaps =
                    before.length === next.length
                      ? before.flatMap((b, k) => (b !== next[k] ? [{ old: b, now: next[k] }] : []))
                      : [];
                  setFix(false);
                  void draw(view, sel.look, false, false, true, { texts: before, next, swaps });
                }}
                className="press h-12 w-full rounded-btn bg-ink text-base font-semibold text-white disabled:bg-line"
              >
                {`수정 반영하기${tail("1회")}`}
              </button>
            </div>
          )}
          {!talkHost && thread}
          {working && <p className="text-sm text-muted">PROMO가 제작 중…</p>}
          {editMsg && (
            <p className="text-sm text-danger" role="alert">
              {editMsg}
            </p>
          )}
          {/* 다른 크기 결과 (수정 화면 "이 크기로 다시 그리기"로 받은 것 — 디자인 하나 안에 모음, 2026-11-28 팀장) */}
          {ready && view !== null && (hqFile || Object.keys(sizeView[view] ?? {}).length > 0) && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-ink">다른 크기</p>
              <ul className="divide-y divide-line-soft rounded-card border border-line bg-white">
                {hqFile && (
                  <li className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-sm text-ink">{PRINT_NAME}</span>
                    <button
                      type="button"
                      onClick={() => void savePrint(view, hqFile)}
                      className="press inline-flex h-10 items-center rounded-btn border border-line px-3 text-sm font-semibold text-ink hover:bg-subtle"
                    >
                      다운로드
                    </button>
                  </li>
                )}
                {Object.entries(sizeView[view] ?? {}).map(([aspect, url]) => (
                  <li key={aspect} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-sm text-ink">{SIZE_NAME[aspect] ?? aspect}</span>
                    <button
                      type="button"
                      onClick={() => void downloadSize(view, aspect, url)}
                      className="press inline-flex h-10 items-center rounded-btn border border-line px-3 text-sm font-semibold text-ink hover:bg-subtle"
                    >
                      다운로드
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* 고친 모습이면 처음 그림으로 되돌리기 (고친 사본은 남아 다시 수정하기로 이어 고칠 수 있음) */}
          {ready && view !== null && edited[view] && (
            <button
              type="button"
              onClick={() => void restoreFirst(view)}
              className="press -ml-1 inline-flex min-h-11 items-center rounded-btn px-1 text-left text-sm font-semibold text-body hover:text-ink"
            >
              처음 그림으로
            </button>
          )}
          {ready &&
            view !== null &&
            prevOn[view] &&
            slots[view]?.status === "done" &&
            !edited[view] && (
              <button
                type="button"
                onClick={() => restorePrev(view)}
                disabled={working !== null}
                className="press -ml-1 inline-flex min-h-11 items-center rounded-btn px-1 text-left text-sm font-semibold text-body hover:text-ink disabled:text-muted"
              >
                이전 그림으로
              </button>
            )}
          {redo}
        </section>
      )}

      {ready && job.industry === "clinic" && (
        <p className="text-sm text-muted">{MEDICAL_REVIEW_NOTE}</p>
      )}
      {/* 다운로드 = 주 버튼 하나. 휴대폰은 늘 화면 바닥 (만들기 1단계 띠와 같은 자리), 넓으면 이 자리 */}
      {ready && view !== null && (
        <div
          ref={downloadRef}
          className="fixed inset-x-0 bottom-[var(--tabbar,0px)] z-10 flex flex-wrap items-center gap-3 border-t border-line bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:static md:border-0 md:p-0"
        >
          {/* PROMO 가 먼저 권하는 것 하나 (받은 뒤에만). "아니요"면 그 자리에서 더 권하지 않음 */}
          {offerOn && (
            <OfferBar
              ask={offerOn.reply}
              label={planLabel(offerOn)}
              locked={planLocked(offerOn)}
              onRun={() => {
                setOffer(null);
                act(view, offerOn);
              }}
              onSkip={() => {
                setOffer(null);
                setOffOffers((v) => [...v, offerOn.kind]);
              }}
            />
          )}
          {retry}
          {!talkHost && composer}
          <button
            type="button"
            onClick={() => {
              countView(view);
              void download(view);
            }}
            className={`press inline-flex h-12 ${talkHost ? "flex-1 md:flex-none" : "shrink-0 self-end"} items-center justify-center rounded-btn px-6 text-base font-semibold ${pair && !trial ? "border border-line bg-white text-ink hover:bg-subtle" : "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900"}`}
          >
            다운로드
          </button>
        </div>
      )}
      {/* 휴대폰 바닥 띠가 제안만큼 높아진 자리 */}
      {ready && offerOn && <div className="h-28 md:hidden" aria-hidden />}
    </div>
  );
}

/** 다운로드 위 제안 하나: 묻는 말 · 버튼(비용 표시) · 아니요. 무료 체험이면 버튼 대신 요금제로 (주황은 다운로드라 검정) */
function OfferBar({
  ask,
  label,
  locked,
  onRun,
  onSkip,
}: {
  ask: string;
  label: string;
  locked: string | null;
  onRun: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="w-full space-y-1.5" role="status">
      <div className="flex items-center justify-between gap-3">
        <p className="break-keep text-base font-semibold text-ink">{ask}</p>
        <button
          type="button"
          onClick={onSkip}
          className="press -mr-2 inline-flex h-11 shrink-0 items-center rounded-btn px-2 text-sm font-semibold text-body hover:text-ink"
        >
          아니요
        </button>
      </div>
      {locked ? (
        <Link
          href="/pricing"
          className="press inline-flex h-12 w-full items-center justify-center break-keep rounded-btn border border-line bg-white px-4 text-center text-base font-semibold text-ink hover:bg-subtle"
        >
          {locked}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onRun}
          className="press inline-flex h-12 w-full items-center justify-center break-keep rounded-btn bg-ink px-4 text-center text-base font-semibold text-white"
        >
          {label}
        </button>
      )}
    </div>
  );
}

/** 디테일 수정 대화의 할 일 카드: 바꿀 줄 · 더할 줄 · 모양 지시를 보이고 버튼 하나 (주황은 다운로드라 검정) */
function PlanCard({
  plan,
  image,
  label,
  locked,
  buy,
  disabled,
  onRun,
}: {
  plan: ResultPlan;
  image?: string;
  label: string;
  locked: string | null;
  /** 잠긴 까닭이 무료 체험이면 요금제로 */ buy: boolean;
  disabled: boolean;
  onRun: (sized?: string) => void;
}) {
  const [px, setPx] = useState<number | null>(null);
  const [font, setFont] = useState<FontId | null>(null);
  const [nat, setNat] = useState<Nat | null>(null);
  const sizing = plan.target && image ? plan.target : null;
  const sized =
    sizing && nat && (px || font) ? tweakLine(sizing, nat, { px, font, at: null }) : undefined;
  const rows =
    plan.kind === "edit"
      ? [
          ...plan.changes.map((c) => (c.to ? `${c.from} → ${c.to}` : `${c.from} 빼기`)),
          ...plan.add.map((a) => `+ ${a}`),
          ...(plan.instruction ? [plan.instruction] : []),
        ]
      : plan.instruction
        ? [plan.instruction]
        : [];
  return (
    <div className="space-y-3 rounded-card border border-line bg-white p-3">
      {rows.length > 0 && (
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r} className="break-keep text-sm text-ink">
              {r}
            </li>
          ))}
        </ul>
      )}
      {sizing && image && (
        <SizePreview
          target={sizing}
          image={image}
          nat={nat}
          onNat={setNat}
          px={px}
          onPx={setPx}
          font={font}
          onFont={setFont}
        />
      )}
      {locked && buy ? (
        <Link
          href="/pricing"
          className="press inline-flex h-12 w-full items-center justify-center break-keep rounded-btn border border-line bg-white px-4 text-center text-base font-semibold text-ink hover:bg-subtle"
        >
          {locked}
        </Link>
      ) : locked ? (
        <p className="text-sm text-muted">{locked}</p>
      ) : (
        <button
          type="button"
          onClick={() => onRun(sized)}
          disabled={disabled || Boolean(sizing && !px && !font)}
          className="press h-12 w-full rounded-btn bg-ink text-base font-semibold text-white disabled:bg-line"
        >
          {label}
        </button>
      )}
    </div>
  );
}

/**
 * 글자 크기 미리보기 (2026-12-07 대표 "몇 폰트를 썼을 때 화면에 이 정도로 적용될 것이다를 미리보기로"): 지금 시안 위 원래 글자 자리를 덮고 고른 크기 · 글꼴로 다시 그려 보인다.
 * 그리는 코드는 posterTweak.ts (시안을 누르면 고르는 카드와 같이 씀), 비용 없음
 */
function SizePreview({
  target,
  image,
  nat,
  onNat,
  px,
  onPx,
  font,
  onFont,
}: {
  target: SizeTarget;
  image: string;
  nat: Nat | null;
  onNat: (n: Nat) => void;
  px: number | null;
  onPx: (n: number) => void;
  font: FontId | null;
  onFont: (f: FontId) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement | null>(null);
  const now = nat ? nowPx(target, nat) : 0;
  useEffect(() => {
    let off = false;
    if (img.current && canvas.current)
      void paintTweak(canvas.current, img.current, target, { px, font, at: null }, () => !off);
    return () => {
      off = true;
    };
  }, [target, px, font, nat]);
  return (
    <div className="space-y-2">
      <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-print">
        {/* eslint-disable-next-line @next/next/no-img-element -- 지금 시안 (저장된 그림 주소, 캔버스에 옮겨 그림) */}
        <img
          ref={img}
          src={image}
          alt=""
          className="hidden"
          crossOrigin="anonymous"
          onLoad={(e) =>
            onNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
          }
        />
        <canvas ref={canvas} className="block h-auto w-full" aria-label="글자 미리보기" />
      </div>
      {nat && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="글자 크기">
          {sizeSteps(now).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPx(n)}
              aria-pressed={px === n}
              className={`press h-9 rounded-full border px-3 text-sm font-semibold ${px === n ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body"}`}
            >
              {n}px
            </button>
          ))}
        </div>
      )}
      {nat && <p className="text-xs text-muted tabular-nums">지금 약 {now}px</p>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="글꼴">
        {FONT_IDS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => onFont(f)}
            aria-pressed={font === f}
            style={{ fontFamily: FONTS[f].css, fontWeight: FONTS[f].weight }}
            className={`press h-9 rounded-full border px-3 text-sm ${font === f ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body"}`}
          >
            {FONTS[f].name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 합치기 칩 (DESIGN.md 고르는 칩 = 알약, 고르면 brand-500 테두리 + brand-50 + ink 글자). 좁은 칸이라 높이 36 · 글 13 */
function MixChip({
  on,
  disabled = false,
  onClick,
  label,
  children,
}: {
  on: boolean;
  disabled?: boolean;
  onClick?: () => void;
  label: string;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={disabled ? undefined : on}
      aria-label={label}
      className={`press inline-flex h-9 w-full items-center justify-center gap-1 whitespace-nowrap rounded-full border px-1.5 text-[13px] font-semibold ${on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body hover:border-ink"} disabled:cursor-not-allowed disabled:border-line-soft disabled:font-normal disabled:text-muted disabled:hover:border-line-soft`}
    >
      {on && (
        <svg
          viewBox="0 0 16 16"
          className="h-3.5 w-3.5 shrink-0 text-brand-700"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="m3.5 8.5 3 3 6-7" />
        </svg>
      )}
      {children}
    </button>
  );
}

/** 내 디자인 목록용 작은 그림 (긴 변 360px JPEG) */
async function thumbOf(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const s = Math.min(1, 360 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}
