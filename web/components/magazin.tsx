// Darstellung des Magazins (Plan docs/plan-redaktion-2026-11-19.md, 5.2): Text mit Einbettungen, schmale Ort-Karte
// (Google-Foto nur mit Nachweis, nie Bewertung), Guide- und Tag-Kasten, Beitragskarten, Autorenzeile. Alles Server-Komponenten.
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { EventKarte, Icon } from "./karten";
import { typIcon, typLabel } from "./ort-karten";
import { tagLang } from "@/lib/datum";
import {
  autorPfad, beitragPfad, berlinTag, GUIDE_KAESTEN, RUBRIK_NAME, rubrikPfad, type MagazinAutor, type MagazinBeitrag,
} from "@/lib/magazin";
import { heroFuer } from "@/lib/magazin-bilder";
import type { MagazinOrt } from "@/lib/magazin-daten";
import type { Block, Inline } from "@/lib/magazin-markdown";
import { guideGesperrt } from "@/lib/guide-schalter";
import { stadtteilName } from "@/lib/stadtteile";
import type { DddEvent } from "@/lib/typen";

function InlineText({ teile }: { teile: Inline[] }) {
  return (
    <>
      {teile.map((t, i) => {
        if (t.art === "text") return <span key={i}>{t.text}</span>;
        if (t.art === "fett") return <strong key={i}><InlineText teile={t.kinder} /></strong>;
        // mailto nur auf Adressen von diesdas.events (linkZiel) – normales <a>, kein next/link
        if (t.href.startsWith("mailto:")) return <a key={i} href={t.href}><InlineText teile={t.kinder} /></a>;
        // Interner Link auf einen Guide außerhalb der Saison (Weihnachtsmärkte): nur der Text bleibt (Cursor WM-2)
        if (!t.extern && guideGesperrt(t.href)) return <span key={i}><InlineText teile={t.kinder} /></span>;
        return t.extern ? (
          <a key={i} href={t.href} rel="noopener" target="_blank">
            <InlineText teile={t.kinder} />
          </a>
        ) : (
          <Link key={i} href={t.href}>
            <InlineText teile={t.kinder} />
          </Link>
        );
      })}
    </>
  );
}

/**
 * Schmale Ort-Karte (Plan 5.2 Punkt 7, Cursor-Prüfung 1 Befund 7): Name, Typ, Stadtteil, Link, keine Bewertung.
 * Mit kleinem Bild wie im Guide: eigenes Bild oder Google-Foto über /ort-foto, dann immer mit Fotonachweis
 * (Nachtrag 11.12.2026 zu Plan Redaktion 1.4). Bewertungen nie.
 */
export function MagazinOrtKarte({ ort }: { ort: MagazinOrt }) {
  // Proxy-Bild (Google/Fremdbild) nie ohne Nachweis – auch wenn ein Aufrufer MagazinOrt falsch baut (Cursor 11.12., Befund 4)
  const bild = ort.bild && (ort.nachweis || !ort.bild.startsWith("/ort-foto/")) ? ort.bild : null;
  const inhalt = (
    <>
      {bild ? (
        // eslint-disable-next-line @next/next/no-img-element -- kleines Vorschaubild (eigene Datei oder /ort-foto-Proxy)
        <img className="mz-ort__bild" src={bild} alt="" width={96} height={72} loading="lazy" decoding="async" />
      ) : (
        <span className="mz-ort__icon"><Icon name={typIcon(ort.typ)} /></span>
      )}
      <span className="mz-ort__text">
        <span className="mz-ort__name">{ort.name}</span>
        <span className="mz-ort__sub">
          {typLabel(ort.typ)}
          {ort.stadtteil ? ` · ${stadtteilName(ort.stadtteil)}` : ""}
        </span>
        {bild && ort.nachweis && <span className="mz-ort__credit">Foto: {ort.nachweis}</span>}
      </span>
      {ort.pfad && <span className="mz-ort__pfeil" aria-hidden>→</span>}
    </>
  );
  return ort.pfad ? (
    <Link href={ort.pfad} className="mz-ort">{inhalt}</Link>
  ) : (
    <div className="mz-ort">{inhalt}</div>
  );
}

function GuideKasten({ slug }: { slug: string }) {
  const g = GUIDE_KAESTEN[slug];
  if (!g || guideGesperrt(`/guides/${slug}`)) return null;   // Spielplätze/Weihnachtsmärkte nur mit Schalter an
  return (
    <Link href={`/guides/${slug}`} className="mz-kasten">
      <Icon name="explore" />
      <span>
        <strong>Guide: {g.label}</strong>
        <span>{g.text}</span>
      </span>
    </Link>
  );
}

function TagKasten({ tag }: { tag: string }) {
  return (
    <Link href={`/tag/${tag}`} className="mz-kasten">
      <Icon name="calendar_month" />
      <span>
        <strong>Alles am {tagLang(tag)}</strong>
        <span>Alle Events dieses Tages in Düsseldorf</span>
      </span>
    </Link>
  );
}

/** Aufeinanderfolgende Event-Einbettungen als eine Gruppe – sie stehen im Raster nebeneinander (Auftraggeber, 23.11.2026). */
export type TextTeil =
  | Block
  | { art: "events"; ids: string[] }
  /** Text mit seinen 1–2 Event-Karten oder einer Ort-Karte: am Desktop Karte links, Text rechts (Auftraggeber 11.12.2026) */
  | { art: "paar"; text: Block[]; ids: string[]; ort?: string };

export function eventsGruppieren(bloecke: Block[]): TextTeil[] {
  const teile: TextTeil[] = [];
  for (const b of bloecke) {
    const letzte = teile[teile.length - 1];
    if (b.art === "einbettung" && b.typ === "event") {
      if (letzte?.art === "events") letzte.ids.push(b.id);
      else teile.push({ art: "events", ids: [b.id] });
    } else {
      teile.push(b);
    }
  }
  return teile;
}

const istText = (t: TextTeil | undefined) => t?.art === "absatz" || t?.art === "liste";

/** Bildnachweis, der nur auf uns selbst verweist („Illustration: dies.das.düsseldorf“) – keine Pflicht, wird weggelassen */
export function selbstNachweis(nachweis: string): boolean {
  return /dies\.?\s*das/i.test(nachweis);
}

/**
 * Der Absatz direkt vor einer Gruppe aus 1–2 Event-Karten oder vor einer Ort-Karte wird mit ihr ein „Paar“ (Desktop: Karte
 * links, Text rechts). Gruppen ab drei Karten bleiben ein Raster unter dem Text (z. B. ältere Wochenvorschau-Tage),
 * Karten ohne Text davor auch. Redaktionsregel 11.12.2026: jede Karte bekommt einen eigenen kurzen Absatz.
 */
export function kartenNebenText(teile: TextTeil[]): TextTeil[] {
  const aus: TextTeil[] = [];
  for (const t of teile) {
    // Nur der Absatz direkt vor der Karte gehört zu ihr; frühere Absätze bleiben in voller Breite darüber
    if (t.art === "einbettung" && t.typ === "ort" && istText(aus[aus.length - 1])) {
      aus.push({ art: "paar", text: [aus.pop() as Block], ids: [], ort: t.id });
      continue;
    }
    if (t.art === "events" && t.ids.length <= 2 && istText(aus[aus.length - 1])) {
      aus.push({ art: "paar", text: [aus.pop() as Block], ids: t.ids });
      continue;
    }
    aus.push(t);
  }
  return aus;
}

/** Abschnitte: neuer Abschnitt an jeder ##-Überschrift; was davor steht (Einleitung), ist ein Abschnitt ohne Überschrift. */
export function abschnitteBilden(teile: TextTeil[]): TextTeil[][] {
  const abschnitte: TextTeil[][] = [[]];
  for (const t of teile) {
    if (t.art === "h2") abschnitte.push([t]);
    else abschnitte[abschnitte.length - 1].push(t);
  }
  return abschnitte.filter((a) => a.length > 0);
}

/**
 * Beitragstext mit Einbettungen. Events und Orte kommen live aus der Datenbank (Plan T3).
 * Seit 11.12.2026 gegliedert: Abschnitte je ##-Überschrift mit abwechselndem Hintergrund (grau/weiß), Text und
 * 1–2 Event-Karten am Desktop nebeneinander.
 */
export function MagazinText({ bloecke, events, orte, heute, beitragId }: { bloecke: Block[]; events: DddEvent[]; orte: MagazinOrt[]; heute: string; beitragId?: string }) {
  const eventNach = new Map(events.map((e) => [e.id, e]));
  const ortNach = new Map(orte.map((o) => [o.slug, o]));
  const karten = (ids: string[]) => ids.map((id) => eventNach.get(id)).filter((e): e is DddEvent => !!e);

  const teil = (b: TextTeil, i: number): ReactNode => {
    switch (b.art) {
      case "paar": {
        // Gelöschte Events fallen still heraus; ohne Karte bleibt nur der Text
        const k = karten(b.ids);
        const o = b.ort ? ortNach.get(b.ort) : undefined;
        const text = b.text.map((t, j) => teil(t, j));
        if (o) {
          return (
            <div key={i} className="mz-paar">
              <div className="mz-paar__text">{text}</div>
              <div className="mz-paar__karten"><MagazinOrtKarte ort={o} /></div>
            </div>
          );
        }
        return k.length ? (
          <div key={i} className="mz-paar">
            <div className="mz-paar__text">{text}</div>
            <div className="mz-paar__karten" role="list">
              {k.map((e) => <EventKarte key={e.id} e={e} heute={heute} />)}
            </div>
          </div>
        ) : <Fragment key={i}>{text}</Fragment>;
      }
      case "events": {
        // Gelöschte oder nicht mehr geladene Events fallen still heraus (wie bisher die einzelne Karte)
        const k = karten(b.ids);
        return k.length ? (
          <div key={i} className="mz-einbettungen" role="list">
            {k.map((e) => <EventKarte key={e.id} e={e} heute={heute} />)}
          </div>
        ) : null;
      }
      case "bild":
        // Zwischenbild aus dem Bucket des Beitrags; ohne Beitrag-ID (z. B. Tests ohne Kontext) entfällt es
        return beitragId ? (
          <figure key={i} className={b.breit ? "mz-bild mz-bild--breit" : "mz-bild"}>
            {/* eslint-disable-next-line @next/next/no-img-element -- eigenes, bereits verkleinertes WebP aus dem Bucket */}
            <img src={`/magazin-bilder/${beitragId}/${b.variante}.webp`} alt={b.alt} width={1600} height={900} loading="lazy" decoding="async" />
            {b.nachweis && !selbstNachweis(b.nachweis) && <figcaption>{b.nachweis}</figcaption>}
          </figure>
        ) : null;
      case "h2":
        return <h2 key={i} id={b.id} className="d">{b.text}</h2>;
      case "h3":
        return <h3 key={i}>{b.text}</h3>;
      case "absatz":
        return <p key={i}><InlineText teile={b.inhalt} /></p>;
      case "liste": {
        const punkte = b.punkte.map((p, j) => <li key={j}><InlineText teile={p} /></li>);
        return b.nummeriert ? <ol key={i}>{punkte}</ol> : <ul key={i}>{punkte}</ul>;
      }
      case "einbettung": {
        if (b.typ === "ort") {
          const o = ortNach.get(b.id);
          return o ? <MagazinOrtKarte key={i} ort={o} /> : null;
        }
        if (b.typ === "guide") return <GuideKasten key={i} slug={b.id} />;
        return <TagKasten key={i} tag={b.id} />;
      }
    }
  };

  let mitUeberschrift = 0;
  return (
    <div className="mz-text">
      {abschnitteBilden(kartenNebenText(eventsGruppieren(bloecke))).map((abschnitt, i) => {
        // Abwechselnd weiß/grau ab der ersten Überschrift; die Einleitung bleibt grau wie die Seite
        const hell = abschnitt[0].art === "h2" && mitUeberschrift++ % 2 === 0;
        return (
          <section key={i} className={hell ? "mz-abschnitt mz-abschnitt--hell" : "mz-abschnitt"}>
            {abschnitt.map((t, j) => teil(t, j))}
          </section>
        );
      })}
    </div>
  );
}

/** „Veröffentlicht am …“ als lesbares Datum. */
export function datumText(zeitpunkt: string | null): string | null {
  return zeitpunkt ? tagLang(berlinTag(zeitpunkt)) : null;
}

/** Karte eines Beitrags in Listen (Übersicht, Rubrik, Autor, Weiterlesen). */
export function BeitragKarte({ b, gross = false }: { b: MagazinBeitrag; gross?: boolean }) {
  const hero = heroFuer(b);
  return (
    <article className={gross ? "mz-karte mz-karte--gross" : "mz-karte"} role="listitem">
      <div className="mz-karte__bild">
        {/* eslint-disable-next-line @next/next/no-img-element -- statische, bereits optimierte Dateien aus public/ */}
        <img src={hero.pfad} alt="" width={1200} height={675} loading={gross ? "eager" : "lazy"} decoding="async" />
      </div>
      <div className="mz-karte__text">
        <span className="mz-karte__meta">
          {RUBRIK_NAME[b.rubrik]}
          {b.veroeffentlicht_am ? ` · ${datumText(b.veroeffentlicht_am)}` : ""}
        </span>
        <h3 className={gross ? "d mz-karte__titel" : "mz-karte__titel"}>
          <Link href={beitragPfad(b)}>{b.titel}</Link>
        </h3>
        {b.teaser && <p className="mz-karte__teaser">{b.teaser}</p>}
      </div>
    </article>
  );
}

/**
 * Autorenzeile im Beitrag: „von [Autorenname]“ mit Link aufs Autorenprofil. Seit 20.11.2026 (Auftraggeber) ohne den
 * Zusatz „(redaktionelles Pseudonym)“ und ohne Link auf die Redaktionsseite – beides steht im Autorenprofil.
 */
export function AutorZeile({ autor }: { autor: MagazinAutor | null }) {
  return (
    <span className="mz-autor">
      {autor?.bild && (
        // eslint-disable-next-line @next/next/no-img-element -- kleines statisches Profilbild
        <img src={autor.bild} alt="" width={40} height={40} className="mz-autor__bild" />
      )}
      <span>
        {autor ? (
          <>
            von <Link href={autorPfad(autor)}>{autor.name}</Link>
          </>
        ) : (
          "von der Redaktion dies.das.düsseldorf"
        )}
      </span>
    </span>
  );
}

/** Rubrik-Navigation unter der Überschrift der Übersicht. */
export function RubrikLinks({ aktiv }: { aktiv?: string }) {
  return (
    <nav className="mz-rubriken" aria-label="Rubriken">
      {(Object.keys(RUBRIK_NAME) as (keyof typeof RUBRIK_NAME)[]).map((r) => (
        <Link key={r} href={rubrikPfad(r)} className={r === aktiv ? "mz-rubrik mz-rubrik--aktiv" : "mz-rubrik"} aria-current={r === aktiv ? "page" : undefined}>
          {RUBRIK_NAME[r]}
        </Link>
      ))}
    </nav>
  );
}
