import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { HttpError, type ApiErrorBody } from "@/lib/http";
import { fieldErrorsOf } from "./schemas";

/**
 * /api/shop/* 에서 쓰는 응답 도우미 (서버 전용).
 * 오류 모양은 공용 { ok: false, code, message } 에 칸별 오류(fieldErrors)만 더한다.
 */

export interface ShopApiErrorBody extends ApiErrorBody {
  /** 칸별 오류. 예: { "menus.0.name": "메뉴 이름을 적어 주세요." } */
  fieldErrors?: Record<string, string>;
}

/** zod 검사 실패 → 400 + 칸별 오류 */
export function validationErrorResponse(error: z.ZodError) {
  const fieldErrors = fieldErrorsOf(error);
  const body: ShopApiErrorBody = {
    ok: false,
    code: "invalid_request",
    message: Object.values(fieldErrors)[0] ?? "입력값을 다시 확인해 주세요.",
    fieldErrors,
  };
  return NextResponse.json(body, { status: 400 });
}

/** 칸 하나에 대한 오류 (예: 이미 쓰는 가게 주소) */
export function fieldErrorResponse(status: number, code: ApiErrorBody["code"], field: string, message: string) {
  const body: ShopApiErrorBody = { ok: false, code, message, fieldErrors: { [field]: message } };
  return NextResponse.json(body, { status });
}

/**
 * 요청 본문을 정해진 크기까지만 읽는다 (사진 올리기). 넘으면 413.
 * request.formData() 는 크기 제한 없이 전부 메모리에 올리므로, 먼저 이 함수로 잘라 읽는다.
 */
export async function readLimitedFormData(request: Request, maxBytes: number): Promise<FormData> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    throw new HttpError(415, "invalid_request", "요청 형식이 올바르지 않아요.");
  }
  const tooLarge = () => new HttpError(413, "invalid_request", "사진 파일이 너무 커요. 10MB 이하로 올려 주세요.");
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw tooLarge();
  if (!request.body) throw new HttpError(400, "invalid_request", "사진 파일을 골라 주세요.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    chunks.push(value);
  }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { "content-type": contentType } }).formData();
  } catch {
    throw new HttpError(400, "invalid_request", "요청 형식이 올바르지 않아요.");
  }
}
