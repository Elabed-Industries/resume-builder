import { NextResponse } from "next/server";
import { canonicalUrl, type FeedItem, type FeedKind } from "@/lib/feed";
import {
  recordDeadlineChanges,
  snapshotSource,
  validateItem,
} from "@/lib/feedStore";

const KINDS: FeedKind[] = ["job", "internship", "scholarship", "grant"];
const EDUCATION = ["highschool", "bachelor", "master", "phd"];

function toStr(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const organization = toStr(body.organization, 200);
  const title = toStr(body.title, 300);
  const url = toStr(body.url, 600);
  const kindRaw = toStr(body.kind, 20);
  const kind = KINDS.includes(kindRaw as FeedKind)
    ? (kindRaw as FeedKind)
    : null;

  if (!organization || !title || !url || !kind) {
    return NextResponse.json(
      { error: "organization, title, url, and kind are required." },
      { status: 400 }
    );
  }
  try {
    canonicalUrl(url);
  } catch {
    return NextResponse.json({ error: "Invalid url." }, { status: 400 });
  }

  const item: FeedItem = {
    id: `publisher-${canonicalUrl(url)}`,
    kind,
    title,
    organization,
    url,
    canonical_url: canonicalUrl(url),
    location: toStr(body.location, 200) || undefined,
    deadline: toStr(body.deadline, 10) || undefined,
    min_years: Number.isFinite(Number(body.min_years))
      ? Math.max(0, Math.min(40, Number(body.min_years)))
      : undefined,
    min_education: EDUCATION.includes(toStr(body.min_education, 20))
      ? (toStr(body.min_education, 20) as FeedItem["min_education"])
      : undefined,
    nationalities: Array.isArray(body.nationalities)
      ? body.nationalities
          .filter((v): v is string => typeof v === "string")
          .slice(0, 50)
      : undefined,
    skills: Array.isArray(body.skills)
      ? body.skills
          .filter((v): v is string => typeof v === "string")
          .slice(0, 40)
          .map((s) => s.slice(0, 60))
      : undefined,
  };

  try {
    validateItem(item);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid item." },
      { status: 400 }
    );
  }

  const { count, deadlineChanges } = await snapshotSource(
    `Publisher · ${organization}`,
    [item]
  );
  const deadlineUpdates = await recordDeadlineChanges(deadlineChanges);
  return NextResponse.json({
    ok: true,
    source: `Publisher · ${organization}`,
    count,
    deadlineChanges,
    deadlineUpdates,
    url: item.canonical_url,
  });
}
