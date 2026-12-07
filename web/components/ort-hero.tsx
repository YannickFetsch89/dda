// Kopfbild der Guide-Detailseiten (Restaurants & Cafés, Kneipen & Bars – gleiches Grunddesign, 30.11.2026):
// mit zweitem Bild (extras.bild_zweit: Essen bzw. Getränke) das Foto in eigener Hülle plus Kreis halb über dem Foto
// (Entwurf cafe-essensbild-final.html), sonst nur das Foto. Nachweise unten links, bei gleicher Quelle eine Zeile.
import { BildImg } from "@/components/client";
import { EssensKreis } from "@/components/essens-kreis";
import { ortBildAutorUrl, ortBildUrl, ortZweitBildUrl, ortZweitNachweis } from "@/lib/orte";
import type { DddOrt } from "@/lib/typen";

function Urheber({ text, link }: { text: string; link: string | null }) {
  return link ? <a href={link} target="_blank" rel="noopener noreferrer">{text}</a> : <>{text}</>;
}

export function OrtHero({ ort, alt, icon, kreisAlt }: { ort: DddOrt; alt: string; icon: string; kreisAlt: string }) {
  const bild = ortBildUrl(ort);
  if (!bild) return null;
  const autorUrl = ortBildAutorUrl(ort);
  // Zweites Bild nur zusammen mit einem Titelbild – sonst bleibt die Seite wie bisher
  const zweitBild = ortZweitBildUrl(ort);
  const zweitNachweis = zweitBild ? ortZweitNachweis(ort) : null;
  const beideGleich = !!zweitNachweis && zweitNachweis.text === ort.bild_attribution?.trim() && zweitNachweis.link === autorUrl;

  if (!zweitBild) {
    return (
      <div className="gd-detail__hero">
        <BildImg src={bild} alt={alt} icon={icon} eager />
        {ort.bild_attribution && (
          <span className="gd-detail__credit">Foto: <Urheber text={ort.bild_attribution} link={autorUrl} /></span>
        )}
      </div>
    );
  }
  return (
    // Foto in eigener Hülle (overflow: hidden, wandert langsamer), daneben der Kreis halb über dem Foto
    <div className="gd-detail__hero gd-detail__hero--zweit" data-parallax-hero>
      <div className="gd-detail__foto">
        <BildImg src={bild} alt={alt} icon={icon} eager />
        {(ort.bild_attribution || zweitNachweis) && (
          <span className="gd-detail__credit gd-detail__credit--zwei">
            {beideGleich ? (
              // Gleiche Quelle und gleicher Link für beide Bilder → eine Zeile (Auftraggeber 27.11.2026)
              <span>Beide Bilder: <Urheber text={ort.bild_attribution!} link={autorUrl} /></span>
            ) : <>
              {ort.bild_attribution && <span>Hauptfoto: <Urheber text={ort.bild_attribution} link={autorUrl} /></span>}
              {zweitNachweis && <span>Foto rechts: <Urheber text={zweitNachweis.text} link={zweitNachweis.link} /></span>}
            </>}
          </span>
        )}
      </div>
      <EssensKreis src={zweitBild} alt={kreisAlt} />
    </div>
  );
}
