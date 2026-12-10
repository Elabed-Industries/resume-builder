import { NextResponse } from "next/server";
import { rankFeed, type FeedProfile } from "@/lib/feed";
import {
  getProfileState,
  listFeedItems,
  recordMatches,
  saveProfile,
} from "@/lib/feedStore";
import { ensureSeeded } from "@/lib/feedSources";

function profileFromBody(body: Record<string, unknown>): FeedProfile {
  const str = (key: string, max: number) =>
    typeof body[key] === "string" ? (body[key] as string).slice(0, max) : "";
  return {
    skills: str("skills", 400),
    location: str("location", 400),
    years: str("years", 10),
    nationality: str("nationality", 10),
    kind: str("kind", 20),
    education: str("education", 20),
  };
}

function profileFromParams(params: URLSearchParams): FeedProfile {
  return {
    skills: (params.get("skills") || "").slice(0, 400),
    location: (params.get("location") || "").slice(0, 400),
    years: (params.get("years") || "").slice(0, 10),
    nationality: (params.get("nationality") || "").slice(0, 10),
    kind: (params.get("kind") || "").slice(0, 20),
    education: (params.get("education") || "").slice(0, 20),
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  await ensureSeeded();
  const items = await listFeedItems();
  const persisted = await getProfileState();
  const hasParams = [
    "skills",
    "location",
    "years",
    "nationality",
    "kind",
    "education",
  ].some((key) => Boolean(searchParams.get(key)));
  const profile = hasParams ? profileFromParams(searchParams) : persisted.profile;
  const rows = rankFeed(items, profile, persisted);
  await recordMatches(rows, persisted.dismissed);
  const saved = rows.filter((row) => row.saved);
  return NextResponse.json({ rows, saved, profile, persisted: !hasParams });
}

export async function POST(request: Request) {
  let profile: FeedProfile;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    profile = profileFromBody(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  await saveProfile(profile);
  const items = await listFeedItems();
  const persisted = await getProfileState();
  const rows = rankFeed(items, profile, persisted);
  await recordMatches(rows, persisted.dismissed);
  const saved = rows.filter((row) => row.saved);
  return NextResponse.json({ rows, saved, profile, persisted: true });
}
