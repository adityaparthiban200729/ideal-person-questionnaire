import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "The Person You'd Love — a 39-question portrait",
  description: "Answer 39 thoughtful questions about the person you'd love, and watch a pencil-art portrait drawn from your answers. Appearance, personality, values and the little details.",
  keywords: ["ideal person", "questionnaire", "pencil sketch", "relationship preferences", "personality"],
  openGraph: { title: "The Person You'd Love", description: "39 questions. One portrait, drawn from your answers.", type: "website" },
  twitter: { card: "summary", title: "The Person You'd Love", description: "39 questions. One portrait, drawn from your answers." },
  robots: { index: true, follow: true },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
