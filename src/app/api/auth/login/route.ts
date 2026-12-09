import { NextResponse } from "next/server";
import {
  createSessionToken,
  sessionCookieOptions,
  SESSION_COOKIE,
  verifyPassword,
} from "@/lib/auth";
import { findEmployer } from "@/lib/store";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";

  const employer = await findEmployer(email);
  if (!employer || !verifyPassword(password, employer.passwordHash)) {
    return NextResponse.json(
      { error: "Wrong email or password." },
      { status: 401 }
    );
  }

  const res = NextResponse.json({
    email: employer.email,
    company: employer.company,
  });
  res.cookies.set(
    SESSION_COOKIE,
    createSessionToken(employer.email),
    sessionCookieOptions
  );
  return res;
}
