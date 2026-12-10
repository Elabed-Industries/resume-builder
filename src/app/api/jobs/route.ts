import { NextResponse } from "next/server";
import { fetchAllJobs } from "@/lib/jobs";
import { sanitizeConnectors } from "@/lib/connectors";

async function run(q: string, connectors: unknown, companies: unknown) {
  const { jobs, errors } = await fetchAllJobs(
    q,
    sanitizeConnectors(connectors),
    companies
  );
  return NextResponse.json({ jobs, errors });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  return run(q, null, null);
}

export async function POST(request: Request) {
  let q = "";
  let connectors: unknown = null;
  let companies: unknown = null;
  try {
    const body = (await request.json()) as {
      q?: unknown;
      connectors?: unknown;
      companies?: unknown;
    };
    q = typeof body.q === "string" ? body.q.trim().slice(0, 100) : "";
    connectors = body.connectors;
    companies = body.companies;
  } catch {
    q = "";
  }
  return run(q, connectors, companies);
}
