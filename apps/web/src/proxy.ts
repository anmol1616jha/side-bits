import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PRIVATE_ACCESS_COOKIE, isValidAccessToken } from "@/lib/private-access";

/**
 * Sends locked visitors from /private/* to the unlock page with a real 307,
 * before anything renders. Without this, the root loading boundary starts
 * streaming first and the page can only redirect with a meta refresh.
 * The page checks access again itself; this is the first of two locks.
 */
export function proxy(request: NextRequest) {
  if (isValidAccessToken(request.cookies.get(PRIVATE_ACCESS_COOKIE)?.value)) {
    return NextResponse.next();
  }
  const unlockUrl = new URL("/unlock", request.url);
  unlockUrl.searchParams.set("next", request.nextUrl.pathname);
  const response = NextResponse.redirect(unlockUrl);
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: "/private/:path*",
};
