# The Person You'd Love

39-question ideal-person preference questionnaire with a pencil-art portrait drawn procedurally from the answers (no AI calls, works on the public link).

- Stack: Next.js 15, React 19, TypeScript, Tailwind CSS 4.
- Design: one question at a time, large tap targets, progress bar + section dots, warm palette shifting per section, autosave/resume via localStorage, reduced-motion support.
- Sketch: `lib/sketch.ts` parses answers (hair, dimples, glasses, bindi, beard, outfit, smile) and renders a deterministic SVG portrait with pencil hatching. Download as PNG/SVG.
- Database: `POST /api/results` saves `{subject, answers, summary, createdAt}` as JSON to Vercel Blob (`ideal-person/results/…`) when `BLOB_READ_WRITE_TOKEN` is set; otherwise returns `{saved:false}`. `GET /api/results` returns the saved count. On Vercel, create a Blob store and connect it to the project to set the token.
- Run: `npm install && npm run build && npm start`.
