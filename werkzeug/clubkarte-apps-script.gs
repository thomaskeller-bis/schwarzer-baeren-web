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
 * - Kartennummer: kleinste freie Nummer von 100 bis 169 (feste Bereiche seit 21.12.2026:
 *   1–99 persönlich, 100–169 online, 170–200 Gegengeschäft von Hand, Bezahlung «Gegengeschäft»,
 *   ohne Mail/Rechnung). Ist 100–169 voll, nimmt das Skript die kleinste freie Nummer ab 201
 *   (keine gedruckte Karte, in der Tabelle rot) statt die Bestellung abzulehnen.
 * - Quelle «online», Datum, Adresse, Ort, Betrag, Bezahlung (Rechnung/Bar), Nachricht, Newsletter ja/nein.
 * - Fehlende Spalten werden rechts angehängt; die Reihenfolge der Spalten darf man ändern
 *   (gefunden wird über die Überschrift).
 * - Antwort an die Webseite: die Kartennummer, die der Person gleich angezeigt wird.
 * - Danach (wenn MAILS_SENDEN = true) je nach Wahl «Bezahlung»:
 *   Rechnung → QR-Rechnung als PDF erstellen, in 00_Debitoren ablegen, per Mail an die Person.
 *   Bar      → Mail mit Dank und der Frage, wo wir uns für die Übergabe treffen.
 *   Absender ist info@zumschwarzenbaeren.ch («Senden als» muss im Gmail dieses Kontos eingerichtet sein).
 *   Ergebnis in den Spalten «Mail an Gast» und «Rechnung (PDF)».
 *
 * Karte liegt bereit (nach Zahlungseingang): in der Tabelle die Zeile(n) markieren →
 *   Menü «Clubkarte» → «Mail: Karte liegt bereit». Nach einer Rückfrage geht die Mail raus,
 *   das Datum steht danach in der Spalte «Mail Karte bereit». (Menü erscheint nach dem Neuladen der Tabelle.)
 * Karte übergeben: Zeile(n) markieren → «Clubkarte» → «Karte übergeben (heute)» → Datum in «Übergeben am».
 * Farben und Layout macht der Yardmaster direkt in der Tabelle («Tabelle gestalten» ist nicht mehr im Menü).
 *
 * gastronovi-Import: «Clubkarte» → «gastronovi: Datei Kunden» bzw. «… Datei Karten» lädt den Inhalt der
 *   Blätter «Upload Kunden» / «Upload Karten» als Datei mit Tabulatoren herunter (ohne Kopfzeile, schreibt nichts).
 * Spalten Y–AD im Blatt «Karten» sind Formeln mit Kopf in Zeile 3 (Skript lässt sie in Ruhe): Y Schlüssel,
 *   Z K-Nummer, AA Gültig bis, AB Import-Lauf (Datum, von Hand nach dem Import), AC In gastronovi bestätigt,
 *   AD Status (1 Offen … 4 Abgeschlossen).
 *
 * Bremse: mehr als 3 Bestellungen pro Mailadresse und Tag oder mehr als 30 pro Tag → Zeile wird
 *   geschrieben, aber keine Mail/Rechnung («Mail an Gast: NICHT GESENDET …»). Grenzen oben anpassbar.
 *
 * Testen ohne Bestellung: im Editor oben die Funktion «testRechnung» wählen → «Ausführen».
 * Sie schickt eine Muster-Rechnung (Anna Muster, Nr. 999) an dein eigenes Postfach
 * und legt nichts ab. Beim ersten Mal fragt Google nach den neuen Berechtigungen (Gmail, Drive).
 *
 * Später ändern: Code hier anpassen, speichern, dann «Bereitstellen» → «Bereitstellungen verwalten»
 * → Stift → Version «Neue Version» → «Bereitstellen». Die URL bleibt gleich.
 */

const ERSTE_ONLINE_NUMMER = 100;
const LETZTE_ONLINE_NUMMER = 169;   // 170–200 sind für Gegengeschäfte
const MAILS_SENDEN = true;           // false = nur Tabelle, keine Mails/Rechnungen
const ABSENDER = 'info@zumschwarzenbaeren.ch';   // «Senden als» im Gmail dieses Kontos
const ABSENDER_NAME = 'Zum Schwarzen Bären';
const KOPIE_AN = '';                 // z.B. 'info@zumschwarzenbaeren.ch' = Blindkopie jeder Mail; leer = keine
const DEBITOREN_ORDNER = '1_kJy078ZeH-MgkjCXcsLJJXTYyAwTtJN';   // BiS - BuHa / 00_Debitoren
const STAND_BIS = '2026-12-23';      // bis und mit diesem Tag: Hinweis auf den Stand an der Adväntsgass (Mail bei Bar)
// Wo die Karte abgeholt werden kann (Mail «Karte liegt bereit»). Bis STAND_BIS gilt der Stand, danach ABHOLORT_SPAETER.
const ABHOLORT_STAND = 'an unserem Stand an der Adväntsgass, direkt vor dem Bären an der Rheingasse 17 (bis 23. Dezember)';
const ABHOLORT_SPAETER = 'bei uns';
// Hinweis, ab wann die Karte benutzt werden kann (in allen Mails und auf der Rechnung). Nach der Eröffnung anpassen oder leeren.
const HINWEIS_OFFEN = 'Benutzen kannst du die Karte, sobald wir im Bären offen haben, hoffentlich sehr bald Anfang 2027.';
const ZAHLUNGSFRIST_TAGE = 30;
// Bremse gegen Massenbestellungen: darüber wird die Bestellung nur in die Tabelle geschrieben, ohne Mail/Rechnung
const MAX_PRO_MAIL_UND_TAG = 3;
const MAX_PRO_TAG = 30;

// Zahlungsempfänger auf der QR-Rechnung
const KONTO = {
  iban: 'CH5000770255940092001',
  name: 'Bär im Schafspelz GmbH', strasse: 'Sperrstrasse', nr: '91', plz: '4057', ort: 'Basel', land: 'CH'
};
const BLATT = 'Karten';               // Blatt mit den Karten (fehlt es, gilt das erste Blatt)
const INTERESSENTEN = 'Interessenten';  // Leute ohne Karte (von «Tabelle gestalten» verschoben)
const UEBERSICHT = 'Übersicht';         // Zahlen und Gegengeschäfte, rechnet automatisch
const LEERZEILEN = 10;                  // so viele leere Zeilen über der Summenzeile hält «Tabelle gestalten» frei

// Überschriften in der Tabelle (so wie sie dort stehen)
const SP = {
  nummer: 'Kartennummer', name: 'Name', vorname: 'Vorname', mail: 'Mailadresse', telefon: 'Telefonnummer',
  adresse: 'Adresse', ort: 'PLZ/Ort', betrag: 'Betrag (CHF)', anzahl: 'Anzahl Karten/Personen',
  notiz: 'Notiz', quelle: 'Quelle', datum: 'Bestellt am', newsletter: 'Newsletter', bezahlung: 'Bezahlung',
  anrede: 'Anrede', mailStatus: 'Mail an Gast', rechnung: 'Rechnung (PDF)', bereit: 'Mail Karte bereit', uebergeben: 'Übergeben am',
  bezahlt: 'Bezahlt (Datum, wie)', kasse: 'In Kasse erfasst (Datum, wer)', gegenleistung: 'Gegenleistung',
  zahlungMail: 'Mail Zahlung erhalten'
};

const WERKTAGE = 3;
const GUELTIG_JAHRE = 5;   // Guthaben verfällt nach … Jahren (Vorgabe Finium, 16.12.2026)
const GUELTIG = `Das Guthaben ist ${GUELTIG_JAHRE} Jahre ab Kauf gültig.`;   // «Deine Karte ist in bis zu … Werktagen abholbereit»

/* Reihenfolge der Spalten nach «Tabelle gestalten»: zuerst das Wichtige, rechts eingeklappt das Technische */
const REIHENFOLGE = [SP.nummer, SP.vorname, SP.name, SP.betrag, SP.bezahlung, SP.gegenleistung, SP.bezahlt, SP.kasse,
  SP.bereit, SP.uebergeben, SP.mail, SP.telefon, SP.quelle, SP.datum, SP.notiz];
const TECHNIK = [SP.anzahl, SP.anrede, SP.adresse, SP.ort, SP.newsletter, SP.mailStatus, SP.rechnung, SP.zahlungMail];

function kartenBlatt() {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(BLATT) || ss.getSheets()[0];
}

/* Menüpunkte arbeiten nur im Blatt «Karten» */
function imKartenBlatt() {
  const blatt = kartenBlatt();
  if (SpreadsheetApp.getActiveSheet().getSheetId() !== blatt.getSheetId()) {
    SpreadsheetApp.getUi().alert('Bitte im Blatt «' + blatt.getName() + '» die Zeile(n) markieren.');
    return null;
  }
  return blatt;
}

function doPost(e) {
  if (yardSchluessel(e)) return yardAufruf(e);   // Aufruf des Yardmasters (Schlüssel in der Adresse oder im JSON als k)
  const lock = LockService.getScriptLock();
  let neu = null;
  try {
    lock.waitLock(20000);
    const d = lesen(e);
    if (d.website) return antwort({ ok: true });                       // Spam-Falle
    const fehler = pruefen(d);
    if (fehler) return antwort({ ok: false, fehler });

    const blatt = kartenBlatt();
    const kopf = kopfzeile(blatt);
    const spalten = spaltenSicherstellen(blatt, kopf);
    const nummer = naechsteNummer(blatt, kopf.zeile, spalten[SP.nummer]);
    const zeile = neueZeile(blatt, kopf.zeile, spalten[SP.mail]);

    const werte = {
      [SP.nummer]: nummer, [SP.anrede]: d.anrede, [SP.name]: d.nachname, [SP.vorname]: d.vorname, [SP.mail]: d.mail, [SP.telefon]: d.telefon,
      [SP.adresse]: d.adresse, [SP.ort]: d.ort, [SP.betrag]: Number(d.betrag), [SP.anzahl]: 1,
      [SP.notiz]: d.nachricht || '', [SP.quelle]: 'online',
      [SP.datum]: Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH:mm'),
      [SP.newsletter]: d.newsletter ? 'ja' : 'nein',
      [SP.bezahlung]: d.bezahlung
    };
    Object.keys(werte).forEach((k) => blatt.getRange(zeile, spalten[k]).setValue(werte[k]));
    SpreadsheetApp.flush();
    neu = { d, nummer, blatt, zeile, spalten, gebremst: bremse(d.mail) };
  } catch (err) {
    return antwort({ ok: false, fehler: 'intern' });
  } finally {
    lock.releaseLock();
  }

  /* Mail und Rechnung: Fehler hier verhindern die Bestellung nicht, sie stehen in «Mail an Gast» */
  if (MAILS_SENDEN) {
    const zelle = (k) => neu.blatt.getRange(neu.zeile, neu.spalten[k]);
    if (neu.gebremst) {
      zelle(SP.mailStatus).setValue('NICHT GESENDET: ' + neu.gebremst + ' (bitte prüfen)');
      return antwort({ ok: true, nummer: neu.nummer });
    }
    try {
      const r = versenden(neu.d, neu.nummer, true);
      if (r.datei) zelle(SP.rechnung).setValue(r.datei.getUrl());
      zelle(SP.mailStatus).setValue('gesendet ' + Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH:mm'));
    } catch (err) {
      zelle(SP.mailStatus).setValue('FEHLER: ' + String(err && err.message || err).slice(0, 200));
    }
  }
  return antwort({ ok: true, nummer: neu.nummer });
}

/* Menü «Clubkarte» in der Tabelle */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Clubkarte')
    .addItem('Mail: Zahlung erhalten', 'zahlungErhaltenMenue')
    .addItem('Mail: Karte liegt bereit', 'karteBereitMail')
    .addItem('Karte übergeben (heute)', 'karteUebergeben')
    .addSeparator()
    .addItem('gastronovi: Datei Kunden', 'gastronoviDateiKunden')
    .addItem('gastronovi: Datei Karten', 'gastronoviDateiKarten')
    /* «Tabelle gestalten» (tabelleGestalten) ist seit 21.12.2026 nicht mehr im Menü: sie ordnet die Spalten
       nach SP und schiebt dabei G «Buchung (Vorschlag)» ans Ende, nimmt als Breite die letzte Spalte (bis AD),
       leert und schreibt die Summenzeile neu und ersetzt alle bedingten Formatierungen. Das zerstört die
       Formelspalten Y–AD und die Gestaltung, die der Yardmaster direkt in der Tabelle macht. */
    .addToUi();
}

/* Dateien für den gastronovi-Import: Inhalt der Blätter «Upload Kunden» / «Upload Karten»
   (je eine FILTER-Formel in A1, ohne Kopfzeile) als Text mit Tabulatoren zum Herunterladen.
   Liest nur, schreibt nichts in die Tabelle und legt nichts in Drive ab. */
function gastronoviDateiKunden() { gastronoviDatei('Upload Kunden', 11, 'kunden', 'Kunden'); }
function gastronoviDateiKarten() { gastronoviDatei('Upload Karten', 4, 'karten', 'Kundenkarten'); }

function gastronoviDatei(blattName, breite, art, ort) {
  const ui = SpreadsheetApp.getUi();
  const blatt = SpreadsheetApp.getActive().getSheetByName(blattName);
  if (!blatt) { ui.alert('Clubkarte', 'Blatt «' + blattName + '» fehlt.', ui.ButtonSet.OK); return; }
  const n = blatt.getLastRow();
  const zeilen = n ? blatt.getRange(1, 1, n, breite).getDisplayValues()
    .map((r) => r.map((v) => String(v).replace(/[\t\r\n]+/g, ' ').trim()))
    /* leere Zeilen weg; FILTER ohne Treffer zeigt nur «#N/A» o.ä. in A1 */
    .filter((r) => r.some((v) => v !== '') && !(r[0].charAt(0) === '#' && r.slice(1).every((v) => v === ''))) : [];
  if (!zeilen.length) { ui.alert('Clubkarte', 'Nichts zu importieren.', ui.ButtonSet.OK); return; }
  const text = zeilen.map((r) => r.join('\t')).join('\r\n') + '\r\n';
  const datei = 'gastronovi-' + art + '-' + Utilities.formatDate(new Date(), 'Europe/Zurich', 'yyMMdd') + '.csv';
  /* Text als JSON ins Fenster; «<» maskiert, damit nichts das <script> beendet */
  const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
  const html = '<div style="font:14px Arial,sans-serif;line-height:1.5">' +
    '<p>' + zeilen.length + (zeilen.length === 1 ? ' Zeile' : ' Zeilen') + ' aus «' + blattName + '».</p>' +
    '<p><a id="dl" href="#" style="font-weight:bold">' + datei + ' herunterladen</a></p>' +
    '<p>In gastronovi unter ' + ort + ' importieren. Danach im Blatt Karten das Datum in Import-Lauf eintragen.</p></div>' +
    '<script>var a=document.getElementById("dl");' +
    'a.href=URL.createObjectURL(new Blob([' + json(text) + '],{type:"text/csv;charset=utf-8"}));' +
    'a.download=' + json(datei) + ';</script>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(420).setHeight(200), 'gastronovi: Datei ' + ort);
}

/* markierte Zeilen der Tabelle (nur unterhalb der Kopfzeile) */
function markierteZeilen(blatt, kopfZeile) {
  const zeilen = [];
  blatt.getActiveRangeList().getRanges().forEach((r) => {
    for (let z = r.getRow(); z < r.getRow() + r.getNumRows(); z++) if (z > kopfZeile && zeilen.indexOf(z) < 0) zeilen.push(z);
  });
  return zeilen;
}

/* Datum der Übergabe eintragen → Zeile wird grün */
function karteUebergeben() {
  const ui = SpreadsheetApp.getUi();
  const blatt = imKartenBlatt();
  if (!blatt) return;
  const kopf = kopfzeile(blatt);
  const spalten = spaltenSicherstellen(blatt, kopf);
  const liste = markierteZeilen(blatt, kopf.zeile).filter((z) => blatt.getRange(z, spalten[SP.nummer]).getValue() !== '');
  if (!liste.length) { ui.alert('Bitte zuerst die Zeile(n) mit Kartennummer markieren.'); return; }
  const namen = liste.map((z) => `Nr. ${blatt.getRange(z, spalten[SP.nummer]).getValue()} – ${blatt.getRange(z, spalten[SP.vorname]).getValue()} ${blatt.getRange(z, spalten[SP.name]).getValue()}`);
  if (ui.alert('Clubkarte', 'Als heute übergeben eintragen?\n\n' + namen.join('\n'), ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const heute = Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy');
  liste.forEach((z) => {
    blatt.getRange(z, spalten[SP.uebergeben]).setValue(heute);
    /* bar: bezahlt bei der Übergabe (wenn noch nichts eingetragen ist) */
    const bez = String(blatt.getRange(z, spalten[SP.bezahlung]).getValue()).trim();
    const bezahlt = blatt.getRange(z, spalten[SP.bezahlt]);
    if (!String(bezahlt.getValue()).trim() && (bez === 'Bar' || bez === '')) bezahlt.setValue(heute + ', bar');
  });
}

/* Menü «Tabelle gestalten»: ordnet und gestaltet das Blatt «Karten», verschiebt Interessenten ohne Karte
   ins Blatt «Interessenten» und baut das Blatt «Übersicht» (Zahlen, Gegengeschäfte, offene Zahlungen) neu.
   Darf beliebig oft laufen. Vorher wird immer eine Sicherungskopie (ausgeblendetes Blatt) angelegt.
   Was gleich bleibt: Überschriften (Formular, Skript und Yardmaster finden die Spalten darüber),
   die Kopfzeile in Zeile 3 und die Summenzeile (SUM-Formeln in «Anzahl» und «Betrag», sonst leer).
   Seit 21.12.2026 NICHT mehr im Menü und nicht mehr laufen lassen: Sie kennt nur die Spalten aus SP,
   verschiebt deshalb G «Buchung (Vorschlag)», überschreibt die Summenzeile und alle bedingten
   Formatierungen und reicht bis in die Formelspalten Y–AD (siehe onOpen). Bleibt als Vorlage stehen. */
function tabelleGestalten() {
  const ui = SpreadsheetApp.getUi();
  const frage = 'Tabelle neu gestalten?\n\n' +
    '• Vorher wird eine Sicherungskopie angelegt (ausgeblendetes Blatt «Sicherung …»).\n' +
    '• Interessenten ohne Kartennummer und ohne Betrag kommen ins Blatt «Interessenten».\n' +
    '• Das Blatt «Übersicht» wird neu berechnet.';
  if (ui.alert('Clubkarte', frage, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);                       // keine Bestellung gleichzeitig
  let bericht;
  try {
    bericht = gestalten();
  } finally {
    lock.releaseLock();
  }
  ui.alert('Clubkarte', bericht, ui.ButtonSet.OK);
}

/* alter Menüname (falls noch irgendwo verknüpft) */
function tabelleEinrichten() { tabelleGestalten(); }

/* Formeln schreiben: Je nach Ländereinstellung der Tabelle trennt Google mit «,» oder «;»
   (und Spalten in {…} mit «,» oder «\»). Wir schreiben mit «,» und wandeln bei Bedarf um. */
let STRICHPUNKT = null;
function formel(zelle, f) {
  if (STRICHPUNKT === null) {
    const probe = zelle.getSheet().getRange(zelle.getSheet().getMaxRows(), 1);
    const alt = probe.getFormula() || probe.getValue();
    probe.setFormula('=MAX(1,2)');
    SpreadsheetApp.flush();
    STRICHPUNKT = probe.getValue() !== 2;
    if (alt === '' || alt === null) probe.clearContent(); else if (String(alt).charAt(0) === '=') probe.setFormula(alt); else probe.setValue(alt);
  }
  if (STRICHPUNKT) {
    let aus = '', tiefe = 0, text = false;
    for (const ch of f) {
      if (ch === '"') text = !text;
      if (!text && ch === '{') tiefe++;
      if (!text && ch === '}') tiefe--;
      aus += (!text && ch === ',') ? (tiefe > 0 ? '\\' : ';') : ch;
    }
    f = aus;
  }
  zelle.setFormula(f);
  return zelle;
}

function gestalten() {
  const ss = SpreadsheetApp.getActive();
  const blatt = kartenBlatt();
  const jetzt = Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH.mm.ss');

  /* 1. Sicherung */
  blatt.copyTo(ss).setName('Sicherung ' + jetzt).hideSheet();

  /* 2. Name und Position */
  if (blatt.getName() !== BLATT) blatt.setName(BLATT);
  ss.setActiveSheet(blatt);
  ss.moveActiveSheet(1);

  const kopf = kopfzeile(blatt);
  const h = kopf.zeile;

  /* 3. Spalten ordnen */
  spaltenSicherstellen(blatt, kopf);
  const ordnung = REIHENFOLGE.concat(TECHNIK);
  ordnung.forEach((name, i) => {
    const ist = spaltenSicherstellen(blatt, kopf)[name];
    if (ist !== i + 1) blatt.moveColumns(blatt.getRange(1, ist, blatt.getMaxRows(), 1), i + 1);
  });
  const sp = spaltenSicherstellen(blatt, kopf);
  const breite = blatt.getLastColumn();
  const buchstabe = (k) => blatt.getRange(1, sp[k]).getA1Notation().replace(/\d+$/, '');

  /* 4. Summenzeile finden (letzte Zeile mit SUM-Formel in «Anzahl» oder «Betrag») */
  let summe = 0;
  const letzte = blatt.getLastRow();
  if (letzte > h) {
    const fa = blatt.getRange(h + 1, sp[SP.anzahl], letzte - h, 1).getFormulas();
    const fb = blatt.getRange(h + 1, sp[SP.betrag], letzte - h, 1).getFormulas();
    for (let i = fa.length - 1; i >= 0; i--) {
      if (/SUM/i.test(fa[i][0]) || /SUM/i.test(fb[i][0])) { summe = h + 1 + i; break; }
    }
  }
  if (!summe) {                                 // keine Summenzeile: unter den Daten anlegen
    let lz = h;
    if (letzte > h) {
      const w = blatt.getRange(h + 1, 1, letzte - h, breite).getValues();
      w.forEach((r, i) => { if (r.some((v) => String(v).trim() !== '')) lz = h + 1 + i; });
    }
    summe = lz + 1;
  }

  /* 5. Interessenten (ohne Nummer und ohne Betrag) verschieben */
  let verschoben = 0, doppelt = 0;
  if (summe > h + 1) {
    const werte = blatt.getRange(h + 1, 1, summe - h - 1, breite).getValues();
    const titel = blatt.getRange(h, 1, 1, breite).getValues()[0];
    const v = (r, k) => String(r[sp[k] - 1]).trim();
    const kartenMails = werte.filter((r) => v(r, SP.nummer) !== '').map((r) => v(r, SP.mail).toLowerCase()).filter(Boolean);
    const weg = [];
    werte.forEach((r, i) => {
      if (v(r, SP.nummer) === '' && v(r, SP.betrag) === '' && (v(r, SP.name) || v(r, SP.mail))) weg.push({ zeile: h + 1 + i, r });
    });
    if (weg.length) {
      let ib = ss.getSheetByName(INTERESSENTEN);
      if (!ib) {
        ib = ss.insertSheet(INTERESSENTEN);
        ib.getRange(1, 1, 1, breite).setValues([titel]).setFontWeight('bold').setBackground('#f3f3f3').setWrap(true);
        ib.setFrozenRows(1);
      }
      weg.forEach((x) => {
        if (kartenMails.indexOf(v(x.r, SP.mail).toLowerCase()) >= 0) { doppelt++; return; }   // hat schon eine Karte
        ib.appendRow(x.r);
        verschoben++;
      });
      weg.slice().reverse().forEach((x) => blatt.deleteRow(x.zeile));
      summe -= weg.length;
    }
  }

  /* 6. genug leere Zeilen über der Summenzeile */
  let leer = 0;
  if (summe > h + 1) {
    const w = blatt.getRange(h + 1, 1, summe - h - 1, breite).getValues();
    for (let i = w.length - 1; i >= 0 && w[i].every((x) => String(x).trim() === ''); i--) leer++;
  }
  if (leer < LEERZEILEN) {
    blatt.insertRowsBefore(summe, LEERZEILEN - leer);
    summe += LEERZEILEN - leer;
  }

  /* 7. Summenzeile: nur «Anzahl» und «Betrag» (so erkennt sie der Yardmaster), Bereich wächst mit */
  blatt.getRange(summe, 1, 1, breite).clearContent();
  [SP.anzahl, SP.betrag].forEach((k) => {
    const c = buchstabe(k);
    formel(blatt.getRange(summe, sp[k]), `=SUM(OFFSET(${c}$${h + 1},0,0,ROW()-${h + 1},1))`);
  });

  /* 8. Gestaltung */
  const daten = blatt.getRange(h + 1, 1, summe - h - 1, breite);
  const alles = blatt.getRange(1, 1, blatt.getMaxRows(), breite);
  alles.setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle').setBorder(false, false, false, false, false, false);
  blatt.setHiddenGridlines(true);

  blatt.getRange(1, 1).setValue('Clubkarten').setFontSize(15).setFontWeight('bold');
  blatt.getRange(2, 1).setValue('Neue Karten kommen von selbst (Webseite, Slack #club-karte). Über der Summenzeile immer ein paar leere Zeilen lassen. Zahlen und Gegengeschäfte: Blatt «Übersicht».')
    .setFontColor('#777777').setFontSize(9).setWrap(false);
  blatt.setRowHeight(1, 30);

  blatt.getRange(h, 1, 1, breite).setFontWeight('bold').setBackground('#f3f3f3').setWrap(true)
    .setHorizontalAlignment('left').setVerticalAlignment('bottom')
    .setBorder(null, null, true, null, null, null, '#222222', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  blatt.setRowHeight(h, 42);
  blatt.setFrozenRows(h);
  blatt.setFrozenColumns(3);

  daten.setFontWeight('normal').setBackground(null).setWrap(false).setHorizontalAlignment('left')
    .setBorder(null, null, null, null, null, true, '#e3e3e3', SpreadsheetApp.BorderStyle.SOLID);
  blatt.getRange(h + 1, sp[SP.nummer], summe - h - 1, 1).setHorizontalAlignment('center').setNumberFormat('0');
  blatt.getRange(h + 1, sp[SP.betrag], summe - h, 1).setHorizontalAlignment('right').setNumberFormat('"CHF "#,##0');
  blatt.getRange(h + 1, sp[SP.anzahl], summe - h, 1).setHorizontalAlignment('center');
  blatt.getRange(h + 1, sp[SP.notiz], summe - h - 1, 1).setWrap(true);
  blatt.getRange(h + 1, sp[SP.gegenleistung], summe - h - 1, 1).setWrap(true);

  blatt.getRange(summe, 1, 1, breite).setFontWeight('bold').setBackground('#f3f3f3')
    .setBorder(true, null, null, null, null, null, '#222222', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  const masse = {
    [SP.nummer]: 75, [SP.vorname]: 110, [SP.name]: 120, [SP.betrag]: 95, [SP.bezahlung]: 115, [SP.gegenleistung]: 200,
    [SP.bezahlt]: 140, [SP.kasse]: 150, [SP.bereit]: 140, [SP.uebergeben]: 100, [SP.mail]: 210, [SP.telefon]: 125,
    [SP.quelle]: 85, [SP.datum]: 120, [SP.notiz]: 320
  };
  Object.keys(masse).forEach((k) => blatt.setColumnWidth(sp[k], masse[k]));
  TECHNIK.forEach((k) => blatt.setColumnWidth(sp[k], 130));

  /* Auswahlliste «Bezahlung» (andere Werte bleiben erlaubt, nur mit Hinweis) */
  blatt.getRange(h + 1, sp[SP.bezahlung], summe - h - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Rechnung', 'Bar', 'Gegengeschäft'], true).setAllowInvalid(true).build());

  /* technische Spalten rechts einklappen */
  const erste = REIHENFOLGE.length + 1;
  let gruppe = null;
  try { gruppe = blatt.getColumnGroup(erste, 1); } catch (x) { gruppe = null; }
  if (!gruppe) {
    blatt.getRange(1, erste, 1, TECHNIK.length).shiftColumnGroupDepth(1);
    try { gruppe = blatt.getColumnGroup(erste, 1); } catch (x) { gruppe = null; }
  }
  if (gruppe) gruppe.collapse();

  /* Farben (bedingte Formatierung): neu aufbauen */
  const z = h + 1;
  const ref = (k) => `$${buchstabe(k)}${z}`;
  const spalte = (k) => blatt.getRange(z, sp[k], summe - z, 1);
  const zeilen = blatt.getRange(z, 1, summe - z, breite);
  const regel = (formel, farbe, bereiche, schrift) => {
    let r = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formel).setBackground(farbe).setRanges(bereiche);
    if (schrift) r = r.setFontColor(schrift);
    return r.build();
  };
  blatt.setConditionalFormatRules([
    regel(`=${ref(SP.bezahlung)}="Gegengeschäft"`, '#ece4f5', [spalte(SP.bezahlung), spalte(SP.gegenleistung)], '#4b2a7a'),
    regel(`=OR(LEFT(${ref(SP.mailStatus)},6)="FEHLER",LEFT(${ref(SP.mailStatus)},5)="NICHT")`, '#f4cccc', [spalte(SP.nummer), spalte(SP.mailStatus)]),
    regel(`=LEN(${ref(SP.uebergeben)})>0`, '#d9ead3', [zeilen]),
    regel(`=LEN(${ref(SP.bereit)})>0`, '#fff2cc', [zeilen])
  ]);

  /* 9. Übersicht */
  uebersichtBauen(ss, blatt, sp, h);
  const ib = ss.getSheetByName(INTERESSENTEN);
  if (ib) { ss.setActiveSheet(ib); ss.moveActiveSheet(3); }
  ss.setActiveSheet(blatt);

  return 'Fertig.\n\n' +
    `• Sicherung: Blatt «Sicherung ${jetzt}» (ausgeblendet)\n` +
    `• Interessenten verschoben: ${verschoben}` + (doppelt ? `, ${doppelt} doppelt (hat schon eine Karte) entfernt` : '') + '\n' +
    `• Summenzeile: Zeile ${summe}, darüber ${LEERZEILEN} leere Zeilen frei\n` +
    '• Technische Spalten rechts eingeklappt (+ über den Spalten zum Aufklappen)\n' +
    '• Farben: grün = übergeben, gelb = «Karte liegt bereit», violett = Gegengeschäft, rot = Mail-Fehler';
}

/* Blatt «Übersicht»: alles Formeln, rechnet laufend aus «Karten» */
function uebersichtBauen(ss, blatt, sp, h) {
  let u = ss.getSheetByName(UEBERSICHT);
  if (!u) u = ss.insertSheet(UEBERSICHT);
  u.clear();
  u.clearConditionalFormatRules();
  ss.setActiveSheet(u);
  ss.moveActiveSheet(2);
  u.setHiddenGridlines(true);

  const name = "'" + blatt.getName() + "'!";
  const c = (k) => { const b = blatt.getRange(1, sp[k]).getA1Notation().replace(/\d+$/, ''); return `${name}${b}${h + 1}:${b}`; };
  const N = c(SP.nummer), B = c(SP.betrag), Z = c(SP.bezahlung), P = c(SP.bezahlt);

  const zeilen = [
    ['Clubkarte – Übersicht', '', ''],
    ['Rechnet von selbst aus dem Blatt «' + blatt.getName() + '». Bitte hier nichts von Hand ändern.', '', ''],
    ['', '', ''],
    ['', 'Karten', 'CHF'],
    ['Karten ausgegeben', `=COUNTIFS(${N},"<>")`, `=SUMIFS(${B},${N},"<>")`],
    ['Verkauft (Rechnung, bar)', `=COUNTIFS(${N},"<>",${Z},"<>Gegengeschäft")`, `=SUMIFS(${B},${N},"<>",${Z},"<>Gegengeschäft")`],
    ['   davon bezahlt', `=COUNTIFS(${N},"<>",${Z},"<>Gegengeschäft",${P},"<>")`, `=SUMIFS(${B},${N},"<>",${Z},"<>Gegengeschäft",${P},"<>")`],
    ['   davon noch nicht bezahlt', '=B6-B7', '=C6-C7'],
    ['Gegengeschäfte', `=COUNTIFS(${N},"<>",${Z},"Gegengeschäft")`, `=SUMIFS(${B},${N},"<>",${Z},"Gegengeschäft")`],
    ['   davon Betrag noch offen', `=COUNTIFS(${N},"<>",${Z},"Gegengeschäft",${B},"")`, ''],
    ['', '', ''],
    ['Ausgegebenes Guthaben (= Schuld)', '', '=C7+C9'],
    ['Bezahlte Karten und Gegengeschäfte. Solange die Karteninhaber das Guthaben nicht konsumiert haben, schulden wir es ihnen. ' +
     'Was davon noch übrig ist, zeigt gastronovi: Backoffice → Kunden → Kundenkarten → «Summe Guthaben».', '', '']
  ];
  u.getRange(1, 1, zeilen.length, 3).setValues(zeilen.map((r) => r.map((v) => (String(v).charAt(0) === '=' ? '' : v))));
  zeilen.forEach((r, i) => r.forEach((v, j) => { if (String(v).charAt(0) === '=') formel(u.getRange(i + 1, j + 1), v); }));

  u.getRange('A:Z').setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');
  u.getRange('A1').setFontSize(15).setFontWeight('bold');
  u.getRange('A2').setFontColor('#777777').setFontSize(9);
  u.getRange('A4:C4').setFontWeight('bold').setBorder(null, null, true, null, null, null, '#222222', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  u.getRange('B4:C12').setHorizontalAlignment('right');
  u.getRange('C5:C12').setNumberFormat('"CHF "#,##0');
  u.getRange('A9:C9').setBackground('#ece4f5');
  u.getRange('A12:C12').setFontWeight('bold').setBorder(true, null, null, null, null, null, '#222222', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  u.getRange('A13:F13').merge().setWrap(true).setFontColor('#555555').setFontSize(9).setVerticalAlignment('top');
  u.setRowHeight(13, 34);

  /* Listen: Gegengeschäfte und noch nicht bezahlt */
  const L = (k) => c(k);
  const liste = (zeile, spalte, titel, kopf, f) => {
    u.getRange(zeile, spalte).setValue(titel).setFontWeight('bold').setFontSize(12);
    u.getRange(zeile + 1, spalte, 1, kopf.length).setValues([kopf]).setFontWeight('bold')
      .setBorder(null, null, true, null, null, null, '#222222', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    formel(u.getRange(zeile + 2, spalte), f);
  };
  liste(15, 1, 'Gegengeschäfte', ['Nr.', 'Vorname', 'Name', 'CHF', 'Gegenleistung', 'Übergeben am'],
    `=IFERROR(SORT(FILTER({${L(SP.nummer)},${L(SP.vorname)},${L(SP.name)},${L(SP.betrag)},${L(SP.gegenleistung)},${L(SP.uebergeben)}},${Z}="Gegengeschäft",${N}<>""),1,FALSE),"keine")`);
  liste(15, 8, 'Noch nicht bezahlt', ['Nr.', 'Vorname', 'Name', 'CHF', 'Bezahlung', 'Bestellt am'],
    `=IFERROR(SORT(FILTER({${L(SP.nummer)},${L(SP.vorname)},${L(SP.name)},${L(SP.betrag)},${L(SP.bezahlung)},${L(SP.datum)}},${Z}<>"Gegengeschäft",${P}="",${N}<>""),1,TRUE),"keine")`);
  u.getRange('D17:D200').setNumberFormat('"CHF "#,##0').setHorizontalAlignment('right');
  u.getRange('K17:K200').setNumberFormat('"CHF "#,##0').setHorizontalAlignment('right');
  u.getRange('A17:A200').setHorizontalAlignment('center');
  u.getRange('H17:H200').setHorizontalAlignment('center');

  [[1, 230], [2, 90], [3, 110], [4, 90], [5, 200], [6, 100], [7, 30], [8, 50], [9, 100], [10, 110], [11, 90], [12, 100], [13, 120]]
    .forEach(([s, b]) => u.setColumnWidth(s, b));
  u.getRange('E17:E200').setWrap(true);
}

/* Mail «Deine Karte liegt bereit» an alle markierten Zeilen (nach Rückfrage), Datum in «Mail Karte bereit» */
function karteBereitMail() {
  const ui = SpreadsheetApp.getUi();
  const blatt = imKartenBlatt();
  if (!blatt) return;
  const kopf = kopfzeile(blatt);
  const spalten = spaltenSicherstellen(blatt, kopf);
  const zeilen = markierteZeilen(blatt, kopf.zeile);
  const wert = (z, k) => blatt.getRange(z, spalten[k]).getValue();
  const liste = zeilen.map((z) => ({
    z, nummer: wert(z, SP.nummer), vorname: String(wert(z, SP.vorname)).trim(), anrede: String(wert(z, SP.anrede)).trim(), mail: String(wert(z, SP.mail)).trim(),
    betrag: Number(wert(z, SP.betrag)) || 0, schon: wert(z, SP.bereit), gedankt: String(wert(z, SP.zahlungMail)).indexOf('gesendet') === 0
  })).filter((p) => p.mail && p.nummer);
  if (!liste.length) { ui.alert('Bitte zuerst die Zeile(n) mit Kartennummer und Mailadresse markieren.'); return; }
  const schon = liste.filter((p) => p.schon);
  const frage = 'Mail «Deine Clubkarte liegt bereit» senden an:\n\n' +
    liste.map((p) => `Nr. ${p.nummer} – ${p.vorname} (${p.mail})${p.schon ? '  ⚠ schon gesendet' : ''}`).join('\n') +
    (schon.length ? '\n\nAchtung: Bei ' + schon.length + ' Zeile(n) ging diese Mail schon raus.' : '');
  if (ui.alert('Clubkarte', frage, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const opt = { from: ABSENDER, name: ABSENDER_NAME, replyTo: ABSENDER };
  if (KOPIE_AN) opt.bcc = KOPIE_AN;
  const ort = standOffen() ? ABHOLORT_STAND : ABHOLORT_SPAETER;
  let ok = 0;
  liste.forEach((p) => {
    const guthaben = p.betrag ? `, dein Guthaben von CHF ${p.betrag.toFixed(2)} ist auf der Karte` : '';
    const einstieg = p.gedankt
      ? `Dein Guthaben${p.betrag ? ' von CHF ' + p.betrag.toFixed(2) : ''} ist jetzt auf der Karte. Wir freuen uns schon auf die Zeit, wenn im Bären wieder Leben einkehrt.`
      : `Deine Zahlung ist angekommen${guthaben}. Vielen Dank für deine grosszügige Unterstützung, das hilft uns sehr. Wir freuen uns jetzt schon auf die Zeit, wenn im Bären wieder Leben einkehrt.`;
    const text = `${gruesse(p.anrede, p.vorname)}

${einstieg}

Deine Clubkarte Nr. ${p.nummer} liegt ab sofort bereit. ${GUELTIG} Du kannst sie ${ort} abholen. Oder wir treffen uns irgendwo für eine Übergabe, antworte einfach auf diese Mail :-)${offen()}

Bis bald im Bären!
Zum Schwarzen Bären
Rheingasse 17, 4058 Basel
www.zumschwarzenbaeren.ch`;
    try {
      GmailApp.sendEmail(p.mail, `Deine Clubkarte Nr. ${p.nummer} liegt bereit`, text, opt);
      blatt.getRange(p.z, spalten[SP.bereit]).setValue('gesendet ' + Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH:mm'));
      /* die Mail sagt «Deine Zahlung ist angekommen»: bei Rechnung Zahlung eintragen, falls noch leer */
      const bezahlt = blatt.getRange(p.z, spalten[SP.bezahlt]);
      if (!String(bezahlt.getValue()).trim() && String(wert(p.z, SP.bezahlung)).trim() === 'Rechnung')
        bezahlt.setValue(Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy') + ', Überweisung');
      ok++;
    } catch (err) {
      blatt.getRange(p.z, spalten[SP.bereit]).setValue('FEHLER: ' + String(err && err.message || err).slice(0, 200));
    }
  });
  ui.alert(`${ok} von ${liste.length} Mail(s) gesendet.`);
}

/* Mail «Danke für die Zahlung»: an die Zeile z, trägt «Bezahlt» (falls leer) und den Mail-Status ein.
   Gibt '' zurück oder einen Fehlertext. Verwendet vom Yardmaster-Aufruf und vom Menü. */
function zahlungMailSenden(blatt, z, spalten, wie) {
  const wert = (k) => blatt.getRange(z, spalten[k]).getValue();
  const mail = String(wert(SP.mail)).trim(), nummer = wert(SP.nummer), betrag = Number(wert(SP.betrag)) || 0;
  if (!mail) return 'keine Mailadresse';
  const heute = Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy');
  const bezahlt = blatt.getRange(z, spalten[SP.bezahlt]);
  if (!String(bezahlt.getValue()).trim()) bezahlt.setValue(heute + ', ' + wie);
  const text = `${gruesse(String(wert(SP.anrede)).trim(), String(wert(SP.vorname)).trim())}

Deine Zahlung${betrag ? ' von CHF ' + betrag.toFixed(2) : ''} für die Clubkarte Nr. ${nummer} ist angekommen. Vielen Dank für deine grosszügige Unterstützung, das hilft uns sehr.

Wir laden jetzt dein Guthaben auf die Karte. Das kann bis zu ${WERKTAGE} Werktage dauern. Sobald deine Karte zum Abholen bereitliegt, melden wir uns nochmals. ${GUELTIG}${offen()}

Bis bald im Bären!
Zum Schwarzen Bären
Rheingasse 17, 4058 Basel
www.zumschwarzenbaeren.ch`;
  const opt = { from: ABSENDER, name: ABSENDER_NAME, replyTo: ABSENDER };
  if (KOPIE_AN) opt.bcc = KOPIE_AN;
  try {
    GmailApp.sendEmail(mail, `Danke für deine Zahlung – Clubkarte Nr. ${nummer}`, text, opt);
    blatt.getRange(z, spalten[SP.zahlungMail]).setValue('gesendet ' + Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH:mm'));
    return '';
  } catch (err) {
    const f = 'FEHLER: ' + String(err && err.message || err).slice(0, 200);
    blatt.getRange(z, spalten[SP.zahlungMail]).setValue(f);
    return f;
  }
}

/* Schlüssel eines Yardmaster-Aufrufs: ?k= in der Adresse oder k im JSON-Inhalt (das Yard schickt ihn nur im Inhalt). '' wenn keiner. */
function yardSchluessel(e) {
  if (e && e.parameter && e.parameter.k) return String(e.parameter.k);
  try {
    const d = JSON.parse(e.postData.contents);
    return d && typeof d === 'object' && d.k ? String(d.k) : '';
  } catch (x) { return ''; }
}

/* Aufruf des Yardmasters: POST …/exec?k=<Schlüssel> (oder {k:<Schlüssel>, …} im Inhalt) mit {aktion:'bezahlt', nummer:100}.
   Schlüssel = Skript-Eigenschaft YARD_SCHLUESSEL (Projekteinstellungen → Skripteigenschaften). */
function yardAufruf(e) {
  const soll = PropertiesService.getScriptProperties().getProperty('YARD_SCHLUESSEL');
  if (!soll || yardSchluessel(e) !== soll) return antwort({ ok: false, fehler: 'schluessel' });
  let d = {};
  try { d = JSON.parse(e.postData.contents); } catch (x) { d = e.parameter || {}; }
  if (d.aktion === 'rechnung') return yardRechnung(d);
  if (d.aktion !== 'bezahlt') return antwort({ ok: false, fehler: 'aktion' });
  const nummer = parseInt(d.nummer, 10);
  if (isNaN(nummer)) return antwort({ ok: false, fehler: 'unbekannt' });
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const blatt = kartenBlatt();
    const kopf = kopfzeile(blatt);
    const spalten = spaltenSicherstellen(blatt, kopf);
    const letzte = blatt.getLastRow();
    if (letzte <= kopf.zeile) return antwort({ ok: false, fehler: 'unbekannt' });
    const nr = blatt.getRange(kopf.zeile + 1, spalten[SP.nummer], letzte - kopf.zeile, 1).getValues();
    let z = 0;
    nr.forEach((r, i) => { if (parseInt(r[0], 10) === nummer) z = kopf.zeile + 1 + i; });
    if (!z) return antwort({ ok: false, fehler: 'unbekannt' });
    if (String(blatt.getRange(z, spalten[SP.bezahlung]).getValue()).trim() !== 'Rechnung') return antwort({ ok: false, fehler: 'keine Rechnung' });
    if (String(blatt.getRange(z, spalten[SP.bezahlt]).getValue()).trim() || String(blatt.getRange(z, spalten[SP.zahlungMail]).getValue()).indexOf('gesendet') === 0)
      return antwort({ ok: true, schon: true });
    const f = zahlungMailSenden(blatt, z, spalten, 'Überweisung (Finium)');
    return antwort(f ? { ok: false, fehler: f } : { ok: true });
  } catch (err) {
    return antwort({ ok: false, fehler: 'intern' });
  } finally {
    lock.releaseLock();
  }
}

/* Aufruf des Yardmasters nach einer Slack-Meldung «… Rechnung»: {aktion:'rechnung', nummer:13, kopie:'melder@…'}.
   Der Yardmaster hat die Zeile schon eingetragen (Bezahlung «Rechnung», Mail, Adresse, PLZ/Ort, Betrag).
   Das Skript erstellt die QR-Rechnung, legt sie in 00_Debitoren ab und schickt sie ab info@ an den Gast
   (Kopie an die meldende Person). Nur einmal pro Karte. */
function yardRechnung(d) {
  const nummer = parseInt(d.nummer, 10);
  if (isNaN(nummer)) return antwort({ ok: false, fehler: 'unbekannt' });
  const lock = LockService.getScriptLock();
  let job = null;
  try {
    lock.waitLock(20000);
    const blatt = kartenBlatt();
    const kopf = kopfzeile(blatt);
    const spalten = spaltenSicherstellen(blatt, kopf);
    const letzte = blatt.getLastRow();
    if (letzte <= kopf.zeile) return antwort({ ok: false, fehler: 'unbekannt' });
    const nr = blatt.getRange(kopf.zeile + 1, spalten[SP.nummer], letzte - kopf.zeile, 1).getValues();
    let z = 0;
    nr.forEach((r, i) => { if (parseInt(r[0], 10) === nummer) z = kopf.zeile + 1 + i; });
    if (!z) return antwort({ ok: false, fehler: 'unbekannt' });
    const wert = (k) => String(blatt.getRange(z, spalten[k]).getValue()).trim();
    if (wert(SP.bezahlung) !== 'Rechnung') {
      blatt.getRange(z, spalten[SP.mailStatus]).setValue('NICHT GESENDET: Bezahlung ist nicht «Rechnung»');
      return antwort({ ok: false, fehler: 'keine Rechnung' });
    }
    if (wert(SP.rechnung) || wert(SP.mailStatus).indexOf('gesendet') === 0) return antwort({ ok: true, schon: true });
    const g = {
      anrede: wert(SP.anrede), vorname: wert(SP.vorname), nachname: wert(SP.name), mail: wert(SP.mail),
      adresse: wert(SP.adresse), ort: wert(SP.ort), betrag: wert(SP.betrag), bezahlung: 'Rechnung',
      schonUebergeben: !!wert(SP.uebergeben),
      kopie: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.kopie || '')) ? String(d.kopie) : ''
    };
    const fehlt = ['vorname', 'nachname', 'mail', 'adresse', 'ort'].filter((k) => !g[k]);
    if (!(Number(g.betrag) >= 1)) fehlt.push('betrag');
    if (fehlt.length) {
      blatt.getRange(z, spalten[SP.mailStatus]).setValue('FEHLT: ' + fehlt.join(', ') + ' (keine Rechnung gesendet)');
      return antwort({ ok: false, fehler: 'fehlt: ' + fehlt.join(', ') });
    }
    job = { blatt, z, spalten, g };
  } catch (err) {
    return antwort({ ok: false, fehler: 'intern' });
  } finally {
    lock.releaseLock();
  }
  const zelle = (k) => job.blatt.getRange(job.z, job.spalten[k]);
  try {
    const r = versenden(job.g, nummer, true);
    if (r.datei) zelle(SP.rechnung).setValue(r.datei.getUrl());
    zelle(SP.mailStatus).setValue('gesendet ' + Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy HH:mm'));
    return antwort({ ok: true });
  } catch (err) {
    const f = 'FEHLER: ' + String(err && err.message || err).slice(0, 200);
    zelle(SP.mailStatus).setValue(f);
    return antwort({ ok: false, fehler: f });
  }
}

/* Menü «Mail: Zahlung erhalten» für markierte Zeilen (wenn die Zahlung ohne Yardmaster bekannt ist) */
function zahlungErhaltenMenue() {
  const ui = SpreadsheetApp.getUi();
  const blatt = imKartenBlatt();
  if (!blatt) return;
  const kopf = kopfzeile(blatt);
  const spalten = spaltenSicherstellen(blatt, kopf);
  const zeilen = markierteZeilen(blatt, kopf.zeile).filter((z) => String(blatt.getRange(z, spalten[SP.mail]).getValue()).trim());
  if (!zeilen.length) { ui.alert('Bitte zuerst die Zeile(n) mit Mailadresse markieren.'); return; }
  const frage = 'Mail «Danke für deine Zahlung» (Karte in bis zu ' + WERKTAGE + ' Werktagen bereit) senden an:\n\n' +
    zeilen.map((z) => `Nr. ${blatt.getRange(z, spalten[SP.nummer]).getValue()} – ${blatt.getRange(z, spalten[SP.mail]).getValue()}` +
      (String(blatt.getRange(z, spalten[SP.zahlungMail]).getValue()).indexOf('gesendet') === 0 ? '  ⚠ schon gesendet' : '')).join('\n');
  if (ui.alert('Clubkarte', frage, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  let ok = 0;
  zeilen.forEach((z) => { if (!zahlungMailSenden(blatt, z, spalten, 'Überweisung')) ok++; });
  ui.alert(`${ok} von ${zeilen.length} Mail(s) gesendet.`);
}

/* Zählt Bestellungen pro Tag und pro Mailadresse. Gibt einen Grund zurück, wenn die Grenze erreicht ist,
   sonst ''. Zähler liegen in den Skript-Eigenschaften und werden nach 3 Tagen aufgeräumt. */
function bremse(mail) {
  const props = PropertiesService.getScriptProperties();
  const tag = Utilities.formatDate(new Date(), 'Europe/Zurich', 'yyyy-MM-dd');
  const kTag = 'z:' + tag, kMail = 'z:' + tag + ':' + String(mail).toLowerCase();
  const nTag = Number(props.getProperty(kTag) || 0) + 1;
  const nMail = Number(props.getProperty(kMail) || 0) + 1;
  props.setProperties({ [kTag]: String(nTag), [kMail]: String(nMail) });
  // alte Zähler entfernen
  const grenzeAlt = Utilities.formatDate(new Date(Date.now() - 3 * 864e5), 'Europe/Zurich', 'yyyy-MM-dd');
  props.getKeys().forEach((k) => { if (k.indexOf('z:') === 0 && k.slice(2, 12) < grenzeAlt) props.deleteProperty(k); });
  if (nMail > MAX_PRO_MAIL_UND_TAG) return `mehr als ${MAX_PRO_MAIL_UND_TAG} Bestellungen dieser Adresse heute`;
  if (nTag > MAX_PRO_TAG) return `mehr als ${MAX_PRO_TAG} Bestellungen heute`;
  return '';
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
    anrede: ['Liebe', 'Lieber'].indexOf(t(d.anrede)) >= 0 ? t(d.anrede) : 'Hallo',
    vorname: t(d.vorname), nachname: t(d.nachname), mail: t(d.mail).toLowerCase(), telefon: t(d.telefon),
    adresse: t(d.adresse), ort: t(d.ort), betrag: t(d.betrag), nachricht: t(d.nachricht),
    bezahlung: t(d.bezahlung) === 'Bar' ? 'Bar' : 'Rechnung',
    newsletter: !!d.newsletter, website: t(d.website)
  };
}

/* Ansprache im Mail: «Liebe Anna», «Lieber Beat», sonst «Hallo Kim» (immer per du) */
function gruesse(anrede, vorname) {
  const a = ['Liebe', 'Lieber'].indexOf(String(anrede || '').trim()) >= 0 ? String(anrede).trim() : 'Hallo';
  return a + ' ' + vorname;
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
  /* kleinste freie Nummer von 100 bis 169; ist der Bereich voll, die kleinste freie ab 201 (170–200 = Gegengeschäfte) */
  const vergeben = {};
  blatt.getRange(kopfZeile + 1, spalte, letzte - kopfZeile, 1).getValues()
    .forEach((r) => { const x = parseInt(r[0], 10); if (!isNaN(x)) vergeben[x] = true; });
  let n = ERSTE_ONLINE_NUMMER;
  while (vergeben[n]) n++;
  if (n <= LETZTE_ONLINE_NUMMER) return n;
  n = 201;
  while (vergeben[n]) n++;
  return n;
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

/* ---------- Mails und QR-Rechnung ---------- */

/* Mail an die Person: bei «Rechnung» mit QR-Rechnung (PDF, auch in 00_Debitoren), bei «Bar» ohne.
   ablegen = false: nichts in 00_Debitoren speichern (Test). Gibt { datei } zurück. */
function versenden(d, nummer, ablegen) {
  const betrag = Number(d.betrag).toFixed(2);
  const opt = { from: ABSENDER, name: ABSENDER_NAME, replyTo: ABSENDER };
  if (KOPIE_AN) opt.bcc = KOPIE_AN;
  if (d.kopie) opt.cc = d.kopie;
  const gruss = `Bis bald im Bären!
Zum Schwarzen Bären
Rheingasse 17, 4058 Basel
www.zumschwarzenbaeren.ch`;

  if (d.bezahlung === 'Bar') {
    const stand = standOffen()
      ? `\n\nBis zum 23. Dezember findest du uns auch an unserem Stand an der Adväntsgass, direkt vor dem Bären. Komm vorbei, bezahl bar und nimm deine Karte gleich mit. Das Guthaben laden wir innert eines Tages auf.`
      : '';
    const text = `${gruesse(d.anrede, d.vorname)}

Danke für deine Bestellung! Deine Clubkarte hat die Nr. ${nummer}, mit einem Guthaben von CHF ${betrag}. ${GUELTIG}

Wo und wann passt es dir für die Übergabe? Antworte einfach auf diese Mail.${stand}${offen()}

${gruss}`;
    GmailApp.sendEmail(d.mail, `Deine Clubkarte Nr. ${nummer} – wo treffen wir uns?`, text, opt);
    return {};
  }

  const pdf = rechnungPdf(d, nummer);
  let datei = null;
  if (ablegen) datei = DriveApp.getFolderById(DEBITOREN_ORDNER).createFile(pdf);
  const text = `${gruesse(d.anrede, d.vorname)}

Danke für deine Bestellung! Deine Clubkarte hat die Nr. ${nummer}.

Im Anhang findest du die QR-Rechnung über CHF ${betrag}. Am einfachsten scannst du den QR-Code mit deiner Bank-App. ${GUELTIG}

${d.schonUebergeben
    ? 'Deine Karte hast du schon. Sobald deine Zahlung da ist, laden wir das Guthaben auf und geben dir Bescheid.'
    : 'Sobald deine Zahlung da ist, laden wir dein Guthaben auf die Karte und melden uns nochmals, wenn sie zum Abholen bereitliegt. Du kannst sie dann bei uns abholen, oder wir treffen uns irgendwo für eine Übergabe :-)'}${offen()}

${gruss}`;
  opt.attachments = [pdf];
  GmailApp.sendEmail(d.mail, `Deine Clubkarte Nr. ${nummer} – Zum Schwarzen Bären`, text, opt);
  return { datei };
}

/* Satz «Benutzen kannst du die Karte, sobald …» als eigener Absatz (leer = nichts) */
function offen() {
  return HINWEIS_OFFEN ? '\n\n' + HINWEIS_OFFEN : '';
}

function standOffen() {
  const heute = Utilities.formatDate(new Date(), 'Europe/Zurich', 'yyyy-MM-dd');
  return heute <= STAND_BIS;
}

/* Test: Muster-Rechnung an das eigene Postfach, ohne Tabelle und ohne Ablage.
   Im Editor oben «testRechnung» wählen → «Ausführen». */
function testRechnung() {
  const ich = Session.getEffectiveUser().getEmail();
  versenden({
    anrede: 'Liebe', vorname: 'Anna', nachname: 'Muster', mail: ich, adresse: 'Musterstrasse 1', ort: '4058 Basel',
    betrag: '200', bezahlung: 'Rechnung'
  }, 999, false);
  Logger.log('Muster-Rechnung gesendet an ' + ich);
}

/* Dateiname nach Ablage-Standard: JJMMTT_Clubkarte_137_Nachname-Vorname.pdf */
function dateiname(d, nummer) {
  const datum = Utilities.formatDate(new Date(), 'Europe/Zurich', 'yyMMdd');
  const name = (d.nachname + '-' + d.vorname).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '').slice(0, 40);
  return `${datum}_Clubkarte_${nummer}_${name}.pdf`;
}

/* ---------- QR-Rechnung (Swiss QR Code, Version 2.0, ohne Referenz, Mitteilung «Clubkarte Nr.») ---------- */

function rechnungPdf(d, nummer) {
  const betrag = Number(d.betrag).toFixed(2);
  const schuldner = adresseZerlegen(d);
  const mitteilung = `Clubkarte ${nummer}`;
  const inhalt = qrInhalt(betrag, schuldner, mitteilung);
  const qr = Utilities.base64Encode(qrPng(inhalt, 10));
  const h = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const iban = KONTO.iban.replace(/(.{4})/g, '$1 ').trim();
  const datum = Utilities.formatDate(new Date(), 'Europe/Zurich', 'dd.MM.yyyy');
  const frist = Utilities.formatDate(new Date(Date.now() + ZAHLUNGSFRIST_TAGE * 864e5), 'Europe/Zurich', 'dd.MM.yyyy');
  const empf = `${h(KONTO.name)}<br>${h(KONTO.strasse)} ${h(KONTO.nr)}<br>CH-${h(KONTO.plz)} ${h(KONTO.ort)}`;
  const zahler = schuldner
    ? `${h(schuldner.name)}<br>${h(schuldner.strasse)}${schuldner.nr ? ' ' + h(schuldner.nr) : ''}<br>CH-${h(schuldner.plz)} ${h(schuldner.ort)}`
    : `${h(d.vorname + ' ' + d.nachname)}<br>${h(d.adresse)}<br>${h(d.ort)}`;
  const t = 'font-family:Helvetica,Arial,sans-serif;';
  const k = `${t}font-size:6pt;font-weight:bold;margin:0;`;      // Überschriften im Zahlteil
  const w = `${t}font-size:8pt;margin:0 0 2.5mm 0;line-height:1.25;`;
  const wE = `${t}font-size:7pt;margin:0 0 2mm 0;line-height:1.2;`;  // Empfangsschein

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 0; }
  body { margin: 0; ${t} }
  td { vertical-align: top; }
</style></head><body>
<div style="height:192mm; padding: 20mm 20mm 0 25mm; box-sizing: border-box; font-size:10pt; line-height:1.45;">
  <div style="font-size:16pt; font-weight:bold;">ZUM SCHWARZEN BÄREN</div>
  <div style="font-size:9pt;">Rheingasse 17 · 4058 Basel · info@zumschwarzenbaeren.ch</div>
  <table style="width:100%; margin-top:14mm; border-collapse:collapse;"><tr>
    <td style="width:55%;"></td>
    <td style="font-size:10pt;">${h(d.vorname)} ${h(d.nachname)}<br>${h(d.adresse)}<br>${h(d.ort)}</td>
  </tr></table>
  <div style="margin-top:14mm; font-size:9pt;">Basel, ${datum}</div>
  <div style="margin-top:5mm; font-size:13pt; font-weight:bold;">Deine Clubkarte Nr. ${nummer}</div>
  <p style="margin:6mm 0 0 0;">${h(gruesse(d.anrede, d.vorname))}</p>
  <p style="margin:3mm 0 0 0;">Danke für deine Bestellung. Sobald deine Zahlung eingegangen ist, laden wir dein Guthaben auf die Karte und melden uns nochmals, wenn sie zum Abholen bereitliegt. Du kannst sie dann bei uns abholen, oder wir treffen uns irgendwo für eine Übergabe :-)</p>
  ${HINWEIS_OFFEN ? `<p style="margin:3mm 0 0 0;">${h(HINWEIS_OFFEN)}</p>` : ''}
  <table style="width:100%; margin-top:6mm; border-collapse:collapse; font-size:10pt;">
    <tr><td style="padding:1.5mm 0; border-bottom:0.3mm solid #999;">Clubkarte Nr. ${nummer}, Guthaben</td>
        <td style="padding:1.5mm 0; border-bottom:0.3mm solid #999; text-align:right;">CHF ${betrag}</td></tr>
    <tr><td style="padding:1.5mm 0; font-weight:bold;">Total</td>
        <td style="padding:1.5mm 0; font-weight:bold; text-align:right;">CHF ${betrag}</td></tr>
  </table>
  <p style="margin:2mm 0 0 0; font-size:9pt;">${GUELTIG}</p>
  <p style="margin:4mm 0 0 0;">Bitte bezahle mit dem QR-Code unten in deiner Bank-App, bis ${frist}.</p>
  <p style="margin:4mm 0 0 0;">Bis bald im Bären!</p>
  <p style="margin:8mm 0 0 0; font-size:7pt; color:#555;">Bär im Schafspelz GmbH · Sperrstrasse 91 · 4057 Basel · CHE-390.420.636 MWST · finanzen@baerimschafspelz.ch · BKB · IBAN ${iban}</p>
</div>
<table style="width:210mm; height:105mm; border-collapse:collapse; border-top:0.2mm dashed #000;"><tr>
  <td style="width:52mm; padding:5mm; border-right:0.2mm dashed #000;">
    <p style="${t}font-size:11pt;font-weight:bold;margin:0 0 3mm 0;">Empfangsschein</p>
    <p style="${k}">Konto / Zahlbar an</p><p style="${wE}">${iban}<br>${empf}</p>
    <p style="${k}">Zahlbar durch</p><p style="${wE}">${zahler}</p>
    <table style="margin-top:6mm; border-collapse:collapse;"><tr>
      <td style="padding-right:5mm;"><p style="${k}">Währung</p><p style="${wE}">CHF</p></td>
      <td><p style="${k}">Betrag</p><p style="${wE}">${betrag}</p></td></tr></table>
    <p style="${k}text-align:right;margin-top:4mm;">Annahmestelle</p>
  </td>
  <td style="width:51mm; padding:5mm;">
    <p style="${t}font-size:11pt;font-weight:bold;margin:0 0 4mm 0;">Zahlteil</p>
    <img src="data:image/png;base64,${qr}" style="width:46mm; height:46mm;">
    <table style="margin-top:4mm; border-collapse:collapse;"><tr>
      <td style="padding-right:5mm;"><p style="${k}">Währung</p><p style="${w}">CHF</p></td>
      <td><p style="${k}">Betrag</p><p style="${w}">${betrag}</p></td></tr></table>
  </td>
  <td style="padding:5mm 5mm 5mm 0;">
    <p style="${k}">Konto / Zahlbar an</p><p style="${w}">${iban}<br>${empf}</p>
    <p style="${k}">Zusätzliche Informationen</p><p style="${w}">${h(mitteilung)}</p>
    <p style="${k}">Zahlbar durch</p><p style="${w}">${zahler}</p>
  </td>
</tr></table>
</body></html>`;
  return Utilities.newBlob(html, 'text/html', 'rechnung.html').getAs('application/pdf').setName(dateiname(d, nummer));
}

/* Adresse aus dem Formular in Strasse/Nr. und PLZ/Ort zerlegen. Gelingt das nicht (z.B. Ausland),
   bleibt «Zahlbar durch» im QR-Code leer; auf der Rechnung steht die Adresse trotzdem. */
function adresseZerlegen(d) {
  const o = String(d.ort).trim().match(/^(?:CH-?)?(\d{4})\s+(.+)$/i);
  if (!o) return null;
  const a = String(d.adresse).trim().match(/^(.*?)\s+(\d+\s?[a-zA-Z]?)$/);
  return {
    name: (d.vorname + ' ' + d.nachname).trim(),
    strasse: a ? a[1] : String(d.adresse).trim(), nr: a ? a[2].replace(/\s/g, '') : '',
    plz: o[1], ort: o[2].trim()
  };
}

/* Inhalt des Swiss QR Code (Swiss Payment Standards, Version 2.0, strukturierte Adressen «S») */
function qrInhalt(betrag, schuldner, mitteilung) {
  const z = (s, n) => String(s == null ? '' : s).replace(/[^\x20-\x7E\xA0-\xFF]/g, '').trim().slice(0, n);
  const leer = ['', '', '', '', '', '', ''];
  const zeilen = [
    'SPC', '0200', '1', KONTO.iban,
    'S', z(KONTO.name, 70), z(KONTO.strasse, 70), z(KONTO.nr, 16), z(KONTO.plz, 16), z(KONTO.ort, 35), KONTO.land
  ].concat(leer, [betrag, 'CHF'],
    schuldner
      ? ['S', z(schuldner.name, 70), z(schuldner.strasse, 70), z(schuldner.nr, 16), z(schuldner.plz, 16), z(schuldner.ort, 35), 'CH']
      : leer,
    ['NON', '', z(mitteilung, 140), 'EPD']);
  return zeilen.join('\r\n');
}

/* QR-Code (Fehlerkorrektur M) mit Schweizerkreuz als PNG (Bytes). px = Pixel pro Modul. */
function qrPng(text, px) {
  const qr = qrcode(0, 'M');
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const groesse = n * px;
  const pixel = new Uint8Array(groesse * groesse);         // 1 = schwarz
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.isDark(r, c)) continue;
    for (let y = 0; y < px; y++) pixel.fill(1, (r * px + y) * groesse + c * px, (r * px + y) * groesse + c * px + px);
  }
  // Schweizerkreuz: 7 × 7 mm bei 46 mm Code, weisser Rand, schwarzes Quadrat, weisses Kreuz
  const mm = groesse / 46, mitte = groesse / 2;
  const feld = (halb, wert) => {
    const a = Math.round(mitte - halb), b = Math.round(mitte + halb);
    for (let y = a; y < b; y++) pixel.fill(wert, y * groesse + a, y * groesse + b);
  };
  const rechteck = (hx, hy, wert) => {
    const x0 = Math.round(mitte - hx), x1 = Math.round(mitte + hx), y0 = Math.round(mitte - hy), y1 = Math.round(mitte + hy);
    for (let y = y0; y < y1; y++) pixel.fill(wert, y * groesse + x0, y * groesse + x1);
  };
  feld(3.5 * mm, 0);
  feld(3.0 * mm, 1);
  rechteck(1.95 * mm, 0.6 * mm, 0);
  rechteck(0.6 * mm, 1.95 * mm, 0);
  return pngGrau1Bit(pixel, groesse);
}

/* Minimaler PNG-Encoder: 1 Bit Graustufen, unkomprimierte Deflate-Blöcke */
function pngGrau1Bit(pixel, b) {
  const zeile = Math.ceil(b / 8) + 1;
  const roh = new Uint8Array(zeile * b);
  for (let y = 0; y < b; y++) for (let x = 0; x < b; x++) {
    if (!pixel[y * b + x]) roh[y * zeile + 1 + (x >> 3)] |= 0x80 >> (x & 7);   // 1 = weiss
  }
  const teile = [];
  const blk = 65535;
  for (let i = 0; i < roh.length || i === 0; i += blk) {
    const stueck = roh.subarray(i, Math.min(i + blk, roh.length));
    const letzt = i + blk >= roh.length ? 1 : 0;
    teile.push(letzt, stueck.length & 255, stueck.length >> 8, ~stueck.length & 255, (~stueck.length >> 8) & 255);
    for (let j = 0; j < stueck.length; j++) teile.push(stueck[j]);
    if (letzt) break;
  }
  let s1 = 1, s2 = 0;
  for (let i = 0; i < roh.length; i++) { s1 = (s1 + roh[i]) % 65521; s2 = (s2 + s1) % 65521; }
  const idat = [0x78, 0x01].concat(teile, [(s2 >> 8) & 255, s2 & 255, (s1 >> 8) & 255, s1 & 255]);
  const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const chunk = (typ, daten) => {
    const t = typ.split('').map((c) => c.charCodeAt(0));
    return u32(daten.length).concat(t, daten, u32(crc32(t.concat(daten))));
  };
  const ihdr = u32(b).concat(u32(b), [1, 0, 0, 0, 0]);
  const bytes = [137, 80, 78, 71, 13, 10, 26, 10].concat(chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', []));
  return bytes.map((v) => (v > 127 ? v - 256 : v));      // Apps Script erwartet Bytes -128..127
}

function crc32(daten) {
  let c, crc = 0xFFFFFFFF;
  for (let i = 0; i < daten.length; i++) {
    c = (crc ^ daten[i]) & 0xFF;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function antwort(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}


/* =====================================================================
   QR-Code-Erzeugung (unverändert übernommen): qrcode-generator 1.4.4
   von Kazuhiko Arase, MIT-Lizenz, https://github.com/kazuhikoarase/qrcode-generator
   Läuft hier im Skript, es gehen keine Daten an fremde Dienste.
   ===================================================================== */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));
