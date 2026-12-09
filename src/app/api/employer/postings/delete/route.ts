import { NextResponse } from "next/server";
import { getSessionEmail } from "@/lib/auth";
import { deletePosting } from "@/lib/store";

export async function POST(request: Request) {
  const email = await getSessionEmail();
  if (!email) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  let body: { id?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const ok = await deletePosting(body.id || "", email);
  return NextResponse.json({ ok });
}
