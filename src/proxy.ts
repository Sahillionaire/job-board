import { NextResponse, type NextRequest } from "next/server";

// The board has no login because it only answers to this computer. Checking the host
// stops another website from reaching it by pointing its own name at 127.0.0.1.
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (host === "localhost" || host === "127.0.0.1") return NextResponse.next();
  return new NextResponse("This job board only opens on the computer it runs on.", { status: 403 });
}
