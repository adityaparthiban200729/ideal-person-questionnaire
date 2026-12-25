"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { QUESTIONS, SECTIONS, type Subject } from "@/lib/questions";
import { summary as makeSummary, highlights, type Answer } from "@/lib/sketch";

type Phase = "start" | "quiz" | "result";
const KEY = "ideal-person-v2";
interface Saved { subject: Subject; answers: Record<number, string>; step: number; }

export default function Home() {
  const [phase, setPhase] = useState<Phase>("start");
  const [subject, setSubject] = useState<Subject>("her");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [step, setStep] = useState(0);
  const [free, setFree] = useState("");
  const [resumable, setResumable] = useState<Saved | null>(null);
  const [saveState, setSaveState] = useState<string>("");
  const [uniqueSrc, setUniqueSrc] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [drawingPhoto, setDrawingPhoto] = useState(false);
  const uniqueUrlRef = useRef<string | null>(null);
  const photoUrlRef = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw) as Saved; if (Object.keys(s.answers).length) setResumable(s); } } catch {}
  }, []);
  useEffect(() => {
    if (phase === "quiz") { try { localStorage.setItem(KEY, JSON.stringify({ subject, answers, step })); } catch {} }
  }, [phase, subject, answers, step]);
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [step, phase]);

  const q = QUESTIONS[step];
  const hue = phase === "quiz" ? SECTIONS[q.sectionIndex].hue : 342;
  const answered = Object.values(answers).filter(a => a.trim()).length;
  const progress = Math.max(4, Math.round(((step + (answers[q?.q] ? 1 : 0)) / QUESTIONS.length) * 100));

  const finalAnswers: Answer[] = useMemo(() => QUESTIONS.filter(x => answers[x.q]?.trim()).map(x => ({ q: x.q, section: x.section, question: x.question, answer: answers[x.q].trim().split(" | ").join(", ") })), [answers]);
  const sketchSrc = useMemo(() => {
    const text = finalAnswers.map(a => a.answer.toLowerCase()).join(" ");
    if (subject === "him") {
      if (/curly/.test(text) && /glasses/.test(text)) return "/sketches/him-curly.jpg";
      if (/curly|dimples/.test(text)) return "/sketches/him-curly-dimples.jpg";
      if (/glasses/.test(text)) return "/sketches/him-glasses.jpg";
      if (/beard|jaw|wavy/.test(text)) return "/sketches/him-wavy-beard.jpg";
      if (/straight|shy|gentle|calm/.test(text)) return "/sketches/him-straight.jpg";
      const pool = ["/sketches/him-straight.jpg", "/sketches/him-glasses.jpg", "/sketches/him-wavy-beard.jpg", "/sketches/him-curly-dimples.jpg", "/sketches/him-curly.jpg", "/sketches/him-beard.jpg"];
      let h = 0; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      return pool[h % pool.length];
    }
    if (subject === "her") return /glasses|straight|saree/.test(text) ? "/sketches/her-glasses.jpg" : "/sketches/her-wavy.jpg";
    return /beard|jaw|shirt/.test(text) ? "/sketches/him-beard.jpg" : "/sketches/her-wavy.jpg";
  }, [subject, finalAnswers]);
  const sum = useMemo(() => makeSummary(subject, finalAnswers), [subject, finalAnswers]);
  const traits = useMemo(() => highlights(finalAnswers), [finalAnswers]);


  function chooseSubject(s: Subject) { setSubject(s); setAnswers({}); setStep(0); setFree(""); setUniqueSrc(null); setPhotoSrc(null); setPhase("quiz"); }
  function resume() { if (!resumable) return; setSubject(resumable.subject); setAnswers(resumable.answers); setStep(Math.min(resumable.step, 43)); setPhase("quiz"); }
  function toggleChip(chip: string) {
    setAnswers(prev => {
      const cur = prev[q.q] ? prev[q.q].split(" | ").filter(Boolean) : [];
      const next = cur.includes(chip) ? cur.filter(c => c !== chip) : [...cur, chip];
      return { ...prev, [q.q]: next.join(" | ") };
    });
  }
  function next() {
    const merged = [answers[q.q], free.trim()].filter(Boolean).join(". ");
    const all = { ...answers, [q.q]: merged };
    setAnswers(all); setFree("");
    if (step === QUESTIONS.length - 1) { finish(all); } else setStep(step + 1);
  }
  async function finish(all: Record<number, string>) {
    setPhase("result");
    try { localStorage.removeItem(KEY); } catch {}
    const fa = QUESTIONS.filter(x => all[x.q]?.trim()).map(x => ({ q: x.q, section: x.section, question: x.question, answer: all[x.q].trim().split(" | ").join(", ") }));
    // Unique portrait: generate from answers; gallery image stays as fallback.
    setUniqueSrc(null); setDrawing(true);
    setPhotoSrc(null); setDrawingPhoto(true);
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const gen = async (style: "pencil" | "photo") => {
      const res = await fetch("/api/sketch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, style, seed, answers: fa.map(a => ({ q: a.q, answer: a.answer })) }) });
      if (!res.ok) throw new Error("generation failed");
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) throw new Error("not an image");
      return URL.createObjectURL(blob);
    };
    (async () => {
      try {
        const url = await gen("pencil");
        if (uniqueUrlRef.current) URL.revokeObjectURL(uniqueUrlRef.current);
        uniqueUrlRef.current = url;
        setUniqueSrc(url);
      } catch { /* keep gallery portrait silently */ }
      finally { setDrawing(false); }
    })();
    (async () => {
      try {
        const url = await gen("photo");
        if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
        photoUrlRef.current = url;
        setPhotoSrc(url);
      } catch { /* photo figure stays hidden */ }
      finally { setDrawingPhoto(false); }
    })();
    setSaveState("Saving your portrait…");
    try {
      const res = await fetch("/api/results", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, answers: fa, summary: makeSummary(subject, fa) }) });
      const data = await res.json();
      setSaveState(data.saved ? "Saved to the gallery database." : "Portrait ready — database saving is not switched on yet, so this one lives only here.");
    } catch { setSaveState("Portrait ready — it could not be saved this time."); }
  }
  function download() {
    const a = document.createElement("a");
    a.href = uniqueSrc ?? sketchSrc; a.download = "the-person-youd-love-pencil-sketch.jpg"; a.click();
  }
  function downloadPhoto() {
    if (!photoSrc) return;
    const a = document.createElement("a");
    a.href = photoSrc; a.download = "the-person-youd-love-colour-photo.jpg"; a.click();
  }

  const accent = `hsl(${hue} 68% 42%)`, accentSoft = `hsl(${hue} 80% 92%)`;
  return (
    <main style={{ ["--hue" as string]: hue, background: `linear-gradient(170deg, hsl(${hue} 85% 94%) 0%, #fdf6ec 46%, hsl(${(hue + 40) % 360} 80% 93%) 100%)`, transition: "background .8s ease" }} className="min-h-screen">
      <div className="mx-auto w-full max-w-2xl px-5 pb-20 pt-10 sm:pt-14">
        {phase === "start" && (
          <section className="animate-rise">
            <p className="font-display italic text-lg" style={{ color: accent }}>a personal preference questionnaire</p>
            <h1 ref={headingRef} tabIndex={-1} className="font-display mt-3 text-5xl leading-[1.05] font-semibold sm:text-6xl">The person<br />you&rsquo;d love</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-stone-700">44 thoughtful questions about appearance, personality, values and the little details. Answer them, and a pencil portrait is drawn from your answers — no two are the same.</p>
            <p className="mt-3 text-stone-600">About five quiet minutes. Your answers autosave on this device, so you can pause anytime.</p>
            {resumable && (
              <button onClick={resume} className="mt-7 min-h-[56px] w-full rounded-2xl border-2 bg-white/70 px-5 text-left text-base font-medium" style={{ borderColor: accent }}>
                Continue where you left off — {Object.keys(resumable.answers).length} of 44 answered
              </button>
            )}
            <h2 className="mt-10 text-base font-semibold">Who shall we sketch?</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3" role="group" aria-label="Choose who to sketch">
              {([["her", "Sketch her"], ["him", "Sketch him"], ["mystery", "Keep it a mystery"]] as [Subject, string][]).map(([s, label]) => (
                <button key={s} onClick={() => chooseSubject(s)} className="chip min-h-[64px] rounded-2xl px-4 text-lg font-semibold text-white shadow-sm" style={{ background: accent }}>{label}</button>
              ))}
            </div>
            <ol className="mt-12 space-y-2 text-stone-700">
              {SECTIONS.map((s, i) => (
                <li key={s.name} className="flex items-baseline gap-3"><span aria-hidden className="inline-block h-3 w-3 shrink-0 translate-y-0.5 rounded-full" style={{ background: `hsl(${s.hue} 68% 48%)` }} /><span><strong className="font-medium">{i + 1}. {s.name}</strong> <span className="text-stone-500">— {s.note}</span></span></li>
              ))}
            </ol>
            <p className="font-display mt-12 text-lg italic text-stone-600">The goal isn&rsquo;t a perfect person. It&rsquo;s a connection where both people feel respected, appreciated and free to be themselves.</p>
          </section>
        )}

        {phase === "quiz" && (
          <section key={q.q} className="animate-rise" aria-live="polite">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-stone-600">Question {q.q} of 44 · {answered} answered</p>
              <button onClick={() => { setResumable({ subject, answers, step }); setPhase("start"); }} className="min-h-[44px] rounded-full bg-white/70 px-4 text-sm font-medium">Pause</button>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/80" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Questionnaire progress">
              <div className="h-full rounded-full" style={{ width: `${progress}%`, background: accent, transition: "width .5s cubic-bezier(.22,1,.36,1)" }} />
            </div>
            <div className="mt-3 flex gap-1.5" aria-label={`Section ${q.sectionIndex + 1} of 8: ${q.section}`}>
              {SECTIONS.map((s, i) => <span key={s.name} aria-hidden className="h-2 flex-1 rounded-full" style={{ background: i <= q.sectionIndex ? `hsl(${s.hue} 68% 48%)` : "#e7ddd2" }} />)}
            </div>
            <p className="font-display mt-8 text-lg italic" style={{ color: accent }}>{q.section}</p>
            <h2 ref={headingRef} tabIndex={-1} className="font-display mt-2 text-3xl leading-snug font-semibold sm:text-4xl">{q.question}</h2>
            <p className="mt-3 text-stone-600">Tap what fits — pick as many as you like, or write your own below.</p>
            <div className="mt-6 flex flex-wrap gap-2.5" role="group" aria-label="Suggested answers">
              {q.chips.map(chip => {
                const active = (answers[q.q] || "").split(" | ").includes(chip);
                return (
                  <button key={chip} onClick={() => toggleChip(chip)} aria-pressed={active}
                    className="chip min-h-[52px] rounded-full border-2 px-5 text-base font-medium"
                    style={active ? { background: accent, borderColor: accent, color: "#fff" } : { background: "rgba(255,255,255,.75)", borderColor: "#e2d5c6", color: "#43302a" }}>
                    {active ? "✓ " : ""}{chip}
                  </button>
                );
              })}
            </div>
            <label className="mt-7 block">
              <span className="text-sm font-medium text-stone-600">In your own words (optional)</span>
              <textarea value={free} onChange={e => setFree(e.target.value)} rows={3} maxLength={2000}
                placeholder="Add anything the chips missed…"
                className="mt-2 w-full rounded-2xl border-2 border-[#e2d5c6] bg-white/85 p-4 text-base" />
            </label>
            <div className="mt-8 flex gap-3">
              <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}
                className="min-h-[60px] rounded-2xl bg-white/80 px-6 text-base font-semibold disabled:opacity-40">Back</button>
              <button onClick={next} className="chip min-h-[60px] flex-1 rounded-2xl px-6 text-lg font-semibold text-white shadow" style={{ background: accent }}>
                {step === QUESTIONS.length - 1 ? "Draw my portrait" : answers[q.q] || free.trim() ? "Next question" : "Skip for now"}
              </button>
            </div>
            <p className="mt-4 text-center text-sm text-stone-500">{44 - q.q === 0 ? "Last one — your portrait is next." : `${44 - q.q} to go. Autosaved as you answer.`}</p>
          </section>
        )}

        {phase === "result" && (
          <section className="animate-rise">
            <p className="font-display text-lg italic" style={{ color: accent }}>drawn from your answers</p>
            <h2 ref={headingRef} tabIndex={-1} className="font-display mt-2 text-4xl font-semibold sm:text-5xl">The person you&rsquo;d love</h2>
            <div className="mt-8 grid items-start gap-5 sm:grid-cols-2">
              <figure className="animate-draw relative overflow-hidden rounded-[28px] bg-[#f7efe0] p-2 shadow-xl ring-1 ring-black/5">
                <img src={uniqueSrc ?? sketchSrc} alt="Graphite pencil sketch portrait drawn from your answers" className="w-full rounded-[22px]" />
                {drawing && (
                  <div className="absolute inset-2 flex items-end justify-center rounded-[22px] bg-black/25 pb-14" role="status" aria-live="polite">
                    <p className="animate-pulse rounded-full bg-white/90 px-5 py-2.5 font-display italic text-[#6b5844] shadow">✎ Drawing your unique portrait…</p>
                  </div>
                )}
                <figcaption className="py-3 text-center font-display italic text-[#6b5844]">Pencil sketch — graphite on paper, from your words</figcaption>
              </figure>
              {(drawingPhoto || photoSrc) && (
                <figure className="animate-draw relative overflow-hidden rounded-[28px] bg-white p-2 shadow-xl ring-1 ring-black/5">
                  {photoSrc
                    ? <img src={photoSrc} alt="Colour photo portrait of the person from your answers" className="w-full rounded-[22px]" />
                    : <div className="aspect-[4/5] w-full rounded-[22px] bg-gradient-to-br from-rose-100 via-amber-50 to-rose-50" aria-hidden />}
                  {drawingPhoto && (
                    <div className="absolute inset-2 flex items-end justify-center rounded-[22px] bg-black/25 pb-14" role="status" aria-live="polite">
                      <p className="animate-pulse rounded-full bg-white/90 px-5 py-2.5 font-display italic text-[#6b5844] shadow">📷 Developing {subject === "her" ? "her" : subject === "him" ? "his" : "their"} photo…</p>
                    </div>
                  )}
                  <figcaption className="py-3 text-center font-display italic text-[#6b5844]">How {subject === "her" ? "she" : subject === "him" ? "he" : "they"} look{subject === "mystery" ? "" : "s"} — in colour</figcaption>
                </figure>
              )}
            </div>
            {traits.length > 0 && (
              <ul className="mt-7 flex flex-wrap justify-center gap-2" aria-label="Highlight traits">
                {traits.map(t => <li key={t} className="rounded-full px-4 py-2 text-sm font-semibold" style={{ background: accentSoft, color: accent }}>{t}</li>)}
              </ul>
            )}
            <p className="mx-auto mt-7 max-w-xl text-lg leading-relaxed text-stone-800">{sum}</p>
            <p className="mt-4 text-center text-sm text-stone-500" role="status">{saveState}</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <button onClick={download} className="chip min-h-[56px] rounded-2xl px-4 font-semibold text-white" style={{ background: accent }}>Download sketch</button>
              {photoSrc && <button onClick={downloadPhoto} className="chip min-h-[56px] rounded-2xl px-4 font-semibold text-white" style={{ background: accent }}>Download photo</button>}
              
              <button onClick={() => { setAnswers({}); setStep(0); setUniqueSrc(null); setPhotoSrc(null); setPhase("start"); }} className="chip min-h-[56px] rounded-2xl bg-white/85 px-4 font-semibold">Retake</button>
            </div>
            <h3 className="font-display mt-14 text-2xl font-semibold">Your answers</h3>
            {SECTIONS.map(s => {
              const items = finalAnswers.filter(a => a.section === s.name);
              if (!items.length) return null;
              return (
                <div key={s.name} className="mt-7">
                  <h4 className="flex items-center gap-2 font-semibold"><span aria-hidden className="h-3 w-3 rounded-full" style={{ background: `hsl(${s.hue} 68% 48%)` }} />{s.name}</h4>
                  <dl className="mt-3 space-y-3">
                    {items.map(a => (
                      <div key={a.q} className="rounded-2xl bg-white/70 p-4">
                        <dt className="text-sm text-stone-500">{a.q}. {a.question}</dt>
                        <dd className="mt-1 font-medium">{a.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
            <p className="font-display mt-14 text-center text-lg italic text-stone-600">Not a perfect person — a connection where both of you feel respected, appreciated and free to be yourselves.</p>
          </section>
        )}
      </div>
    </main>
  );
}
