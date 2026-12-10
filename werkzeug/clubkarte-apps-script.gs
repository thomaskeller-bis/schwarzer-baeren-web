/**
 * Clubkarte-Bestellungen von zumschwarzenbaeren.ch direkt in die Google-Tabelle
 * «00 Interessenten Clubkarte» (BiS - Team Ablage › 02 Projekte & Events › 03 Clubkarte).
 *
 * Einrichten (einmal, ca. 5 Minuten):
 * 1. Die Tabelle öffnen → Erweiterungen → Apps Script.
 * 2. Alles im Editor löschen, diesen ganzen Text einfügen, speichern (Disketten-Symbol).
 * 3. Oben rechts «Bereitstellen» → «Neue Bereitstellung» → Zahnrad → «Web-App».
 *    Beschreibung: Clubkarte · Ausführen als: Ich · Zugriff: Jeder → «Bereitstellen».
 *    Google fragt nach Berechtigungen → Konto wählen → «Erweitert» → «Weiter zu … (unsicher)» → «Zulassen».
 * 4. Die «Web-App-URL» (endet auf /exec) kopieren und im CMS unter Kontakt → Clubkarte-Formular eintragen
 *    (oder Claude schicken).
 *
 * Was passiert bei einer Bestellung:
 * - Erste freie Zeile unter dem letzten Eintrag (vorbereitete leere Zeilen werden benutzt,
 *   die Summenzeile bleibt unten).
 * - Kartennummer: nächste freie Nummer ab 100 (1–99 vergebt ihr persönlich).
 * - Quelle «online», Datum, Adresse, Ort, Betrag, Bezahlung (Rechnung/Bar), Nachricht, Newsletter ja/nein.
 * - Fehlende Spalten werden rechts angehängt; die Reihenfolge der Spalten darf man ändern
 *   (gefunden wird über die Überschrift).
 * - Antwort an die Webseite: die Kartennummer, die der Person gleich angezeigt wird.
 *
 * Später ändern: Code hier anpassen, speichern, dann «Bereitstellen» → «Bereitstellungen verwalten»
 * → Stift → Version «Neue Version» → «Bereitstellen». Die URL bleibt gleich.
 */

const ERSTE_ONLINE_NUMMER = 100;
const BESTAETIGUNG_SENDEN = false;   // true = die Person bekommt eine Mail mit ihrer Kartennummer (Absender: dieses Google-Konto)
const ANTWORT_AN = 'info@zumschwarzenbaeren.ch';
const BLATT = '';                     // leer = erstes Blatt der Tabelle

// Überschriften in der Tabelle (so wie sie dort stehen)
const SP = {
  nummer: 'Kartennummer', name: 'Name', vorname: 'Vorname', mail: 'Mailadresse', telefon: 'Telefonnummer',
  adresse: 'Adresse', ort: 'PLZ/Ort', betrag: 'Betrag (CHF)', anzahl: 'Anzahl Karten/Personen',
  notiz: 'Notiz', quelle: 'Quelle', datum: 'Bestellt am', newsletter: 'Newsletter', bezahlung: 'Bezahlung'
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = lesen(e);
    if (d.website) return antwort({ ok: true });                       // Spam-Falle
    const fehler = pruefen(d);
    if (fehler) return antwort({ ok: false, fehler });

    const blatt = BLATT ? SpreadsheetApp.getActive().getSheetByName(BLATT) : SpreadsheetApp.getActive().getSheets()[0];
    const kopf = kopfzeile(blatt);
    const spalten = spaltenSicherstellen(blatt, kopf);
    const nummer = naechsteNummer(blatt, kopf.zeile, spalten[SP.nummer]);
    const zeile = neueZeile(blatt, kopf.zeile, spalten[SP.mail]);

    const werte = {
      [SP.nummer]: nummer, [SP.name]: d.nachname, [SP.vorname]: d.vorname, [SP.mail]: d.mail, [SP.telefon]: d.telefon,
      [SP.adresse]: d.adresse, [SP.ort]: d.ort, [SP.betrag]: Number(d.betrag), [SP.anzahl]: 1,
      [SP.notiz]: d.nachricht || '', [SP.quelle]: 'online',
      [SP.datum]: Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH:mm'),
      [SP.newsletter]: d.newsletter ? 'ja' : 'nein',
      [SP.bezahlung]: d.bezahlung
    };
    Object.keys(werte).forEach((k) => blatt.getRange(zeile, spalten[k]).setValue(werte[k]));
    SpreadsheetApp.flush();

    if (BESTAETIGUNG_SENDEN) bestaetigen(d, nummer);
    return antwort({ ok: true, nummer });
  } catch (err) {
    return antwort({ ok: false, fehler: 'intern' });
  } finally {
    lock.releaseLock();
  }
}

/* Test im Browser: die /exec-Adresse öffnen → «Clubkarte bereit» */
function doGet() {
  return ContentService.createTextOutput('Clubkarte bereit');
}

function lesen(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) { d = e.parameter || {}; }
  const t = (v) => String(v == null ? '' : v).trim().slice(0, 500);
  return {
    vorname: t(d.vorname), nachname: t(d.nachname), mail: t(d.mail).toLowerCase(), telefon: t(d.telefon),
    adresse: t(d.adresse), ort: t(d.ort), betrag: t(d.betrag), nachricht: t(d.nachricht),
    bezahlung: t(d.bezahlung) === 'Bar' ? 'Bar' : 'Rechnung',
    newsletter: !!d.newsletter, website: t(d.website)
  };
}

function pruefen(d) {
  if (!d.vorname || !d.nachname || !d.adresse || !d.ort) return 'angaben';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.mail)) return 'mail';
  if (!(Number(d.betrag) >= 200)) return 'betrag';
  return '';
}

function kopfzeile(blatt) {
  const bereich = blatt.getRange(1, 1, Math.min(5, blatt.getMaxRows()), blatt.getLastColumn() || 1).getValues();
  for (let i = 0; i < bereich.length; i++) {
    if (bereich[i].some((v) => String(v).trim() === SP.mail || String(v).trim() === SP.name)) return { zeile: i + 1 };
  }
  return { zeile: 1 };
}

/* Spalte → Nummer; fehlende Überschriften rechts anhängen */
function spaltenSicherstellen(blatt, kopf) {
  const n = Math.max(blatt.getLastColumn(), 1);
  const titel = blatt.getRange(kopf.zeile, 1, 1, n).getValues()[0].map((v) => String(v).trim());
  const s = {};
  Object.values(SP).forEach((name) => {
    let i = titel.indexOf(name);
    if (i < 0) {
      titel.push(name);
      i = titel.length - 1;
      blatt.getRange(kopf.zeile, i + 1).setValue(name).setFontWeight('bold');
    }
    s[name] = i + 1;
  });
  return s;
}

function naechsteNummer(blatt, kopfZeile, spalte) {
  const letzte = blatt.getLastRow();
  if (letzte <= kopfZeile) return ERSTE_ONLINE_NUMMER;
  const werte = blatt.getRange(kopfZeile + 1, spalte, letzte - kopfZeile, 1).getValues()
    .map((r) => parseInt(r[0], 10)).filter((x) => !isNaN(x) && x >= ERSTE_ONLINE_NUMMER);
  return werte.length ? Math.max.apply(null, werte) + 1 : ERSTE_ONLINE_NUMMER;
}

/* Zeile direkt unter dem letzten Eintrag mit Mailadresse: ist sie leer (vorbereitete Tabellenzeile),
   wird sie benutzt; sonst (z.B. Summenzeile) wird eine neue Zeile davor eingefügt */
function neueZeile(blatt, kopfZeile, mailSpalte) {
  const letzte = blatt.getLastRow();
  let ziel = kopfZeile;
  if (letzte > kopfZeile) {
    const mails = blatt.getRange(kopfZeile + 1, mailSpalte, letzte - kopfZeile, 1).getValues();
    for (let i = mails.length - 1; i >= 0; i--) if (String(mails[i][0]).trim()) { ziel = kopfZeile + 1 + i; break; }
  }
  const naechste = ziel + 1;
  if (naechste > letzte) return naechste;
  const breite = Math.max(blatt.getLastColumn(), 1);
  const leer = blatt.getRange(naechste, 1, 1, breite).getValues()[0].every((v) => String(v).trim() === '');
  if (!leer) blatt.insertRowAfter(ziel);
  return naechste;
}

function bestaetigen(d, nummer) {
  const text = `Hallo ${d.vorname}

Danke für deine Bestellung! Deine Clubkarte hat die Nummer ${nummer}, aufgeladen werden CHF ${d.betrag}.

Bezahlen kannst du per Überweisung oder Twint, mit dem Vermerk «Clubkarte ${nummer}» und deinem Namen. Lieber bar? Antworte einfach auf diese Mail, wir treffen dich gerne. Die Karte holst du bei uns ab, oder wir bringen sie dir bei Gelegenheit vorbei.

Wir zählen auf dich. Und du kannst auf uns zählen.

Zum Schwarzen Bären
Rheingasse 17, Basel
https://www.zumschwarzenbaeren.ch/clubkarte`;
  MailApp.sendEmail({ to: d.mail, subject: `Deine Clubkarte Nr. ${nummer}`, body: text, replyTo: ANTWORT_AN, name: 'Zum Schwarzen Bären' });
}

function antwort(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
