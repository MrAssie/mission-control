import { NextResponse } from "next/server";
import { GATEWAY_LOG_PATH } from "@/lib/constants";
import { tailFile } from "@/lib/fs-reader";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lines = parseInt(searchParams.get("lines") || "200", 10);

  try {
    const content = await tailFile(GATEWAY_LOG_PATH, Math.min(lines, 1000));
    return NextResponse.json({ lines: content.split("\n").filter(Boolean) });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to read gateway logs" },
      { status: 500 }
    );
  }
}
