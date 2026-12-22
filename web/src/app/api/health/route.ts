import { NextResponse } from "next/server";
import type { HealthPayload } from "@/shared/types";

export const dynamic = "force-dynamic";

export function GET() {
  const payload: HealthPayload = {
    status: "ok",
    service: "git-tutor-os-web",
    mode: "foundation",
  };

  return NextResponse.json(payload, { status: 200 });
}
