import { NextResponse } from "next/server";
import { getSessionEmail } from "@/lib/auth";
import { addPosting, findEmployer, listPostings } from "@/lib/store";

function unauthorized() {
  return NextResponse.json({ error: "Not logged in." }, { status: 401 });
}

export async function GET() {
  const email = await getSessionEmail();
  if (!email) return unauthorized();
  const postings = await listPostings();
  return NextResponse.json({
    postings: postings.filter((p) => p.employerEmail === email).reverse(),
  });
}

export async function POST(request: Request) {
  const email = await getSessionEmail();
  if (!email) return unauthorized();
  const employer = await findEmployer(email);
  if (!employer) return unauthorized();

  let body: {
    title?: string;
    description?: string;
    location?: string;
    kind?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const title = (body.title || "").trim();
  const description = (body.description || "").trim();
  const location = (body.location || "").trim();
  const kind: "job" | "internship" =
    body.kind === "internship" ? "internship" : "job";

  if (!title || !description) {
    return NextResponse.json(
      { error: "Title and description are required." },
      { status: 400 }
    );
  }

  const posting = {
    id: Math.random().toString(36).slice(2, 10),
    employerEmail: employer.email,
    company: employer.company,
    title,
    description,
    location,
    kind,
    createdAt: new Date().toISOString(),
  };
  await addPosting(posting);
  return NextResponse.json({ posting });
}
