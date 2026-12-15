// Segment-Layout für alle Seiten unter /guides (Plan App-Erlebnis 2d): Marker für die Leiste unter dem Kopf.
// Am Desktop zeigt sie hier die Guide-Kacheln statt der Kategorien (CSS :has auf .bereich-marke, schon im Server-HTML),
// am Handy steht sie auf dem Guides-Teil (GuideBereich).
import type { ReactNode } from "react";
import { GuideBereich } from "@/components/guide-bereich";

export default function GuidesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="bereich-marke" data-bereich="guides" aria-hidden />
      <GuideBereich />
      {children}
    </>
  );
}
