import { NextResponse } from "next/server";
import { syncAllSources } from "@/lib/feedSources";


export async function POST() {
  const results = await syncAllSources();
  return NextResponse.json({ results });
}
