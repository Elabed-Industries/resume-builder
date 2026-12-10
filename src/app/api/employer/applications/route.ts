import { NextResponse } from "next/server";
import { getSessionEmail } from "@/lib/auth";
import { listSubmissions } from "@/lib/store";

export async function GET() {
  const email = await getSessionEmail();
  if (!email) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  const submissions = await listSubmissions(email);
  return NextResponse.json({ submissions });
}
