import { NextResponse } from "next/server";
import { put, list } from "@vercel/blob";

export const runtime = "nodejs";
const hasToken = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function GET() {
  if (!hasToken()) return NextResponse.json({ saved: false, count: null, reason: "Blob storage not configured" });
  try {
    const { blobs } = await list({ prefix: "ideal-person/results/" });
    return NextResponse.json({ saved: true, count: blobs.length });
  } catch {
    return NextResponse.json({ saved: false, count: null, reason: "Could not list results" }, { status: 502 });
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ saved: false, reason: "Invalid JSON" }, { status: 400 }); }
  const b = body as Record<string, unknown>;
  const subject = b.subject;
  const answers = b.answers;
  const summary = typeof b.summary === "string" ? b.summary.slice(0, 4000) : "";
  if (!["her", "him", "mystery"].includes(String(subject)) || !Array.isArray(answers) || answers.length === 0 || answers.length > 39) {
    return NextResponse.json({ saved: false, reason: "Invalid subject or answers" }, { status: 400 });
  }
  const clean = answers.map((a) => {
    const x = a as Record<string, unknown>;
    return {
      q: Number(x.q) || 0,
      section: String(x.section ?? "").slice(0, 120),
      question: String(x.question ?? "").slice(0, 300),
      answer: String(x.answer ?? "").slice(0, 2000),
    };
  }).filter((a) => a.q >= 1 && a.q <= 39 && a.answer.length > 0);
  if (clean.length === 0) return NextResponse.json({ saved: false, reason: "No valid answers" }, { status: 400 });
  if (!hasToken()) return NextResponse.json({ saved: false, reason: "Blob storage not configured" });
  const createdAt = new Date().toISOString();
  try {
    const blob = await put(
      `ideal-person/results/${createdAt.replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}.json`,
      JSON.stringify({ subject, answers: clean, summary, createdAt }),
      { access: "private", contentType: "application/json" },
    );
    return NextResponse.json({ saved: true, url: blob.url, createdAt });
  } catch (e) {
    console.error("blob save failed", e);
    return NextResponse.json({ saved: false, reason: "Save failed: " + (e instanceof Error ? e.message.slice(0, 200) : "unknown") }, { status: 502 });
  }
}
