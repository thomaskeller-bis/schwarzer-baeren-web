# Homepage «Zum Schwarzen Bären»

Statische Seite (HTML/CSS/JS, kein Build). GitHub → Vercel (Deploy automatisch nach jedem Push, ca. 1 Min).
Inhalte werden auch über Pages CMS (app.pagescms.org) vom Team bearbeitet.

## Wo was liegt
- `inhalt/projekte.json` – alle Projekte unter dem Schlüssel `projekte` (Liste)
- `inhalt/kontakt.json` – Name, Untertitel, Hinweis, Adresse, Mail, Instagram, `bald` (true = nur Bald-Seite mit `bald_text`, ganze Seite unter `/?vorschau` mit Entwürfen, `/?ansicht` ohne Entwürfe)
- Instagram: `instagram` in `kontakt.json` = Profil-Link im Fuss, öffentlich nur mit `instagram_zeigen: true` (sonst nur in `?vorschau`/`?ansicht`). Pro Projekt: Feld `instagram` = Link zum Beitrag («Mehr dazu auf Instagram»).
- Laufschrift unter dem Namen: `laufschrift` in `kontakt.json` (z.B. «In Entstehung · Work in Progress»), öffentlich nur mit `laufschrift_zeigen: true`, sonst nur in `?vorschau`/`?ansicht`.
- `inhalt/programm.json` – Programm (Link «Programm» oben rechts, Seite `#programm`): Termine mit `wann` (Freitext), `wo` (Ort, z.B. «Stand Adväntsgass, Rheingasse» oder später «Zum Schwarzen Bären, Gaststube» / «Zum Schwarzen Bären, Sääli»), `bis` (ISO-Datum, danach rutscht der Termin nach unten unter «Vorbei»), `titel`, `info`, `projekt` (ID → Zeile verlinkt). Öffentlich (`zeigen: true`).
- `inhalt/presse.json` – Presse (Link «Presse» oben rechts, Seite `#presse`): `berichte` mit `datum`, `medium`, `titel`, `text` (optional), `link`; neueste zuerst. Öffentlich seit 27.11.2026 (`zeigen: true`).
- `inhalt/danke.json` – Seite «Netzwerk» (früher «Danke», Adresse bleibt #danke; Gruppen mit Einträgen)
- Netzwerk-Seiten `#netzwerk/<name>` (app.js `oeffneNetzwerkEintrag`): Klick auf einen Namen zeigt Rolle, Webseite und «Mitgewirkt bei» (Projekte wie im Archiv). Treffer automatisch über gleichen Namen oder gleiche Webseite in den Projekt-Listen, zusätzlich Feld `projekte` (IDs) pro Eintrag. Öffentlich seit 23.11.2026 (`seiten_zeigen: true` in danke.json; aus = Namen verlinken direkt auf die Webseite).
- Newsletter: `newsletter` in `kontakt.json` = Formular-Adresse von Mailchimp oder MailerLite. Seite `#newsletter` (Vorname, Name, Mail; MailerLite Gratis-Version ohne Double-Opt-in, dafür Willkommensmail per Automation), Link im Fuss erst sichtbar, wenn eingetragen (in `?vorschau`/`?ansicht` immer). Datenschutz-Absatz erscheint automatisch. Übertitel, Titel, Untertitel, Text und Bild der Seite: Felder `newsletter_*` in `kontakt.json`; die Seite ist gleich aufgebaut wie ein Projekt. Kachel auf der Startseite (Postkarte oder `newsletter_bild`): öffentlich nur mit `newsletter_kachel: true`, sonst nur in `?vorschau`/`?ansicht`.
- Clubkarte-Bestellung: `clubkarte_formular` in `kontakt.json` = Web-App-URL des Apps Scripts in der Google-Tabelle «00 Interessenten Clubkarte» (`werkzeug/clubkarte-apps-script.gs`: neue Zeile, Kartennummer ab 100, Antwort mit Nummer → Danke-Text «Deine Clubkarte hat die Nummer …»; danach Mail ab info@zumschwarzenbaeren.ch: bei «Rechnung» QR-Rechnung als PDF im Anhang und Ablage in BiS - BuHa / 00_Debitoren, bei «Bar» Mail zur Übergabe; Status in den Spalten «Mail an Gast» / «Rechnung (PDF)»; QR-Code wird im Skript selbst erzeugt (qrcode-generator, MIT), Test im Editor mit `testRechnung`; Änderungen am Skript wirken erst nach «Bereitstellungen verwalten → Neue Version»; Claude kann selbst einspielen: im eingebauten Browser (angemeldet als thomas.keller@baerimschafspelz.ch) Tabelle `docs.google.com/spreadsheets/d/14lQgfyCF8RtAOfHwf7o6tsRJwFYcMRQtzi14YfeBjxk` → Erweiterungen → Apps Script (Projekt «Clubkarte», ID `1T-KBbRtWkANKQ6vrZUh_ByzkKwYi0yaIM22wEzkyuxdrj6J-oVTU0ydJ`), Code per JavaScript `monaco.editor.getModels()[0]` durch den Stand aus dem Repo (raw.githubusercontent) ersetzen, «Projekt in Drive speichern», dann Bereitstellen → Bereitstellungen verwalten → Stift → Neue Version → Bereitstellen (URL bleibt); Menü «Clubkarte» in der Tabelle: Mail Karte liegt bereit (gelb, trägt bei Rechnung «Bezahlt … Überweisung» ein), Karte übergeben (grün, bei Bar «… bar»), Gültigkeit Guthaben 5 Jahre ab Kauf (Vorgabe Finium, Konstante `GUELTIG_JAHRE`, steht in allen Mails und auf der Rechnung; in gastronovi «Gültig bis» = Kaufdatum + 5 Jahre); Mail: Zahlung erhalten (Dank + «Karte in bis zu 3 Werktagen bereit», Konstante `WERKTAGE`, Spalte «Mail Zahlung erhalten»; dieselbe Mail schickt das Skript, wenn der Yardmaster `POST …/exec` mit `{k:<YARD_SCHLUESSEL>, aktion:'bezahlt', nummer}` aufruft (Schlüssel im JSON, `yardSchluessel`; `?k=` geht auch). Der Yardmaster kann das Skript über die Apps Script API selbst einspielen (Google-Cloud-Projekt «yardr-baer»), aber nur auf Auftrag von Thomas, vorher Sicherung, und jede Änderung kommt danach ins Repo. Abschalten: «Apps Script API» in «yardr-baer» deaktivieren. Version 11 (17.12.2026) = dieser Stand; Schlüssel als Skripteigenschaft YARD_SCHLUESSEL; nur Rechnung, nur einmal); Slack-Verkauf: Yardmaster ruft `{aktion:'rechnung', nummer, kopie}` auf → Skript liest die Zeile, erstellt die QR-Rechnung, legt sie in 00_Debitoren und schickt sie ab info@ an den Gast, Kopie an die meldende Person (seit 17.12.2026 kein Bar-Verkauf mehr unterwegs), Tabelle gestalten (Sicherungskopie, Spalten ordnen, Interessenten ins Blatt «Interessenten», 10 Leerzeilen über der Summenzeile, Blatt «Übersicht» mit Gegengeschäften = Schuld und offenen Zahlungen); Blatt mit den Karten heisst «Karten» (Formular schreibt dorthin, sonst erstes Blatt); Spalte «Gegenleistung» bei Gegengeschäften; MailerLite-Adresse ginge auch noch); Formular unter dem Text der Projektseite `#clubkarte` (app.js `clubkarteHtml`/`sendeClubkarte`), Felder anrede (Liebe/Lieber/Hallo, Spalte «Anrede», Gruss in allen Mails und auf der Rechnung), vorname, nachname, mail, mail2 (Wiederholung, muss gleich sein), telefon (freiwillig), adresse, ort, betrag, nachricht (LIESMICH.md). Öffentlich nur mit Adresse und `clubkarte_formular_zeigen: true`; in `?vorschau`/`?ansicht` immer (ohne Adresse mit «Noch nicht verbunden»). Texte `clubkarte_formular_titel/_text/_danke` (+ `_en`), Standard in `TEXTE`. Datenschutz-Satz folgt derselben Regel. Senden über `sendeMailerLite` (gemeinsam mit dem Newsletter). Platzhalter Betrag «ab CHF 200», freiwilliges Häkchen «Ich möchte auch den Newsletter» (nur wenn `newsletter` eingetragen; meldet zusätzlich beim Newsletter an). Bezahlung online nur per Rechnung (seit 15.12.2026: verstecktes Feld `bezahlung=Rechnung`, Hinweiszeile «Bezahlung» mit `ckRechnungText`; Bar gibt es nicht mehr (seit 17.12.2026 auch persönlich nur per Rechnung über Slack); die Bar-Texte `ckBar…`/`standOffen` sind noch im Code, aber ungenutzt). Darunter nur «Twint folgt bald» bzw. Twint-Link, sobald `zahlung_twint` eingetragen ist (app.js `clubkarteZahlungHtml`). Die Felder `zahlung_inhaber/_iban/_bank` werden nicht mehr angezeigt (Kontoangaben stehen auf der QR-Rechnung).
- `bilder/<projekt-id>/` – Fotos, ca. 1600 px lange Seite, JPG
- `.pages.yml` – Felder der Admin-Seite. Bei neuen Feldern in den JSON-Dateien hier ebenfalls ergänzen.
- `app.js`, `style.css`, `index.html` – Darstellung
- Teil-Links: `zumschwarzenbaeren.ch/<projekt-id>` (z.B. /tapas) zeigt in WhatsApp & Co. Titel, Untertitel und Titelbild des Projekts und leitet auf `/#<id>` weiter. Die Seite selbst zeigt beim offenen Projekt ebenfalls `/<id>` in der Adresszeile (app.js `route()`/`adresse()`), so kann man direkt aus dem Browser kopieren. Gemacht von `api/teilen.js` (Vercel-Funktion, liest projekte.json live) und der Weiterleitung in `vercel.json`. Entwürfe → Startseite.
- Nacht-Version (öffentlich): schwarz-weiss, auch Fotos. Standard ist immer Tag; nur über den Schalter oben rechts (halb gefüllter Kreis, Text «Nacht/Tag» nur als aria-label) (gilt bis der Tab zu ist), `?nacht` / `?tag` zum Testen. Code: Skript im `<head>` von `index.html`, Farben `:root.nacht` in `style.css`.
- Englisch (Vorschau, bis `englisch_zeigen` in kontakt.json an ist; war 21.–23.10.2026 kurz öffentlich): Schalter «EN/DE» vor dem Nacht-Symbol, Wahl in localStorage «sprache», `?lang=en` / `?lang=de` zum Testen. Jedes Textfeld kann `feld_en` haben (titel_en, text_en, bilder[].text_en, listen[].titel_en, eintraege[].rolle_en, medien[].titel_en, Programm/Presse/Danke/Kontakt ebenso); fehlt es, gilt Deutsch. Feste Texte der Seite im Objekt `TEXTE` in app.js, englisches Impressum in `oeffneImpressumEn()`. Neue deutsche Texte immer gleich mit `_en` ergänzen.
- Häute (PROTOTYP, nur `?vorschau`/`?ansicht`): Umschalter unten links «Haut: Standard · Kleister · Überrasch mich», zum Testen `?haut=kleister`. Klasse `haut-…` auf `<html>`, Stile am Schluss von `style.css`, app.js `gewaehlteHaut`. Öffentlich immer Standard.
- Nur Bilder (öffentlich seit 6.12.2026): Kamera-Symbol vor dem Nacht-Schalter, Startseite zeigt alle Fotos aller Projekte (auch Archiv), nochmals drücken = normal. «Wild» (gemischt) / «Aufgeräumt» (nach Fotograf:in, Übertitel «Fotos von: …»). Wer fotografiert hat: `foto_von` am Bild oder Projekt, Dateien `cl-…` = Claudia Link, sonst «Sonstige». `?bilder` zum Testen. app.js `bauFotoWand`/`zeigeStartseite`, Klasse `nur-bilder`.
- Hütte (öffentlich seit 7.12.2026): Haus-Symbol (nach Zeichnung der Hütte) vor der Kamera, Startseite als Plakatwand wie an der Hütte der Adväntsgass: Fotos (alle, ausser Adväntsgass: zufällige Hälfte, `HUETTE_ANTEIL` in app.js) und Textkacheln im Format A4 hoch (pro Projekt das erste Blatt mit Titel und höchstens ein weiteres, nur längere Texte, Absätze zu Blöcken zusammengefasst, Schrift passt sich an), fette Grossbuchstaben im Blocksatz, Projektname oben auf jedem Blatt, alles weiss, Kacheln ohne Abstand dazwischen (seit 9.12.2026); Spalten werden in app.js selbst gefüllt, damit nie zwei Blätter über-/untereinander oder nebeneinander stehen (sonst kommt zuerst ein weiteres Foto, auch aus der übrigen Adväntsgass-Hälfte). Braucht `bilder/masse.json` (Seitenverhältnisse): nach neuen Fotos `python3 werkzeug/masse.py` (fehlende gelten als 2:3 hoch). Fusszeile mit Projekt/Legende. Schliesst «Nur Bilder» aus. `?huette` zum Testen. app.js `bauHuette`, Klasse `huette`.
- Weihnachtsanstrich: Felder `festtage_*` in `kontakt.json` (Laufschrift, Gruss unten statt `hinweis`, leiser Schnee als Canvas `.schnee`). Öffentlich nur mit `festtage_zeigen: true`, in `?vorschau`/`?ansicht` immer, endet automatisch nach `festtage_bis` (2027-01-06). Öffentlich seit 24.12.2026. `?festtage` / `?ohnefesttage` zum Testen. app.js `festtage`/`starteSchnee`. Nächstes Jahr: Datum und Texte anpassen, Schalter an.
- Memory: `/memory/` (nicht verlinkt, noindex), Memory mit allen öffentlichen Fotos aus projekte.json, 6/8/12 Paare. Geheimes Symbol (zwei Karten) im Kopf erscheint nur, wenn Nacht UND Kamera an sind (CSS `:root.nacht.nur-bilder .memory-knopf`). Übernimmt die Nacht-Version.
- `firma/index.html` – einfache Firmenseite Bär im Schafspelz GmbH (Inhalt direkt im HTML). `vercel.json` leitet baerimschafspelz.ch auf /firma/ weiter.

## Projekt-Felder
`status` (aktuell | archiv | offline = Entwurf, nur sichtbar unter `/?vorschau`), `titel`, `nummer` (fest, bleibt auch im Archiv; leer = nächste freie),
`kachel` (Grösse der Kachel auf der Startseite, Faktor, leer = 1), `cover`, `video` (optional MP4, ersetzt das Titelbild, läuft stumm in Schleife; cover = Vorschaubild; vorher mit ffmpeg auf ca. 720 px verkleinern; längere GIFs als MP4 einbinden, kurze GIFs mit wenigen Bildern direkt als .gif (app.js `videoHtml` zeigt sie als Bild, bei «weniger Bewegung» das Titelbild); `video_entwurf: true` = Video nur in ?vorschau/?ansicht, öffentlich das Titelbild; Clubkarte hat seit 24.12.2026 `baer-sessel.gif` (Bärensessel in vier Farben), öffentlich seit 24.12.2026; `video.mp4` = erste Variante mit drehender Karte), `untertitel`, `text` (Leerzeile = Absatz, «## » = Zwischentitel, `[Text](https://…)` = Link, `[Text](mailto:…)` = Mail-Link, `[Text](#projekt-id)` = Link auf ein anderes Projekt), `instagram`,
`medien` [{titel, link}] (Spotify- oder YouTube-Links, Player laden erst nach Klick auf den Play-Knopf; Hinweis steht im Datenschutz),
`bilder` [{bild, text, kapitel, stichworte, entwurf}] (entwurf = Foto nur in ?vorschau), `kapitel` [{id, titel, text}] + `kapitel_zeigen` (Fotos nach Kapiteln mit Zwischentitel, darüber Filter «Alle · Kapitel» und Stichwort-Knöpfe; öffentlich erst mit kapitel_zeigen, in ?vorschau immer; app.js `kapitelHtml`/`filterAnbinden`), `listen` [{titel, eintraege: [{name, rolle, link}]}], `id` (Adresse #id),
`text_entwurf` (+ `_en`): geänderter Projekttext als Entwurf, ersetzt `text` nur in `?vorschau`/`?ansicht` (Clubkarte: öffentlich zusammen mit dem Formular). Freigabe = Entwurf nach `text` kopieren und `text_entwurf` leeren. Zeile `[formular]` im Text = Platz des Clubkarte-Formulars (app.js `projektText`/`textMitFormular`).

## Arbeitsweise
- Immer zuerst `git pull`, weil das Team parallel im CMS speichert.
- Bestehende Nummern nie ändern.
- Ton: Deutsch (Schweiz, «ss» statt «ß»), schlicht, bescheiden, prozesshaft. Keine Werbesprache.
- Gestaltung bewusst zurückhaltend: weiss, eine Schrift: Schibsted Grotesk 400/500 (lokal in `schrift/`; 700 nur für die Plakate im Hütten-Modus), keine Mono-Grossbuchstaben, keine externen Dienste.
- Nach Änderungen kurz lokal prüfen (`python3 -m http.server`) und dann committen + pushen.
- Commit-Nachrichten auf Deutsch, kurz.

## Textredaktion (Ablauf mit Christoph)
1. Neues Projekt zuerst als Entwurf anlegen (Status offline), Vorschau unter `/?vorschau`.
2. Texte als Word-Datei (.docx) ausgeben, gegliedert wie im CMS: Titel, Untertitel, Text, Listen («Name – Rolle · Link»), Bildlegenden.
3. Christoph korrigiert im Korrekturmodus und kommentiert offene Fragen.
4. Die korrigierte .docx übernehmen: Änderungen einsetzen, offensichtliche Tippfehler korrigieren, Kommentare als offene Punkte auflisten statt raten.
- Ansprache auf der Seite: Ihr-Form. Netzwerk-Seite: Name = Betrieb (nur ohne Betrieb Personenname), Rolle in Stichworten, Ansprechpersonen am Schluss «mit Vorname».

## Instagram-Pakete: /media/
`media/index.html` baut für jedes Projekt automatisch ein Paket aus `inhalt/projekte.json`: Titelkachel (Canvas, 1080×1350), Video (`video_instagram` falls vorhanden, sonst `video`), alle Fotos auf 4:5 zugeschnitten, Textvorschlag mit Kopierknopf. Nicht verlinkt, noindex. Entwürfe nur mit `/media/?vorschau`.
Nach dem Posten den Link zum Beitrag im Feld `instagram` des Projekts eintragen.

## Freigabe-Ablauf (gilt für alle Anfragen)
- Anfragen dürfen alle im Team stellen (Christoph, Nora, Valentin, Thomas). Entscheiden und freigeben tut **nur Thomas**.
- Neues und grössere Änderungen zuerst als Entwurf bauen, sichtbar nur unter `https://www.zumschwarzenbaeren.ch/?vorschau`:
  - neues Projekt: `status: offline`
  - neues Foto in bestehendem Projekt: `entwurf: true` am Bild
  - neue Funktion: hinter einem Schalter (`…_zeigen`) oder nur bei `VORSCHAU` aktiv
- Kleine Korrekturen, die Thomas ausdrücklich so bestellt (Tippfehler, Satz streichen, Legende ändern), direkt online.
- Nach jeder Änderung: lokal prüfen, committen, pushen, dann den Link schicken (Vorschau-Link bei Entwürfen, sonst direkter Projekt-Link `zumschwarzenbaeren.ch/<id>`), mit kurzer Liste, was geändert wurde.
- Freigabe durch Thomas = Entwurfsmarkierung entfernen (`status: aktuell`, `entwurf` weg, Schalter an).
- Commits mit `git -c user.name="Thomas Keller" -c user.email="thomaskeller-bis@users.noreply.github.com"`, vorher immer `git pull --rebase`.

## Fotos
- Personen gut erkennbar → erst nach Einverständnis öffentlich. Im Zweifel `entwurf: true` und bei Thomas nachfragen.
- Keine Bilder aus dem Internet ohne Rechte. Presseartikel nie kopieren (Text gehört der Zeitung): nur Titel, Lead oder ein, zwei kurze Zitate mit Quelle und Link.
- Aufbereiten: EXIF-Drehung anwenden, längste Seite 1600 px, JPG Qualität ca. 84, progressive. Hochformat bevorzugt (2:3); Querformat bei Bedarf auf 2:3 zuschneiden, wichtiger Bildteil bleibt drin.
- Dateinamen fortlaufend im Projektordner (z.B. `bilder/advaentsgass/cl-28.jpg`), bestehende Dateien nicht umbenennen.
- Nach neuen Fotos `python3 werkzeug/masse.py` laufen lassen (für die Hütten-Ansicht).
- Bildlegenden kurz, sachlich, immer auch `text_en`. Bei Gerichten die Bestandteile wie auf der Karte.
- Bildnummern auf der Seite (z.B. «02–14») = Projektnummer–Position. Sie rücken nach, wenn ein Bild entfernt wird. Wenn Thomas «02–14 wegnehmen» schreibt, ist die aktuelle Position auf der Live-Seite gemeint (Index 13 in `bilder`).
- Kapitel/Stichworte (siehe Projekt-Felder): Reihenfolge der Stichwort-Knöpfe über Projekt-Feld `stichworte` (Adväntsgass: Gerichte zuerst). Fotos der Adväntsgass nur von Claudia Link (einheitliche Bildsprache).

## Nummerierung der Projekte
- `nummer` ist fest und wird nie geändert, auch nicht im Archiv. Neue Projekte bekommen die nächste freie Nummer (Stand Dez. 2026: 01 Team, 02 Adväntsgass, 03 Clubkarte, 04 Eröffnungsplakat (am 7.12.2026 aus der Vorschau entfernt, Eintrag in der Git-Geschichte, Bilder bleiben in `bilder/eroeffnung/`, Nummer bleibt reserviert), 05 Tapas (Archiv), 06 Mieterapéro (Archiv), 07 Prozess, 08 Gastronomie → nächste: 09).
- Reihenfolge in `projekte.json` = Reihenfolge auf dem Handy. Auf dem Computer werden die Kacheln zufällig verteilt (werden bei Platzmangel automatisch kleiner).

## Sprache und Begriffe
- Schweizer Hochdeutsch, «ss», Ihr-Form (Ausnahme: Clubkarte-Text spricht mit «du»). Keine Werbesprache.
- Schreibweisen: «Zum Schwarzen Bären» (Lokal), «der Bär» im Text, «Adväntsgass», «FOODTURE BÄREN», «8Bar», «Zum Schmalen Wurf», «Bärmut» (nicht Bärmuth), «Gaststube» und «Sääli» für die Räume im Bären, «Lenard» (Lenny) Schroeder.
- BaselCircular und andere Geldgeber: immer «unterstützt», nie «fördert/gefördert» (Vorgabe von Wanda).
- Thomas Keller steht bewusst in keiner Partner- oder Mitwirkendenliste.
- Englische Fassung (`_en`) bei jedem neuen Text gleich mitliefern.

## Gestaltung
- Weiss, Schibsted Grotesk, dünne Linien, keine Effekte. Nacht-Version schwarz-weiss (Fotos grau).
- Newsletter = schwarzer Punkt auf der Startseite. Der Bären-Sticker (`bilder/newsletter/baer-sticker.png`, Stil `.sticker-kachel`) ist vorbereitet, aber nicht aktiv.
- Kachelgrössen pro Projekt über `kachel` (Clubkarte 0.65, Prozess 0.85).
- Bildlegenden brechen um statt breiter als das Bild zu werden.

## Prüfen vor dem Push
- `node --check app.js`, `.pages.yml` mit YAML-Parser laden.
- Playwright mit `chromium.launch({executablePath:'/opt/pw-browsers/chromium'})`, lokal `python3 -m http.server 8765`; Desktop (1400 px) und Handy (390 px) ansehen, `document.documentElement.scrollWidth` darf auf dem Handy nicht grösser als 390 sein.

## Weitere Seiten im Repo
- `firma/` = baerimschafspelz.ch (Impressum/Datenschutz über `#impressum`, Seite passt auf einen Bildschirm).
- `entwurf/welten/` = alter Entwurf, nicht verlinkt.
- `media/` = Instagram-Pakete (siehe unten).
- Statistik: Vercel Web Analytics ist nicht aktiv. Falls eingeschaltet: Satz im Datenschutz (DE/EN) ergänzen.

## Offene Punkte (Stand 4.12.2026)
- Englische Version öffentlich schalten? (`englisch_zeigen`, Übersetzungen der neuen Texte prüfen)
- Webseiten fehlen noch für: Getränkekollektiv, PomPom Basel, Elena Palumbo.
- Schreibweise Stephan/Stefan Schmidlin klären.
- BaselCircular-Logo auf der Adväntsgass-Seite (Fördervereinbarung verlangt Logo).
- Adväntsgass seit 24.12.2026 im Archiv, in Projekt 08 als Abschnitt aufgenommen (Titelbild 08 = Waffel cl-23).
- Kapitel «Betrieb» der Adväntsgass: Fotos von Claudia Link folgen.
- BaZ-Artikel: Geschenk-Link oder Erlaubnis für PDF bei der Redaktion.
- Clubkarte: Formular und Text «So bekommst du sie» öffentlich seit 18.12.2026 (Freigabe Thomas, `clubkarte_formular_zeigen: true`, Entwurfstext nach `text` übernommen). Kontoangaben/Twint fehlen noch. Tabelle, Slack-Kanal «clubkarte» (Karten 1–99) und Kontrolle: Yardmaster.
