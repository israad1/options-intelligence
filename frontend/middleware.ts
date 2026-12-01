import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Auth removed — app is publicly accessible
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [],
};
