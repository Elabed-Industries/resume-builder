import { NextResponse } from "next/server";
import { fetchAllScholarships } from "@/lib/scholarships";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  const { scholarships, errors } = await fetchAllScholarships(q);
  return NextResponse.json({ scholarships, errors });
}
