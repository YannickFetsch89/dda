-- Ehrliches lastmod für die Sitemap (Plan docs/plan-sitemap-indexierung-2026-12-11.md, E8, F4, F5).
-- Im Supabase-SQL-Editor (Projekt dqckcszxoyaxiwwcgxxk) als Ganzes ausführen. Wiederholbar.
-- Darf VOR dem Website-Deploy laufen: Die Website liest die neuen Spalten erst mit dem Sitemap-Umbau.
--
-- Neue Spalte inhalt_geaendert_am in orte und events. Ein Trigger setzt sie nur, wenn sich etwas ändert, das auf der
-- Website zu sehen ist. Hintergrund: orte.aktualisiert_am springt bei JEDEM Update (Scores, Foto-Job-Markierungen,
-- Admin-Kennzeichen) – am 09.12.2026 trugen so 242 Restaurants ein neues Datum ohne sichtbare Änderung. events hat
-- bisher gar kein Änderungsdatum (Sitemap nutzt erstellt_am).
--
-- Was zählt als sichtbar:
--   orte:   die Spalten und extras-Schlüssel, die die Website lädt (web/lib/orte.ts SPALTEN und EXTRAS_FELDER,
--           web/lib/spielstaetten-daten.ts extras->spielstaette), OHNE Scores und Sortierung (qualitaets_score,
--           sortierung, extras.vorab_score, extras.club_score, extras.spielplatz.score, extras.weihnachtsmarkt.score),
--           OHNE google_place_id und google_primaertyp (nicht angezeigt) und OHNE die laufend schwankenden
--           Google-Bewertungszahlen (google_rating, google_bewertungen_anzahl).
--   events: was die Event-Seite zeigt oder ihre Erreichbarkeit ändert (Titel, Termin, Ort, Texte, Preis, Bild, Links,
--           abgesagt, abgelehnt, Reihe, Kategorie, Slug) – OHNE Redaktions-Flaggen (Tipp/Highlight/Top/nicht empfehlen),
--           Status- und Abgleichsfelder.
-- Spalten, die es (noch) nicht gibt, stören nicht: Verglichen wird über to_jsonb(NEW/OLD), ein fehlender Schlüssel
-- ist auf beiden Seiten NULL.
--
-- Erstbefüllung: erstellt_am (bei Orten bewusst nicht aktualisiert_am, das ist ja das aufgeblähte Datum). Ein zu altes
-- lastmod schadet nicht, ein zu neues verbraucht Googles Vertrauen in die Angabe.
-- Beim Befüllen von orte ist trg_orte_aktualisiert kurz abgeschaltet (in einer Transaktion), sonst bekäme jeder Ort
-- aktualisiert_am = jetzt.

BEGIN;

-- ── 1) Spalten ────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.orte   ADD COLUMN IF NOT EXISTS inhalt_geaendert_am TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS inhalt_geaendert_am TIMESTAMPTZ;

-- ── 2) Erstbefüllung (nur leere Werte, daher wiederholbar) ────────────────────────────────────────────────────────
ALTER TABLE public.orte DISABLE TRIGGER trg_orte_aktualisiert;
UPDATE public.orte   SET inhalt_geaendert_am = COALESCE(erstellt_am, now()) WHERE inhalt_geaendert_am IS NULL;
ALTER TABLE public.orte ENABLE TRIGGER trg_orte_aktualisiert;

UPDATE public.events SET inhalt_geaendert_am = COALESCE(erstellt_am, now()) WHERE inhalt_geaendert_am IS NULL;

ALTER TABLE public.orte   ALTER COLUMN inhalt_geaendert_am SET DEFAULT now();
ALTER TABLE public.events ALTER COLUMN inhalt_geaendert_am SET DEFAULT now();

-- ── 3) Hilfsfunktion: Score aus einem extras-Unterobjekt entfernen (nur bei JSON-Objekten) ─────────────────────────
CREATE OR REPLACE FUNCTION public.ohne_score(j JSONB)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN jsonb_typeof(j) = 'object' THEN j - 'score' ELSE j END;
$$;

-- ── 4) Trigger orte ───────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.orte_inhalt_geaendert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  -- Spalten (Liste wie web/lib/orte.ts SPALTEN, ohne Scores/Sortierung/Google-Kennungen und -Bewertungszahlen)
  spalten TEXT[] := ARRAY[
    'name', 'slug', 'typ', 'untertitel', 'beschreibung', 'highlight', 'adresse', 'stadtteil', 'latitude', 'longitude',
    'bild_url', 'bild_attribution', 'tags', 'preis_niveau', 'oeffnungszeiten', 'webseite', 'telefon', 'instagram',
    'aktiv', 'parent_id'
  ];
  -- extras-Schlüssel (Liste wie web/lib/orte.ts EXTRAS_FELDER plus spielstaette, ohne vorab_score, club_score,
  -- google_primaertyp; spielplatz und weihnachtsmarkt ohne ihren score)
  extras_felder TEXT[] := ARRAY[
    'google_foto', 'google_maps_url', 'kueche', 'highlight_gericht', 'reservierung_url', 'terrasse',
    'unterart', 'spezialitaeten', 'vibes', 'happy_hour', 'raucher', 'auch_restaurant', 'auch_kneipe',
    'biergarten', 'fleischlos', 'oeffnungszeiten_perioden', 'preis_pp', 'google_preisspanne',
    'club', 'auch_club', 'club_unterart', 'club_beschreibung', 'club_highlight', 'club_freigegeben', 'vorher_typ',
    'bild_fokus', 'foto_version', 'bild_link', 'kindercafe', 'ddd_wertung', 'bild_zweit', 'spielstaette'
  ];
  n JSONB;
  o JSONB;
  f TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.inhalt_geaendert_am := COALESCE(NEW.inhalt_geaendert_am, now());
    RETURN NEW;
  END IF;
  n := to_jsonb(NEW);
  o := to_jsonb(OLD);
  FOREACH f IN ARRAY spalten LOOP
    IF (n -> f) IS DISTINCT FROM (o -> f) THEN
      NEW.inhalt_geaendert_am := now();
      RETURN NEW;
    END IF;
  END LOOP;
  FOREACH f IN ARRAY extras_felder LOOP
    IF (n -> 'extras' -> f) IS DISTINCT FROM (o -> 'extras' -> f) THEN
      NEW.inhalt_geaendert_am := now();
      RETURN NEW;
    END IF;
  END LOOP;
  IF public.ohne_score(n -> 'extras' -> 'spielplatz') IS DISTINCT FROM public.ohne_score(o -> 'extras' -> 'spielplatz')
     OR public.ohne_score(n -> 'extras' -> 'weihnachtsmarkt') IS DISTINCT FROM public.ohne_score(o -> 'extras' -> 'weihnachtsmarkt') THEN
    NEW.inhalt_geaendert_am := now();
  END IF;
  -- Sonst bleibt der bisherige Wert (NEW enthält ihn schon)
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orte_inhalt_geaendert ON public.orte;
CREATE TRIGGER trg_orte_inhalt_geaendert
  BEFORE INSERT OR UPDATE ON public.orte
  FOR EACH ROW
  EXECUTE FUNCTION public.orte_inhalt_geaendert();

-- ── 5) Trigger events ─────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.events_inhalt_geaendert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  spalten TEXT[] := ARRAY[
    'titel', 'datum', 'datum_bis', 'uhrzeit', 'uhrzeit_hinweis', 'ort', 'adresse', 'ort_id', 'stadtteil',
    'kategorie', 'unterkategorie', 'beschreibung', 'preis', 'bild_url', 'quelle_name', 'quelle_url', 'ticket_url',
    'slug', 'abgesagt', 'abgelehnt', 'reihe_id'
  ];
  n JSONB;
  o JSONB;
  f TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.inhalt_geaendert_am := COALESCE(NEW.inhalt_geaendert_am, now());
    RETURN NEW;
  END IF;
  n := to_jsonb(NEW);
  o := to_jsonb(OLD);
  FOREACH f IN ARRAY spalten LOOP
    IF (n -> f) IS DISTINCT FROM (o -> f) THEN
      NEW.inhalt_geaendert_am := now();
      RETURN NEW;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_events_inhalt_geaendert ON public.events;
CREATE TRIGGER trg_events_inhalt_geaendert
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.events_inhalt_geaendert();

COMMIT;

-- PostgREST den neuen Aufbau mitteilen
NOTIFY pgrst, 'reload schema';

-- ── 6) Kontrolle (jede Zeile soll ok = true zeigen) ───────────────────────────────────────────────────────────────
SELECT 'orte.inhalt_geaendert_am vorhanden' AS pruefung,
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'orte' AND column_name = 'inhalt_geaendert_am') AS ok
UNION ALL
SELECT 'events.inhalt_geaendert_am vorhanden',
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'inhalt_geaendert_am')
UNION ALL
SELECT 'orte: keine leeren Werte', NOT EXISTS (SELECT 1 FROM public.orte WHERE inhalt_geaendert_am IS NULL)
UNION ALL
SELECT 'events: keine leeren Werte', NOT EXISTS (SELECT 1 FROM public.events WHERE inhalt_geaendert_am IS NULL)
UNION ALL
SELECT 'Trigger orte aktiv',
       EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_orte_inhalt_geaendert' AND NOT tgisinternal AND tgenabled = 'O')
UNION ALL
SELECT 'Trigger events aktiv',
       EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_events_inhalt_geaendert' AND NOT tgisinternal AND tgenabled = 'O')
UNION ALL
SELECT 'trg_orte_aktualisiert wieder aktiv',
       EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_orte_aktualisiert' AND tgenabled = 'O')
UNION ALL
SELECT 'orte: Befüllung hat aktualisiert_am nicht verändert (kein Ort mit aktualisiert_am in den letzten 2 Minuten)',
       NOT EXISTS (SELECT 1 FROM public.orte WHERE aktualisiert_am > now() - INTERVAL '2 minutes');
