import { NextResponse } from "next/server";
import type { SpaceError, SpaceResponse } from "@/lib/contracts";

export function spaceOk(body: SpaceResponse, init?: ResponseInit) {
  return NextResponse.json(body, init);
}

export function spaceError(error: SpaceError["error"], status: number) {
  return NextResponse.json({ error } satisfies SpaceError, { status });
}
