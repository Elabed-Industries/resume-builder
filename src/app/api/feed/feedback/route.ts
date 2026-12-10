import { NextResponse } from "next/server";
import { canonicalUrl } from "@/lib/feed";
import { dismissOpportunity, setSaved } from "@/lib/feedStore";

export async function POST(request: Request) {
  let url = "";
  let action = "";
  let reason = "";
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (typeof body.url === "string") url = canonicalUrl(body.url.trim());
    if (typeof body.action === "string") action = body.action;
    if (typeof body.reason === "string") reason = body.reason;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!url) {
    return NextResponse.json({ error: "url is required." }, { status: 400 });
  }
  if (!["save", "unsave", "dismiss"].includes(action)) {
    return NextResponse.json(
      { error: "action must be save, unsave, or dismiss." },
      { status: 400 }
    );
  }
  if (action === "dismiss") {
    await dismissOpportunity(url, reason || "unspecified");
  } else {
    await setSaved(url, action === "save");
  }
  return NextResponse.json({ ok: true, url, action });
}
