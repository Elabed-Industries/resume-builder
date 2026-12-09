import { NextResponse } from "next/server";
import { getSessionEmail } from "@/lib/auth";
import { findEmployer } from "@/lib/store";

export async function GET() {
  const email = await getSessionEmail();
  if (!email) return NextResponse.json({ employer: null });
  const employer = await findEmployer(email);
  if (!employer) return NextResponse.json({ employer: null });
  return NextResponse.json({
    employer: { email: employer.email, company: employer.company },
  });
}
