import { NextResponse } from "next/server";
import { isGatewayOnline } from "@/lib/gateway-rpc";

export async function GET() {
  const online = await isGatewayOnline();
  return NextResponse.json({ healthy: online });
}
