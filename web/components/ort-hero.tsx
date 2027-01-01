// Kopfbild der Guide-Detailseiten (Restaurants & Cafés, Kneipen & Bars – gleiches Grunddesign, 30.11.2026):
// mit zweitem Bild (extras.bild_zweit: Essen bzw. Getränke) das Foto in eigener Hülle plus Kreis halb über dem Foto
// (Entwurf cafe-essensbild-final.html), sonst nur das Foto. Nachweise unten links, bei gleicher Quelle eine Zeile.
import { BildImg } from "@/components/client";
import { EssensKreis } from "@/components/essens-kreis";
import { GoogleOriginal } from "@/components/google-original";
import { ortBildAutorUrl, ortBildUrl, ortGoogleFotoLink, ortZweitBildUrl, ortZweitNachweis } from "@/lib/orte";
import type { DddOrt } from "@/lib/typen";

function Urheber({ text, link }: { text: string; link: string | null }) {
  return link ? <a href={link} target="_blank" rel="noopener noreferrer">{text}</a> : <>{text}</>;
}

export function OrtHero({ ort, alt, icon, kreisAlt }: { ort: DddOrt; alt: string; icon: string; kreisAlt: string }) {
  const bild = ortBildUrl(ort);
  if (!bild) return null;
  const autorUrl = ortBildAutorUrl(ort);
  // Link zum Original bei Google Maps (Plan Fingerabdruck S5d), nur bei Google-Fotos mit Kennung
  const original = ortGoogleFotoLink(ort);
  // Zweites Bild nur zusammen mit einem Titelbild – sonst bleibt die Seite wie bisher
  const zweitBild = ortZweitBildUrl(ort);
  const zweitNachweis = zweitBild ? ortZweitNachweis(ort) : null;
  const beideGleich = !!zweitNachweis && zweitNachweis.text === ort.bild_attribution?.trim() && zweitNachweis.link === autorUrl;

  if (!zweitBild) {
    return (
      <div className="gd-detail__hero">
        <BildImg src={bild} alt={alt} icon={icon} eager />
        {ort.bild_attribution && (
          <span className="gd-detail__credit">Foto: <Urheber text={ort.bild_attribution} link={autorUrl} /><GoogleOriginal link={original} /></span>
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
              <span>
                Beide Bilder: <Urheber text={ort.bild_attribution!} link={autorUrl} />
                {original && zweitNachweis.original ? (
                  // Beide Originale: eine Zeile mit zwei Links
                  <> · auf Google Maps: <a href={original} target="_blank" rel="noopener noreferrer">Hauptfoto</a>,{" "}
                    <a href={zweitNachweis.original} target="_blank" rel="noopener noreferrer">Foto rechts</a></>
                ) : <GoogleOriginal link={original ?? zweitNachweis.original} text={original ? "Hauptfoto auf Google Maps" : "Foto rechts auf Google Maps"} />}
              </span>
            ) : <>
              {ort.bild_attribution && <span>Hauptfoto: <Urheber text={ort.bild_attribution} link={autorUrl} /><GoogleOriginal link={original} /></span>}
              {zweitNachweis && <span>Foto rechts: <Urheber text={zweitNachweis.text} link={zweitNachweis.link} /><GoogleOriginal link={zweitNachweis.original} /></span>}
            </>}
          </span>
        )}
      </div>
      <EssensKreis src={zweitBild} alt={kreisAlt} />
    </div>
  );
}
