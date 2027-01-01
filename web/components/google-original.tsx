// Link zum einzelnen Google-Foto auf Google Maps im Fotonachweis der Detailseiten (Places-Policy, Plan
// docs/plan-google-fotos-fingerabdruck-2026-12-29.md, S5d). Link aus der Foto-Kennung (lib/orte.ts googleFotoLink);
// ohne Kennung erscheint nichts. Karten und Magazin bleiben ohne (Vorschaubilder, größere Fassung auf der Detailseite).

export function GoogleOriginal({ link, text = "auf Google Maps" }: { link: string | null; text?: string }) {
  if (!link) return null;
  return <> · <a href={link} target="_blank" rel="noopener noreferrer">{text}</a></>;
}
