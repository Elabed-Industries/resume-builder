import { NextResponse } from "next/server";
import { fetchAllJobs } from "@/lib/jobs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  const { jobs, errors } = await fetchAllJobs(q);
  return NextResponse.json({ jobs, errors });
}
