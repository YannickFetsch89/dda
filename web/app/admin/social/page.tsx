// Admin-Bereich – Social: Instagram und Facebook (Plan docs/plan-social-2026-11-25.md, Abschnitt 8).
import type { Metadata } from "next";
import { SocialListe } from "./liste";

export const metadata: Metadata = { title: "Social" };

export default function AdminSocial() {
  return <SocialListe />;
}
