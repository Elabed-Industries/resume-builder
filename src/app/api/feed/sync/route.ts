import { NextResponse } from "next/server";
import { sanitizeConnectors } from "@/lib/connectors";
import { syncAllSources } from "@/lib/feedSources";

export async function POST(request: Request) {
  let keys = {};
  try {
    const body = (await request.json()) as Record<string, unknown>;
    keys = sanitizeConnectors(body.connectors);
  } catch {
    keys = {};
  }
  const results = await syncAllSources(keys);
  return NextResponse.json({ results });
}
