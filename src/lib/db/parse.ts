import { z } from "zod";

/**
 * Firestore 에서 읽은 값을 zod 스키마로 검사한다.
 * 빠진 필드는 스키마의 기본값으로 채워진다 (예전 문서도 안전하게 읽힘).
 * 모양이 크게 틀리면 어느 문서인지 알려 주는 오류를 낸다.
 */
export function parseWith<S extends z.ZodType>(
  schema: S,
  value: unknown,
  where: string,
): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(`[db] ${where} 문서의 모양이 맞지 않아요.\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** 저장하기 전에 문서 경로에 들어가는 값(id 등)을 뺀다. */
export function omitKeys<T extends object, K extends keyof T>(
  obj: T,
  keys: readonly K[],
): Omit<T, K> {
  const copy = { ...obj };
  for (const key of keys) delete copy[key];
  return copy;
}

/**
 * 값이 undefined 인 키를 뺀다.
 * 수정할 값을 { ...지금, ...바꿀값 } 으로 합칠 때 undefined 가 기존 값을 지우지 않게 한다.
 */
export function withoutUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
