// Admin-Bereich – Social: Instagram und Facebook (Plan docs/plan-social-2026-11-25.md, Abschnitt 8).
import type { Metadata } from "next";
import Link from "next/link";
import { SocialListe } from "./liste";

export const metadata: Metadata = { title: "Social" };

export default function AdminSocial() {
  return (
    <>
      <p style={{ margin: "0 0 12px", fontSize: 14 }}>
        <Link href="/admin/social/layouts">Layouts Stufe 2a ansehen →</Link>
      </p>
      <SocialListe />
    </>
  );
}
