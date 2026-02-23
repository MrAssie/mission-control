import { NextResponse } from "next/server";
import { isGatewayOnline, gatewayRPC } from "@/lib/gateway-rpc";
import { OPENCLAW_ROOT } from "@/lib/constants";
import { readJSON } from "@/lib/fs-reader";
import path from "path";

export async function GET() {
  try {
    const online = await isGatewayOnline();

    // Read config for port info
    const config = await readJSON<{ gateway: { port: number; mode: string } }>(
      path.join(OPENCLAW_ROOT, "openclaw.json")
    );

    const status = {
      online,
      port: config?.gateway?.port || 18789,
      mode: config?.gateway?.mode || "unknown",
    };

    if (online) {
      try {
        const info = await gatewayRPC("status", undefined, 3000);
        return NextResponse.json({ ...status, ...((info as object) || {}) });
      } catch {
        return NextResponse.json(status);
      }
    }

    return NextResponse.json(status);
  } catch (error) {
    return NextResponse.json({ online: false, error: "Failed to check gateway" });
  }
}
