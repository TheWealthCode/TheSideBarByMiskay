import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { ApiError } from "./errors";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function clientIp(req: Request): string {
  const xf = req.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** CSRF defence for cookie-authenticated writes: the Origin header must match this site. (Cookies are also SameSite.) */
function checkOrigin(req: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) throw new ApiError(403, "Blocked: missing origin.");
  let oh = "";
  try {
    oh = new URL(origin).host;
  } catch {
    throw new ApiError(403, "Blocked: bad origin.");
  }
  if (oh !== host) throw new ApiError(403, "Blocked: cross-site request.");
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, "Invalid request body.");
  }
  return schema.parse(raw);
}

type Ctx = { params: Record<string, string> };

/** Wraps a route handler: CSRF check, error → JSON mapping. */
export function route(handler: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      checkOrigin(req);
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message, ...(e.extra ?? {}) }, e.status);
      if (e instanceof ZodError) {
        const first = e.issues[0];
        const where = first?.path?.length ? `${first.path.join(".")}: ` : "";
        return json({ error: `${where}${first?.message ?? "Invalid input."}` }, 400);
      }
      console.error("API error", e);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}
