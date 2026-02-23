import { NextResponse } from "next/server";
import { gatewayRPC } from "@/lib/gateway-rpc";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const result = await gatewayRPC("cron.trigger", { jobId });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gateway RPC failed";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
