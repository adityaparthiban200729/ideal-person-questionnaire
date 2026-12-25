import type { Subject } from "./questions";
export interface Answer { q:number; section:string; question:string; answer:string; }
export interface Traits { hair:"long"|"shoulder"|"short"; wavy:boolean; braid:boolean; dimples:boolean; glasses:boolean; bindi:boolean; beard:boolean; jawSharp:boolean; outfit:"kurta"|"saree"|"shirt"|"casual"; smile:"soft"|"grin"|"gentle"; hairColour:string; skinTone:string; eyeColour:string; faceShape:string; age:string; }
export function parseTraits(subject:Subject, answers:Answer[]):Traits{
  const t = answers.map(a=>a.answer).join(" ").toLowerCase();
  const has=(...ws:string[])=>ws.some(w=>t.includes(w));
  const ans=(q:number)=>(answers.find(a=>a.q===q)?.answer||"").toLowerCase();
  const pick=(q:number, map:[string,string][], fallback="")=>{
    const a=ans(q);
    for(const [k,v] of map) if(a.includes(k)) return v;
    return fallback;
  };
  return {
    hairColour: pick(12,[["jet black","jet black"],["highlights","brown with soft highlights"],["dark brown","dark brown"],["natural black","natural black"]],
      has("jet black hair")?"jet black":has("brown hair")?"brown":"dark"),
    skinTone: pick(13,[["fair","fair"],["wheatish","wheatish"],["medium brown","medium brown"],["deep brown","deep brown"],["healthy glow","healthy glowing"]]),
    eyeColour: pick(14,[["hazel","hazel"],["light brown","light brown"],["dark brown","dark brown"],["black","black"]]),
    faceShape: pick(15,[["oval","oval"],["round","round with soft cheeks"],["heart","heart-shaped"],["sharp jawline","sharp jawline"],["dimples matter","soft"]]),
    age: pick(16,[["18-21","aged 18 to 21"],["22-25","aged 22 to 25"],["26-30","aged 26 to 30"],["similar","of a similar young-adult age"]]),
    hair: has("short hair","short,") ? "short" : has("shoulder") ? "shoulder" : subject==="him" && !has("long") ? "short" : "long",
    wavy: has("wavy","curly"), braid: has("braid"), dimples: has("dimple"),
    glasses: has("glasses","spectacles"), bindi: subject!=="him" && has("bindi"),
    beard: subject==="him" && has("beard"), jawSharp: has("jawline","sharp jaw"),
    outfit: has("saree") ? "saree" : has("kurta","ethnic") ? "kurta" : subject==="him" ? "shirt" : "casual",
    smile: has("grin","confident smile") ? "grin" : has("gentle","calm expression") ? "gentle" : "soft",
  };
}
// Deterministic pseudo-random for pencil hatching
function rng(seed:number){ let s=seed; return ()=>{ s=(s*1103515245+12345)%2147483648; return s/2147483648; }; }
export function sketchSvg(subject:Subject, answers:Answer[]):string{
  const tr=parseTraits(subject,answers);
  const r=rng(answers.reduce((a,x)=>a+x.answer.length*7+x.q,42));
  const ink="#3a2e2a", soft="#6b5750", faint="#a68b80";
  const hatch:string[]=[];
  // background cross-hatch vignette
  for(let i=0;i<90;i++){ const x=20+r()*560,y=20+r()*700,len=14+r()*30,a=r()*Math.PI;
    hatch.push(`<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x+Math.cos(a)*len).toFixed(1)}" y2="${(y+Math.sin(a)*len).toFixed(1)}" stroke="${faint}" stroke-width="0.7" opacity="0.35"/>`); }
  const hairBottom = tr.hair==="long"?560:tr.hair==="shoulder"?430:300;
  const wave = tr.wavy?18:6;
  let hairPath=`M300 92 C 196 92 168 196 176 300`;
  for(let y=300;y<hairBottom;y+=44){ hairPath+=` q ${-wave} 22 0 44`; }
  hairPath+=` L 424 ${hairBottom}`;
  for(let y=hairBottom;y>300;y-=44){ hairPath+=` q ${wave} -22 0 -44`; }
  hairPath+=` C 432 196 404 92 300 92 Z`;
  const face = tr.jawSharp
    ? "M300 128 C 368 128 392 196 384 272 C 378 336 348 396 300 414 C 252 396 222 336 216 272 C 208 196 232 128 300 128 Z"
    : "M300 128 C 372 128 396 200 388 276 C 380 348 346 402 300 406 C 254 402 220 348 212 276 C 204 200 228 128 300 128 Z";
  const smilePath = tr.smile==="grin" ? "M258 338 Q300 372 342 338 Q300 356 258 338 Z" : tr.smile==="gentle" ? "M268 342 Q300 360 332 342" : "M262 340 Q300 368 338 340";
  const parts:string[]=[];
  parts.push(`<rect width="600" height="760" fill="#f7efe4"/>`);
  parts.push(hatch.join(""));
  parts.push(`<circle cx="300" cy="330" r="252" fill="none" stroke="${faint}" stroke-width="1.4" stroke-dasharray="3 7" opacity="0.7"/>`);
  // hair mass behind face
  parts.push(`<path d="${hairPath}" fill="#4a3830" opacity="0.92"/>`);
  for(let i=0;i<46;i++){ const x=190+r()*220; parts.push(`<path d="M${x.toFixed(0)} ${120+r()*60} q ${(r()*30-15).toFixed(0)} ${(hairBottom-200)/2} ${(r()*24-12).toFixed(0)} ${hairBottom-220}" fill="none" stroke="#2e211c" stroke-width="1.1" opacity="0.55"/>`); }
  if(tr.braid){ let bx=418; for(let y=330;y<560;y+=34){ parts.push(`<ellipse cx="${bx}" cy="${y}" rx="17" ry="21" fill="#4a3830" stroke="#2e211c" stroke-width="1.4" transform="rotate(${y%68?14:-14} ${bx} ${y})"/>`); bx+= (y%68?5:-5);} }
  // shoulders / outfit
  const outfitFill = tr.outfit==="saree"?"#8e3b4f":tr.outfit==="kurta"?"#b4654a":tr.outfit==="shirt"?"#5d6b7a":"#7a6a8e";
  parts.push(`<path d="M128 760 C 150 620 216 548 300 548 C 384 548 450 620 472 760 Z" fill="${outfitFill}" opacity="0.9"/>`);
  for(let i=0;i<38;i++){ const x=150+r()*300,y=590+r()*150; parts.push(`<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x+22).toFixed(0)}" y2="${(y+8).toFixed(0)}" stroke="#00000033" stroke-width="1"/>`); }
  if(tr.outfit==="saree") parts.push(`<path d="M196 760 C 250 640 340 580 448 566 L 462 620 C 360 640 282 700 244 760 Z" fill="#c9973f" opacity="0.85"/>`);
  if(tr.outfit==="kurta") parts.push(`<path d="M300 548 L 300 760 M262 560 Q300 596 338 560" fill="none" stroke="#f3d9b8" stroke-width="3"/>`);
  if(tr.outfit==="shirt") parts.push(`<path d="M262 552 L300 606 L338 552 M300 606 L300 760" fill="none" stroke="#e8e2d6" stroke-width="3"/>`);
  // neck + face
  parts.push(`<path d="M272 396 L272 470 Q300 492 328 470 L328 396 Z" fill="#e8b48f"/>`);
  parts.push(`<path d="${face}" fill="#f0c09a" stroke="${ink}" stroke-width="2.2"/>`);
  // cheek shading hatch
  for(let i=0;i<22;i++){ const side=i%2?1:-1; const x=300+side*(58+r()*22),y=300+r()*70;
    parts.push(`<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x+side*13).toFixed(0)}" y2="${(y+5).toFixed(0)}" stroke="${soft}" stroke-width="0.8" opacity="0.5"/>`); }
  // fringe / hairline
  parts.push(`<path d="M214 250 C 210 140 256 104 300 104 C 344 104 390 140 386 250 C 372 176 340 148 300 148 C 260 148 228 176 214 250 Z" fill="#4a3830"/>`);
  if(subject==="him" && tr.hair==="short") parts.push(`<path d="M212 262 C 206 150 252 100 300 100 C 348 100 394 150 388 262 L 372 262 C 374 190 344 150 300 150 C 256 150 226 190 228 262 Z" fill="#3c2d26"/>`);
  // brows, eyes, nose
  parts.push(`<path d="M238 252 Q262 240 286 250 M314 250 Q338 240 362 252" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`);
  parts.push(`<path d="M242 276 Q262 264 282 276 Q262 288 242 276 Z M318 276 Q338 264 358 276 Q338 288 318 276 Z" fill="#fff8f0" stroke="${ink}" stroke-width="1.8"/>`);
  parts.push(`<circle cx="262" cy="276" r="6.5" fill="#2b1d16"/><circle cx="338" cy="276" r="6.5" fill="#2b1d16"/><circle cx="264" cy="273" r="2" fill="#fff"/><circle cx="340" cy="273" r="2" fill="#fff"/>`);
  parts.push(`<path d="M300 282 Q292 312 300 322 Q308 326 314 320" fill="none" stroke="${soft}" stroke-width="2" stroke-linecap="round"/>`);
  if(tr.glasses) parts.push(`<g fill="none" stroke="${ink}" stroke-width="3"><rect x="230" y="256" width="64" height="44" rx="14"/><rect x="306" y="256" width="64" height="44" rx="14"/><path d="M294 272 Q300 266 306 272 M230 268 L214 260 M370 268 L386 260"/></g>`);
  if(tr.bindi) parts.push(`<circle cx="300" cy="238" r="5" fill="#8e2f3c"/>`);
  if(tr.beard) parts.push(`<path d="M232 316 C 240 384 268 412 300 414 C 332 412 360 384 368 316 C 352 366 330 384 300 384 C 270 384 248 366 232 316 Z" fill="#3c2d26" opacity="0.88"/>`);
  // lips / smile + dimples
  parts.push(`<path d="${smilePath}" fill="${tr.smile==="grin"?"#fff8f0":"none"}" stroke="#9c4a4a" stroke-width="3.4" stroke-linecap="round"/>`);
  if(tr.dimples) parts.push(`<path d="M244 330 q6 8 2 16 M356 330 q-6 8 -2 16" fill="none" stroke="${soft}" stroke-width="2.2" stroke-linecap="round"/>`);
  // earrings for her/mystery
  if(subject!=="him") parts.push(`<circle cx="212" cy="330" r="5" fill="#c9973f"/><circle cx="388" cy="330" r="5" fill="#c9973f"/><path d="M212 335 l0 16 M388 335 l0 16" stroke="#c9973f" stroke-width="2.4"/><circle cx="212" cy="356" r="4" fill="#c9973f"/><circle cx="388" cy="356" r="4" fill="#c9973f"/>`);
  parts.push(`<text x="300" y="726" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="21" fill="${soft}">drawn from your answers</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" role="img" aria-label="Pencil-art style portrait drawn from your answers">${parts.join("")}</svg>`;
}
export function highlights(answers:Answer[]):string[]{
  const pick=(qs:number[])=>answers.filter(a=>qs.includes(a.q)).flatMap(a=>a.answer.split(/[,;]/).map(s=>s.trim()).filter(s=>s.length>2&&s.length<42));
  const out=[...pick([17]),...pick([3]),...pick([28]),...pick([42])];
  return [...new Set(out)].slice(0,6);
}
export function summary(subject:Subject, answers:Answer[]):string{
  const get=(q:number)=>answers.find(a=>a.q===q)?.answer?.trim();
  const pron = subject==="her"?"she":subject==="him"?"he":"they";
  const bits:string[]=[];
  if(get(11)) bits.push(`In appearance: ${get(11)}.`);
  else if(get(6)||get(9)) bits.push(`You notice ${[get(5),get(6),get(9)].filter(Boolean).join("; ")}.`);
  if(get(3)||get(17)) bits.push(`The vibe is ${get(3)||""}${get(17)?`, carried by ${get(17)}`:""}.`);
  if(get(23)||get(27)) bits.push(`With ${pron==="they"?"them":pron}, support looks like this: ${get(23)||get(27)}.`);
  if(get(40)) bits.push(`A moment you'd love: ${get(40)}.`);
  if(get(42)) bits.push(get(42)+".");
  if(get(44)) bits.push(`And you'd hope ${pron} feel${pron==="they"?"":"s"} ${get(44)} with you.`);
  return bits.join(" ") || "A person drawn from your answers — kind, present, and free to be themselves with you.";
}
