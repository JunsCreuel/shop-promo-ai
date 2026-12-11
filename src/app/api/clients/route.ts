import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_FIELDS, CLIENT_ID, CLIENT_MAX, cleanClient } from "@/lib/clients/clients";
import { addClient, deleteClient, updateClient } from "@/lib/clients/store";

/**
 * 관리 서비스 가게 — 관리자만.
 * POST { 칸 } = 새 가게 · PATCH { id, 칸 } = 고치기 · DELETE { id } = 지우기 (만든 홍보물은 남음)
 */
const fields = z.object(
  Object.fromEntries(
    CLIENT_FIELDS.map((k) => [
      k,
      z
        .string()
        .max(CLIENT_MAX[k] + 50)
        .default(""),
    ]),
  ) as Record<(typeof CLIENT_FIELDS)[number], z.ZodDefault<z.ZodString>>,
);
const id = z.string().regex(CLIENT_ID);

export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    const v = cleanClient(await readJson(request, fields));
    if (!v.name) throw new HttpError(400, "invalid_request", "가게 이름을 적어 주세요.");
    return NextResponse.json({ ok: true, id: await addClient(v) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireApiUser("manager");
    const body = await readJson(request, fields.extend({ id }));
    const v = cleanClient(body);
    if (!v.name) throw new HttpError(400, "invalid_request", "가게 이름을 적어 주세요.");
    if (!(await updateClient(body.id, v)))
      throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireApiUser("manager");
    const body = await readJson(request, z.object({ id }));
    await deleteClient(body.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
