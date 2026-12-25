import { NextResponse } from "next/server";
import sharp from "sharp";
import { parseTraits, type Answer } from "@/lib/sketch";
import type { Subject } from "@/lib/questions";

export const runtime = "nodejs";
export const maxDuration = 60;


type Scene = {
  id: string;
  setting: string;
  background: string;
  light: string;
  poses: [string, string];
};

// Everyday Chennai / South India places a friend might actually snap a candid
// phone photo. Each scene carries its own background clutter, matching light
// and poses, so the photo feels found rather than staged.
const SCENES: Scene[] = [
  {
    id: "tea-shop-night",
    setting: "standing outside a small tea shop in Chennai at night",
    background: "glowing neon shop sign, parked scooter beside them, steel tea counter and plastic stools behind",
    light: "harsh phone flash mixed with warm shop light, deep shadows",
    poses: ["holding a small glass of tea, looking away from camera", "arms crossed, leaning against the parked scooter"],
  },
  {
    id: "beach-promenade-sunset",
    setting: "walking along the Marina beach promenade in Chennai at sunset",
    background: "sea and wet sand to one side, distant people and food carts softly blurred, wind lifting their hair",
    light: "warm golden sunset side light, phone camera slightly overexposing the sky",
    poses: ["caught mid-step walking, looking towards the sea", "standing by the promenade railing, hands resting on it"],
  },
  {
    id: "college-campus-corridor",
    setting: "in a college campus corridor in Chennai during the daytime",
    background: "painted pillars, notice boards and classroom doors, a few students blurred far behind",
    light: "bright daylight spilling in from the corridor side, half in shade",
    poses: ["walking candidly holding a notebook and phone", "leaning against a corridor pillar, bag on one shoulder"],
  },
  {
    id: "metro-platform",
    setting: "waiting on a Chennai metro station platform",
    background: "a metro train blurred as it arrives behind them, platform signs and tiled floor reflections",
    light: "cool fluorescent station light with a slight green tint",
    poses: ["standing near a pillar, looking down the platform", "arms crossed, earphones in, glancing at the arriving train"],
  },
  {
    id: "bookshop-cafe",
    setting: "inside a small bookshop cafe in Chennai",
    background: "tall bookshelves and a window seat behind them, other tables softly out of focus",
    light: "soft window daylight from one side, warm interior lamps",
    poses: ["standing by the window holding a book", "sitting at a small cafe table with a cup, looking up mid-conversation"],
  },
  {
    id: "temple-street-evening",
    setting: "on a temple street in Chennai in the evening during festival time",
    background: "strings of festival lights overhead, flower and prasadam stalls blurred behind, temple tower in the distance",
    light: "warm festival lights mixed with phone flash, glowing bokeh in the background",
    poses: ["standing among the stalls, looking towards the temple tower", "arms crossed, smiling at someone off camera"],
  },
  {
    id: "bus-stop-morning",
    setting: "waiting at a bus stop in Chennai in the early morning",
    background: "road with a blurred auto rickshaw passing, bus stop shelter and faded route board behind",
    light: "soft overcast morning light, slightly sleepy flat colours",
    poses: ["standing with a bag on one shoulder, watching for the bus", "leaning against the bus stop pole, phone in hand"],
  },
  {
    id: "rooftop-golden-hour",
    setting: "on an apartment rooftop in Chennai at golden hour",
    background: "city rooftops, water tanks and TV antennas behind, hazy skyline in the distance",
    light: "warm golden hour backlight with a slight lens flare",
    poses: ["leaning on the rooftop parapet, looking over the city", "sitting on the parapet edge, legs dangling, laughing at the camera"],
  },
  {
    id: "market-street",
    setting: "walking through a busy market street in Chennai",
    background: "vegetable and flower stalls with colourful piles, shoppers blurred in motion behind",
    light: "bright midday light broken by stall awning shade",
    poses: ["walking candidly carrying a small shopping bag", "stopped at a flower stall, turning back towards the camera"],
  },
  {
    id: "park-bench",
    setting: "sitting on a bench in a green park in Chennai",
    background: "big shade trees, fallen leaves on the path, a walking track softly blurred behind",
    light: "dappled sunlight through the tree canopy",
    poses: ["sitting relaxed on the bench, legs crossed, looking away", "sitting sideways on the bench, chin resting on one hand"],
  },
];

const VIBE_SCENES: Record<string, string[]> = {
  playful: ["market-street", "beach-promenade-sunset"],
  calm: ["park-bench", "bookshop-cafe"],
  elegant: ["bookshop-cafe", "rooftop-golden-hour"],
  mysterious: ["metro-platform", "temple-street-evening"],
  confident: ["college-campus-corridor", "rooftop-golden-hour"],
};

function pickScene(answers: Answer[], seed: number): { scene: Scene; pose: string } {
  // Vibe comes mainly from the first-impression / vibe / personality answers
  // (Q1-Q3, Q18), falling back to the full answer text.
  const vibeText = answers
    .filter((a) => [1, 2, 3, 18].includes(a.q))
    .map((a) => a.answer)
    .join(" ")
    .toLowerCase();
  const allText = answers.map((a) => a.answer).join(" ").toLowerCase();
  const t = vibeText || allText;
  const count = (...ws: string[]) => ws.filter((w) => t.includes(w)).length;
  const scores: Record<string, number> = {
    playful: count("playful", "funny", "laugh", "outgoing", "spontaneous", "adventurous", "expressive"),
    calm: count("calm", "soft", "gentle", "thoughtful", "quiet and home", "peaceful"),
    elegant: count("elegant", "graceful", "artistic"),
    mysterious: count("mysterious", "quiet and mysterious", "takes time to open up"),
    confident: count("confident", "confidence", "ambitious"),
  };
  // A favourite-moment answer (Q40) can nudge the setting too.
  const moment = answers.find((a) => a.q === 40)?.answer.toLowerCase() ?? "";
  const momentScene = moment.includes("sea")
    ? "beach-promenade-sunset"
    : moment.includes("tea")
      ? "tea-shop-night"
      : moment.includes("quiet morning")
        ? "park-bench"
        : moment.includes("stargazing")
          ? "rooftop-golden-hour"
          : "";

  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  const preferredIds = [
    ...(best && best[1] > 0 ? VIBE_SCENES[best[0]] : []),
    ...(momentScene ? [momentScene] : []),
  ];
  // Weighted pool: preferred scenes get extra entries, every scene stays
  // possible, and the seed decides — same seed, same scene, every time.
  const pool: Scene[] = [
    ...SCENES,
    ...preferredIds.flatMap((id) => {
      const scene = SCENES.find((sc) => sc.id === id);
      return scene ? [scene, scene, scene] : [];
    }),
  ];
  let h = (seed ^ (seed >>> 16)) >>> 0;
  h = Math.imul(h, 2654435761) >>> 0;
  const scene = pool[h % pool.length];
  const pose = scene.poses[(h >>> 8) % scene.poses.length];
  return { scene, pose };
}

function buildPrompt(subject: Subject, answers: Answer[], style: "pencil" | "photo", seed: number): string {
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
    const { scene, pose } = pickScene(answers, seed);
    // Editorial camera look from Aditya's reference photos: waist-up crop,
    // face large in frame, detailed hair strands, skin texture, catchlights,
    // creamy blurred background, rich colour, 85mm professional camera.
    // Written as natural sentences for z-image.
    return [
      `A waist-up editorial photograph of ${who} with ${hair}, ${features}, and ${smile}.`,
      `She or he is ${pose}, ${scene.setting}, ${outfit} with detailed fabric texture, embroidery and jewellery details visible, ${vibe}.`,
      `Every individual hair strand is detailed with natural flyaways catching the light. Real skin texture with visible pores and a soft natural sheen, naturally asymmetrical face, ordinary real person, sharp catchlights in the eyes.`,
      `The background is a creamy blurred backdrop of ${scene.background}, shallow depth of field, soft directional daylight, rich saturated colour.`,
      `Shot on a Canon EOS R5 with an 85mm f/1.8 lens, professional camera photograph, single person only, no text, no watermark.`,
    ].join(" ");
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
  const seed = Number.isFinite(Number(b.seed)) && Number(b.seed) > 0
    ? Math.floor(Number(b.seed)) % 1_000_000_000
    : Math.floor(Math.random() * 1_000_000_000);
  const prompt = buildPrompt(subject, answers, style, seed);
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
    // Camera-effect finish for the photo style: AI images are too smooth, so
    // add sharpening, richer colour, contrast and film grain, then re-encode
    // as a quality-78 JPEG like a real camera file. Any sharp failure falls
    // back to the original bytes.
    if (style === "photo") {
      try {
        const meta = await sharp(Buffer.from(bytes)).metadata();
        const w = meta.width ?? 768;
        const h = meta.height ?? 1024;
        const noise = Buffer.alloc(w * h * 4);
        for (let i = 0; i < w * h; i++) {
          const v = 128 + Math.round((Math.random() + Math.random() - 1) * 22);
          noise[i * 4] = v; noise[i * 4 + 1] = v; noise[i * 4 + 2] = v; noise[i * 4 + 3] = 18;
        }
        const finished = await sharp(Buffer.from(bytes))
          .modulate({ saturation: 1.05 })
          .linear(1.04, -5)
          .sharpen({ sigma: 1.1 })
          .composite([{ input: noise, raw: { width: w, height: h, channels: 4 }, blend: "overlay" }])
          .jpeg({ quality: 78 })
          .toBuffer();
        return new NextResponse(new Uint8Array(finished), {
          status: 200,
          headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
        });
      } catch {
        // fall through to original bytes
      }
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
