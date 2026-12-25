import { NextResponse } from "next/server";
import { parseTraits, type Answer } from "@/lib/sketch";
import type { Subject } from "@/lib/questions";

export const runtime = "nodejs";
export const maxDuration = 60;

function buildPrompt(subject: Subject, answers: Answer[], style: "pencil" | "photo"): string {
  const tr = parseTraits(subject, answers);
  const text = answers.map((a) => a.answer).join(" ").toLowerCase();
  const has = (...ws: string[]) => ws.some((w) => text.includes(w));

  const agePhrase = tr.age || "in their mid-twenties";
  const who =
    subject === "her"
      ? `a young South Indian woman, ${agePhrase}`
      : subject === "him"
        ? `a young South Indian man, ${agePhrase}`
        : `a young South Indian person, ${agePhrase}, androgynous gentle features`;

  const hair = tr.braid
    ? `long ${tr.hairColour} hair in a loose braid over one shoulder`
    : `${tr.hair} ${tr.wavy ? "wavy" : "straight"} ${tr.hairColour} hair`;
  const features = [
    tr.glasses ? "wearing round glasses" : "",
    tr.dimples ? "subtle dimples" : "",
    tr.bindi ? "a small bindi" : "",
    tr.beard ? "a neatly kept beard" : subject === "him" ? "clean-shaven" : "",
    tr.faceShape ? `a ${tr.faceShape} face` : tr.jawSharp ? "a sharp jawline" : "soft facial features",
    tr.skinTone ? `${tr.skinTone} skin tone` : "",
    tr.eyeColour
      ? `${tr.eyeColour} eyes${has("expressive eyes", "kind eyes") ? ", expressive and kind" : ", warm and kind"}`
      : has("expressive eyes", "kind eyes") ? "expressive kind eyes" : "warm kind eyes",
  ].filter(Boolean).join(", ");
  const smile =
    tr.smile === "grin"
      ? "a confident cheerful grin"
      : tr.smile === "gentle"
        ? "a gentle calm smile"
        : "a warm genuine soft smile";
  const outfit =
    tr.outfit === "saree"
      ? "wearing an elegant saree"
      : tr.outfit === "kurta"
        ? "wearing an embroidered kurta"
        : tr.outfit === "shirt"
          ? "wearing a smart casual shirt"
          : "wearing simple elegant casual clothes";
  const vibe = has("playful", "funny", "laugh")
    ? "playful joyful energy"
    : has("mysterious", "quiet")
      ? "quiet mysterious calm energy"
      : has("confident")
        ? "calm confident energy"
        : has("elegant")
          ? "elegant graceful energy"
          : "warm approachable energy";

  if (style === "photo") {
    return [
      `amateur smartphone snapshot, full body candid photo taken by a friend, ${who} standing outside a small tea shop in Chennai at night`,
      hair,
      features,
      smile,
      outfit,
      vibe,
      "arms crossed, looking away from camera, neon shop sign glow, parked scooter beside them, harsh phone flash mixed with shop light",
      "slight motion blur, imperfect framing, visible skin texture, no makeup, no filter, raw unedited phone photo, film grain, single person only, no text watermark",
    ].join(", ");
  }
  return [
    `Detailed hand-drawn graphite pencil portrait sketch on warm cream paper, vertical portrait orientation, three-quarter view bust portrait of ${who}`,
    hair,
    features,
    smile,
    outfit,
    vibe,
    "fine cross-hatching, visible pencil strokes, soft graphite shading, sketchbook page with faint border lines",
    "monochrome graphite only, no colour, no text, no watermark, realistic beautiful pencil art, high detail, single person only",
  ].join(", ");
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const b = body as Record<string, unknown>;
  const subject = b.subject as Subject;
  if (!["her", "him", "mystery"].includes(String(subject)) || !Array.isArray(b.answers)) {
    return NextResponse.json({ error: "Invalid subject or answers" }, { status: 400 });
  }
  const answers: Answer[] = (b.answers as unknown[])
    .slice(0, 44)
    .map((a) => {
      const x = a as Record<string, unknown>;
      return {
        q: Number(x.q) || 0,
        section: String(x.section ?? "").slice(0, 120),
        question: String(x.question ?? "").slice(0, 300),
        answer: String(x.answer ?? "").slice(0, 2000),
      };
    })
    .filter((a) => a.answer.trim().length > 0);

  const style = b.style === "photo" ? "photo" : "pencil";
  const prompt = buildPrompt(subject, answers, style);
  const seed = Number.isFinite(Number(b.seed)) && Number(b.seed) > 0
    ? Math.floor(Number(b.seed)) % 1_000_000_000
    : Math.floor(Math.random() * 1_000_000_000);
  const url =
    `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}` +
    `?model=${style === "photo" ? "z-image" : "flux"}&width=768&height=${style === "photo" ? 1024 : 960}&seed=${seed}`;

  const key = process.env.POLLINATIONS_API_KEY || process.env.POLLINATIONS_TOKEN;
  const headers: Record<string, string> = {};
  if (key) headers.Authorization = `Bearer ${key}`;

  try {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Image generation failed (${res.status})` },
        { status: 502 },
      );
    }
    const type = res.headers.get("content-type") || "";
    if (!type.startsWith("image/")) {
      return NextResponse.json({ error: "Image generation returned no image" }, { status: 502 });
    }
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength < 1024) {
      return NextResponse.json({ error: "Image generation returned an empty image" }, { status: 502 });
    }
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": type.includes("png") ? "image/png" : "image/jpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image generation unavailable" }, { status: 502 });
  }
}
