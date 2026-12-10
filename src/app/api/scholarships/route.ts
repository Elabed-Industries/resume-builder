import { NextResponse } from "next/server";
import { fetchAllScholarships } from "@/lib/scholarships";
import { sanitizeConnectors } from "@/lib/connectors";

async function run(q: string, connectors: unknown) {
  const { scholarships, errors } = await fetchAllScholarships(
    q,
    sanitizeConnectors(connectors)
  );
  return NextResponse.json({ scholarships, errors });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  return run(q, null);
}

export async function POST(request: Request) {
  let q = "";
  let connectors: unknown = null;
  try {
    const body = (await request.json()) as { q?: unknown; connectors?: unknown };
    q = typeof body.q === "string" ? body.q.trim().slice(0, 100) : "";
    connectors = body.connectors;
  } catch {
    q = "";
  }
  return run(q, connectors);
}
