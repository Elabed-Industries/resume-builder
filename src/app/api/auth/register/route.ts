import { NextResponse } from "next/server";
import {
  createSessionToken,
  hashPassword,
  isValidEmail,
  sessionCookieOptions,
  SESSION_COOKIE,
} from "@/lib/auth";
import { createEmployer, findEmployer } from "@/lib/store";

export async function POST(request: Request) {
  let body: { email?: string; password?: string; company?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";
  const company = (body.company || "").trim();

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 }
    );
  }
  if (!company) {
    return NextResponse.json(
      { error: "Company name is required." },
      { status: 400 }
    );
  }
  if (await findEmployer(email)) {
    return NextResponse.json(
      { error: "An account with this email already exists. Log in instead." },
      { status: 409 }
    );
  }

  await createEmployer(email, hashPassword(password), company);

  const res = NextResponse.json({ email, company });
  res.cookies.set(SESSION_COOKIE, createSessionToken(email), sessionCookieOptions);
  return res;
}
