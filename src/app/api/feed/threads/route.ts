import { NextResponse } from "next/server";
import {
  addNote,
  listEvents,
  listThreads,
  markSeen,
  setStage,
} from "@/lib/feedStore";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id") || 0);
  if (id > 0) {
    try {
      return NextResponse.json({ events: await listEvents(id) });
    } catch {
      return NextResponse.json(
        { error: "Thread not found." },
        { status: 404 }
      );
    }
  }
  return NextResponse.json({ threads: await listThreads() });
}

export async function POST(request: Request) {
  let body: {
    id?: unknown;
    action?: unknown;
    value?: unknown;
    through?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid thread id." }, { status: 400 });
  }
  try {
    if (body.action === "seen") {
      await markSeen(id, Number(body.through) || 0);
    } else if (body.action === "stage") {
      if (typeof body.value !== "string") {
        return NextResponse.json({ error: "Invalid stage." }, { status: 400 });
      }
      await setStage(id, body.value);
    } else if (body.action === "note") {
      if (typeof body.value !== "string") {
        return NextResponse.json({ error: "Invalid note." }, { status: 400 });
      }
      await addNote(id, body.value);
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed." },
      { status: 400 }
    );
  }
  return NextResponse.json({});
}
