"use client";

import { useState } from "react";
import { pingFunnel } from "@/components/funnel/ping";

/**
 * 만든 그림 저장 (2026-10-25 사용자 결정: 앱 대신 웹 + 휴대폰 공유).
 * 휴대폰: 공유 창을 연다 → "이미지 저장"으로 사진첩에, 인스타·카톡으로 바로 보내기 (여러 장도 한 번에).
 * PC: 예전처럼 파일로 다운로드.
 * 그림을 만드는 데 시간이 걸려 브라우저가 "버튼을 누른 직후가 아니다"라며 공유 창을 막으면(retry),
 * 화면에 "사진 저장" 버튼을 한 번 더 보여 주고 그걸 누르면 바로 연다.
 */

export type SaveFile = { blob: Blob; name: string };
export type SaveResult = "shared" | "downloaded" | "cancel" | "retry";

function isPhone(): boolean {
  if (typeof window === "undefined") return false;
  return navigator.maxTouchPoints > 0 && window.matchMedia("(pointer: coarse)").matches;
}

function download(f: SaveFile) {
  const url = URL.createObjectURL(f.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function saveFiles(files: SaveFile[]): Promise<SaveResult> {
  if (!files.length) return "cancel";
  const r = await saveFilesNow(files);
  // 퍼널: 실제로 저장(공유 창으로 보냈거나 내려받음)했을 때만 (관리자 통계 "가입부터 다운로드까지")
  if (r === "shared" || r === "downloaded") pingFunnel("download");
  return r;
}

async function saveFilesNow(files: SaveFile[]): Promise<SaveResult> {
  const list = files.map((f) => new File([f.blob], f.name, { type: f.blob.type || "image/png" }));
  if (isPhone() && navigator.canShare?.({ files: list })) {
    try {
      await navigator.share({ files: list });
      return "shared";
    } catch (e) {
      const name = (e as DOMException)?.name;
      if (name === "AbortError") return "cancel";
      if (name === "NotAllowedError") return "retry";
      // 그 밖의 오류는 다운로드로
    }
  }
  for (const [i, f] of files.entries()) {
    if (i) await new Promise((ok) => setTimeout(ok, 400));
    download(f);
  }
  return "downloaded";
}

/** 저장 함수 + 공유 창이 막혔을 때 보여 줄 "사진 저장" 버튼 */
export function useSaveFiles() {
  const [pending, setPending] = useState<SaveFile[] | null>(null);
  async function save(files: SaveFile[]): Promise<SaveResult> {
    const r = await saveFiles(files);
    setPending(r === "retry" ? files : null);
    return r;
  }
  const retry = pending ? (
    <button
      type="button"
      onClick={() => void save(pending)}
      className="press inline-flex h-9 items-center rounded-btn bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
    >
      사진 저장{pending.length > 1 ? ` (${pending.length}장)` : ""}
    </button>
  ) : null;
  return { save, retry };
}
