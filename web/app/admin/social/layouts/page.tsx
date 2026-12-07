// Admin-Bereich – Social: Vorschau der Layouts von Stufe 2a (Plan docs/plan-social-stufe2a-2026-12-02.md, Schritt 2).
// Musterfolien mit Beispieltexten und eigenen Bildern, je Feed (4:5) und Story/Reel (9:16).
import type { Metadata } from "next";
import Link from "next/link";
import { MUSTER } from "@/lib/social/muster";

export const metadata: Metadata = { title: "Social-Layouts" };

export default function SocialLayouts() {
  return (
    <div>
      <p style={{ margin: "0 0 8px" }}>
        <Link href="/admin/social">← Social</Link>
      </p>
      <h1 style={{ margin: "0 0 6px" }}>Layouts Stufe 2a</h1>
      <p style={{ margin: "0 0 24px", fontSize: 14 }}>Musterfolien mit Beispieltexten – keine echten Posts. Links Feed (4:5), rechts Story und Reel (9:16).</p>
      <div style={{ display: "grid", gap: 32 }}>
        {MUSTER.map((m) => (
          <section key={m.name}>
            <h2 style={{ fontSize: 16, margin: "0 0 10px" }}>
              {m.titel} <span style={{ fontWeight: 400, opacity: 0.7 }}>· Farbwelt {m.serie}</span>
            </h2>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Bild aus der Admin-Route */}
              <img src={`/api/admin/social/muster/${m.name}`} alt={`${m.titel}, Feed`} width={324} height={405} loading="lazy" style={{ borderRadius: 8, border: "1px solid #ddd" }} />
              {/* eslint-disable-next-line @next/next/no-img-element -- Bild aus der Admin-Route */}
              <img src={`/api/admin/social/muster/${m.name}?format=story`} alt={`${m.titel}, Story`} width={228} height={405} loading="lazy" style={{ borderRadius: 8, border: "1px solid #ddd" }} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
