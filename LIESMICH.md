# Zum Schwarzen Bären – Homepage

Statische Seite (HTML, CSS, JavaScript). Kein Build, keine Datenbank.
Code auf GitHub, Hosting auf Vercel, Admin-Seite mit Pages CMS.

## Aufbau

```
index.html            Seite
style.css             Gestaltung (Farben und Schriften oben als Variablen)
app.js                Logik (zufällige Anordnung, Detailansicht)
inhalt/projekte.json  alle Projekte
inhalt/kontakt.json   Name, Adresse, Mail
inhalt/danke.json     Partner & Unterstützer*innen (Seite «Danke»)
bilder/               Fotos, ein Ordner pro Projekt
.pages.yml            Einstellungen für die Admin-Seite (Pages CMS)
```

## Einrichten (einmalig)

1. **GitHub:** Neues Repository anlegen (z.B. `schwarzer-baeren-web`), diesen Ordner hochladen.
2. **Vercel:** Mit GitHub anmelden → «Add New Project» → Repository wählen.
   Framework: «Other», kein Build Command, Output Directory leer lassen → Deploy.
3. **Domain:** In Vercel unter Settings → Domains `zumschwarzenbaeren.ch` (Hauptdomain, mit www) hinzufügen.
   Vercel zeigt die DNS-Einträge an; diese bei cyon im DNS der Domain eintragen.
   `schwarzerbären.ch` und `schwarzerbaeren.com` in Vercel ebenfalls hinzufügen
   und auf `zumschwarzenbaeren.ch` umleiten. MX-Einträge (Mail) bei cyon nicht löschen.
4. **Admin-Seite:** Auf https://app.pagescms.org mit GitHub anmelden, Repository öffnen.
   Die Datei `.pages.yml` ist schon da, Projekte und Kontakt erscheinen direkt.
5. **Team einladen:** In Pages CMS unter «Collaborators» die Mailadressen eintragen.
   Das Team braucht dafür kein GitHub-Konto.

## Im Alltag

- Das Team bearbeitet Projekte auf app.pagescms.org → «Save».
- Pages CMS speichert auf GitHub, Vercel stellt die Seite nach ca. 1 Minute online.
- Reihenfolge der Projekte = Reihenfolge in der Liste.
- Text: Leerzeile = neuer Absatz. Zeile mit `## ` beginnen = Zwischentitel.
- Kein Titelbild = Platzhalter «Fotos folgen».
- Status «Aktuell» = schwebt auf der Startseite.
- Status «Archiv» = verschwindet von der Startseite, bleibt im Archiv sichtbar (Link «Archiv» oben rechts).
- Status «Entwurf» (intern: offline) = auf der öffentlichen Seite nicht sichtbar.
- Vorschau mit Entwürfen: `?vorschau` an die Adresse hängen, z.B. https://www.zumschwarzenbaeren.ch/?vorschau
  Der Link ist nirgends verlinkt. Wirklich geheim ist er nicht: Wer ihn kennt, sieht die Entwürfe.

- Bald-Seite: Im Admin unter Kontakt «Bald-Seite zeigen» einschalten = Besucher*innen sehen nur einen kurzen Gruss.
  Ausschalten, sobald die Seite öffentlich sein soll.
  Die künftige öffentliche Seite (ohne Entwürfe) sieht man vorher unter `?ansicht`.

## Clubkarte bestellen (Google Tabelle)

Auf der Projektseite «Clubkarte» gibt es ein Bestellformular. Es schreibt jede Bestellung direkt in die
Google-Tabelle «00 Interessenten Clubkarte» und vergibt dabei die nächste freie Kartennummer ab 100
(1–99 vergebt ihr persönlich). Die Person sieht ihre Nummer gleich nach dem Absenden.
Wer das Häkchen «Ich möchte auch den Newsletter» setzt, wird zusätzlich bei MailerLite angemeldet.

1. Tabelle öffnen → Erweiterungen → Apps Script → den ganzen Inhalt von `werkzeug/clubkarte-apps-script.gs`
   einfügen und speichern.
2. Bereitstellen → Neue Bereitstellung → Web-App · Ausführen als: Ich · Zugriff: Jeder → Bereitstellen,
   Berechtigungen erlauben.
3. Die Web-App-URL (…/exec) im Admin unter Kontakt bei «Clubkarte-Bestellformular» eintragen.
4. Unter `?vorschau` erscheint das Formular immer (ohne Adresse mit dem Hinweis «nicht verbunden»,
   mit Adresse kann man es dort schon ausprobieren; Testzeilen danach in der Tabelle löschen).
5. Öffentlich wird es erst mit eingetragener Adresse UND dem Häkchen «Clubkarte-Bestellformular öffentlich
   zeigen» (`clubkarte_formular_zeigen`). Der Satz im Datenschutz erscheint gleichzeitig.

Eine MailerLite-Formular-Adresse funktioniert weiterhin (dann ohne Kartennummer, Felder adresse, ort, betrag, bezahlung, nachricht).

## Lokal anschauen

Wegen der JSON-Dateien funktioniert Doppelklick auf `index.html` nicht mehr.
Stattdessen im Ordner im Terminal:

```
npx serve
```

und dann die angezeigte Adresse (z.B. http://localhost:3000) öffnen.
Oder in VS Code die Erweiterung «Live Server» nutzen.

## Einstellungen in app.js

```js
const ZUFALL = true;   // false = feste Positionen
const ABSTAND = 48;    // Mindestabstand zwischen Projekten in Pixel
```
