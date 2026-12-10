import { NextResponse } from "next/server";
import { rankFeed, type FeedProfile } from "@/lib/feed";
import { listFeedItems, recordMatches } from "@/lib/feedStore";
import { ensureSeeded } from "@/lib/feedSources";

function profileFromParams(params: URLSearchParams): FeedProfile {
  return {
    skills: (params.get("skills") || "").slice(0, 400),
    location: (params.get("location") || "").slice(0, 400),
    years: (params.get("years") || "").slice(0, 10),
    nationality: (params.get("nationality") || "").slice(0, 10),
    kind: (params.get("kind") || "").slice(0, 20),
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  await ensureSeeded();
  const items = await listFeedItems();
  const rows = rankFeed(items, profileFromParams(searchParams));
  await recordMatches(rows);
  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  let profile: FeedProfile;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    profile = {
      skills: typeof body.skills === "string" ? body.skills.slice(0, 400) : "",
      location:
        typeof body.location === "string" ? body.location.slice(0, 400) : "",
      years: typeof body.years === "string" ? body.years.slice(0, 10) : "",
      nationality:
        typeof body.nationality === "string"
          ? body.nationality.slice(0, 10)
          : "",
      kind: typeof body.kind === "string" ? body.kind.slice(0, 20) : "",
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const items = await listFeedItems();
  const rows = rankFeed(items, profile);
  await recordMatches(rows);
  return NextResponse.json({ rows, profile });
}
