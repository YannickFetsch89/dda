// Kleine Schalter ohne Abhängigkeiten – auch in Client-Komponenten nutzbar (kein großer Import ins Browser-Bundle).

/**
 * Spielplatz-Guide verlinkt? 14.–25.11.2026 vorübergehend aus, seit 25.11.2026 wieder an (Auftraggeber). Aus: Seiten bleiben live (Sitemap, direkte URLs),
 * aber nichts verlinkt sie, bis die Typ-Illustrationen fertig sind. Der Schalter steuert alle Stellen im Code:
 * Menü und Mobilmenü (components/client.tsx, components/rahmen.tsx), Footer samt Markenabsatz, /guides-Kachel,
 * Übersichtstext und FAQ (lib/guide-texte.ts), Familien-Kategorie, Event- und Stadtteilseiten (lib/landing.ts).
 * Von Hand bleibt nur public/llms.txt (statische Datei): die Spielplatz-Zeile unter „## Guides“ wieder einfügen.
 */
export const SPIELPLAETZE_VERLINKT = true;

/**
 * Weihnachtsmarkt-Guide verlinkt (Plan docs/plan-weihnachtsmaerkte-2026-11-17.md, 5.6)? Während der Saison an, am
 * 02.01.2027 per Commit aus – die Seiten bleiben danach erreichbar und in der Sitemap (E10). Der Schalter steuert:
 * Menü und Mobilmenü (components/client.tsx GUIDE_LINKS, components/rahmen.tsx), Footer-Spalte und Markenabsatz,
 * /guides-Kachel an erster Stelle (app/guides/page.tsx), Kategorie food (app/kategorie/[slug]/page.tsx), Startseiten-Box
 * (app/page.tsx, zusätzlich Datumsfenster 15.11.–30.12.) und die FAQ „Welche Guides kommen noch dazu?“ (lib/guide-texte.ts).
 * Von Hand: public/llms.txt (Zeile „Weihnachtsmärkte“ unter „## Guides“).
 */
export const WEIHNACHTSMAERKTE_VERLINKT = true;

/**
 * Magazin (Plan docs/plan-redaktion-2026-11-19.md, T9) verlinkt UND indexiert? Aus: Die Seiten unter /magazin sind
 * erreichbar, aber noindex,follow, stehen nicht in der Sitemap, der Feed antwortet 404 und kein <head> verlinkt ihn.
 * An (Livegang, Schritt 7): Menü, Footer, Startseite, Sitemap, Feed, Feed-Link im <head>, publishingPrinciples.
 * Von Hand dann: public/llms.txt (Abschnitt „## Magazin“). Die IndexNow-Meldung der Pipeline folgt dem Feed (T6).
 */
// An seit dem Livegang (Schritt 7, 20.11.2026, Auftraggeber: „Yes, build it like this“).
export const MAGAZIN_VERLINKT = true;

/**
 * Social-Profile verlinkt (Plan docs/plan-social-2026-11-25.md, Schritt 9)? An erst, wenn Instagram wirklich bespielt
 * wird (modus = an). Der Schalter steuert die Links „Instagram“ und „Facebook“ in der Footer-Spalte Service
 * (components/rahmen.tsx) und sameAs im Organisations-JSON-LD (lib/seo.ts). Der Datenschutztext gilt unabhängig davon.
 */
// An seit 10.12.2026 auf Wunsch des Auftraggebers (schon vor modus = an)
export const SOCIAL_PROFILE_VERLINKT = true;

/** Adressen der Profile (CLAUDE.md, Plan O1) */
export const INSTAGRAM_URL = "https://www.instagram.com/dies.das.duesseldorf";
export const FACEBOOK_URL = "https://www.facebook.com/dies.das.duesseldorf";

/**
 * Sitemap aufgeteilt (Plan docs/plan-sitemap-indexierung-2026-12-11.md, E10)? Aus: /sitemap.xml liefert die bisherige
 * Sitemap unverändert (lib/sitemap-alt.ts). An: /sitemap.xml ist ein Sitemap-Index auf die zehn Teil-Sitemaps
 * /sitemaps/<gruppe>.xml. Die Teil-Sitemaps werden in beiden Stellungen ausgeliefert (bei aus verweist nur nichts auf
 * sie), damit sie vor dem Umlegen live geprüft und gezählt werden können (Schritt 7). Rückweg: aus + Deploy.
 */
/**
 * Push-Mitteilungen der App (Plan docs/plan-app-2026-11-25.md, Schritt 5, P3)? Aus: /api/app/push-geraet*,
 * /api/konto/push-geraet und PATCH /api/konto/merkliste/[id] antworten 404, Abmelden und Auskunft lesen push_geraete
 * und geplant_am nicht, die Seite „Mitteilungen“, der Kasten „Wochenend-Tipps aufs Handy?“ und das Fenster „Wann willst
 * du hin?“ erscheinen nicht, lib/app.ts fasst Push nicht an. An erst, wenn database/push_2026-12-15.sql und
 * database/einwilligungstexte_2026-12-15.sql gelaufen sind. Echte Mitteilungen verschickt der Job erst mit der
 * GitHub-Variable PUSH_AKTIV = 1.
 */
export const APP_PUSH = true; // an seit 16.12.2026 (Plan App Schritt 5, Schritt 4 der Push-Anleitung); Versand weiter nur mit PUSH_AKTIV = 1

// Rundgang durch die App beim ersten Kaltstart und aus dem Profil (Plan App-Erlebnis 2f, R7). Aus: kein Rundgang, kein
// Punkt im Profil, Konto-Hinweis wie bisher direkt nach der Startanimation.
export const APP_RUNDGANG = true;

export const SITEMAP_AUFGETEILT = true; // an seit 13.12.2026 (Auftraggeber: „Ja, Schalter an“)

// Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, E16, 7b): zweigeteilte Seite /ausblick
// (Sprungleiste, Highlights auf dunkler Bühne, Liste), Startseiten-Box aus den Stadt-Highlights (E17). Aus: Ausblick wie bisher (ab heute, E2).
// Deploy mit Schalter aus, an nach der Abnahme (Plan Schritt 8): angeschaltet 19.12.2026 (Auftraggeber).
export const HIGHLIGHTS_AKTIV = true;

// Seitentitel der Eventseiten „Titel · Datum · Ort“ (Plan docs/plan-search-console-befunde-2026-12-29.md, Schritt 2,
// E3/E4, lib/event-titel.ts). Aus: bisheriger Titel (anzeigeTitel). Open Graph und Twitter behalten in beiden Fällen den
// kurzen Titel. Rückweg: aus + Deploy.
export const TITEL_VORLAGE_NEU = true;

// Sammelabschnitte für wiederkehrende Touren auf /kategorie/stadtfuehrung und Rückverweis auf deren Eventseiten
// (Teilplan docs/plan-sammelabschnitte-2027-01-01.md, lib/sammelabschnitte.ts). Geht mit an live (Teilplan 6, SA7).
// Aus: Kategorie- und Eventseite wie bisher. Rückweg: aus + Deploy.
export const SAMMELABSCHNITTE_AKTIV = true;

// Google-Fotos mit Markierung „lädt nicht mehr“ (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, S5): kein Bild
// auf der Website (Ersatz wie bei Orten ohne Bild), /ort-foto antwortet 404 ohne Google-Abruf. Fotos „nicht mehr unter
// den 10“ bleiben sichtbar (Übergangsfrist). Aus: Markierungen ändern nichts an der Anzeige. Rückweg: aus + Deploy.
export const FOTO_MARKIERUNG_AUSBLENDEN = true;

// /ort-foto merkt sich die Google-Bildadresse je Foto-Kennung statt je Foto-Name (Plan S5b): Ein neuer Name desselben
// Fotos kostet keinen Google-Abruf. Aus: Schlüssel wieder der Name. Rückweg: aus + Deploy.
export const FOTO_CACHE_JE_KENNUNG = true;
