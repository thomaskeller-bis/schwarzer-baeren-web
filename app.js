/* =========================================================
   ZUM SCHWARZEN BÄREN – LOGIK
   Normalerweise musst du hier nichts ändern.
   Inhalte liegen in inhalt/projekte.json und inhalt/kontakt.json
   (bearbeitbar über die Admin-Seite Pages CMS oder direkt in der Datei)
   ========================================================= */

/* ZUFALL = true: Bei jedem Aufruf liegen die Projekte an einem neuen Ort.
   ZUFALL = false: Es gelten die festen POSITIONEN unten. */
const ZUFALL = true;
let ABSTAND = 48; // Mindestabstand zwischen zwei Projekten in Pixel (Haut «Kleister»: negativ = Überlappen)

/* Feste Positionen (werden gebraucht, wenn ZUFALL = false ist
   oder wenn der Zufall keinen freien Platz findet).
   Wo die Projekte auf der Startseite liegen, in Prozent (x, y).
   Projekt 1 bekommt Position 1, Projekt 2 Position 2 usw.
   Für mehr Projekte einfach weitere Positionen anhängen. */
const POSITIONEN = [
  { x: 18, y: 30 },
  { x: 60, y: 32 },
  { x: 78, y: 72 },
  { x: 40, y: 70 },
  { x: 88, y: 28 },
  { x: 62, y: 82 },
  { x: 12, y: 80 },
  { x: 50, y: 50 }
];

/* Schweben: 2 = doppelt so weit und schnell wie die Grundwerte unten. Zum Ausprobieren ?schweben=1.5 usw. an die Adresse hängen */
const SCHWEBEN_FAKTOR = parseFloat(new URLSearchParams(location.search).get("schweben")) || 2;
const weiter = (v) => parseFloat(v) * SCHWEBEN_FAKTOR + (v.endsWith("deg") ? "deg" : "px");
const schneller = (v) => (parseFloat(v) / SCHWEBEN_FAKTOR).toFixed(1) + "s";

/* leichte Unterschiede, damit nicht alles gleich schwebt */
const SCHWEBEN = [
  { breite: "19vw", dx: "14px", dy: "-9px",  dr: "0.5deg",  dauer: "13s" },
  { breite: "15vw", dx: "-10px", dy: "12px", dr: "-0.7deg", dauer: "17s" },
  { breite: "16vw", dx: "9px",  dy: "11px",  dr: "0.4deg",  dauer: "15s" },
  { breite: "17vw", dx: "-12px", dy: "-8px", dr: "-0.5deg", dauer: "19s" },
  { breite: "15vw", dx: "11px", dy: "-12px", dr: "0.6deg",  dauer: "16s" },
  { breite: "18vw", dx: "-9px", dy: "10px",  dr: "-0.4deg", dauer: "14s" },
  { breite: "16vw", dx: "12px", dy: "9px",   dr: "0.5deg",  dauer: "18s" }
];

const $ = (sel) => document.querySelector(sel);
let PROJEKTE = [];
let KONTAKT = {};
let DANKE = {};
let PROGRAMM = {};
let PRESSE = {};
let sichtbare = [];   // Status "aktuell": schweben auf der Startseite
let archiv = [];      // Status "archiv": im Archiv
/* Status eines Projekts: "aktuell", "archiv" oder "offline" */
const status = (p) => p.status || (p.sichtbar === false ? "offline" : "aktuell");

/* Vorschau: Mit «?vorschau» hinter der Adresse erscheinen auch die Entwürfe
   (Status «offline») auf der Startseite, markiert mit «Entwurf».
   Der Link ist nirgends auf der Seite verlinkt. */
const VORSCHAU = new URLSearchParams(location.search).has("vorschau");
const entwurf = (p) => status(p) === "offline";
/* Ansicht: Mit «?ansicht» sieht man die Seite genau so, wie sie öffentlich wird
   (ohne Entwürfe), auch solange die Bald-Seite eingeschaltet ist. */
const ANSICHT = new URLSearchParams(location.search).has("ansicht");

/* ---------- Sprache Deutsch / Englisch ----------
   Jedes Textfeld kann eine englische Fassung im Feld «…_en» haben (z.B. titel_en).
   Fehlt sie, erscheint der deutsche Text. Der Schalter «EN / DE» oben rechts merkt sich die Wahl.
   Öffentlich erst, wenn im Admin unter Kontakt «Englisch zeigen» an ist (in ?vorschau/?ansicht immer).
   Zum Testen: ?lang=en oder ?lang=de */
function gewaehlteSprache() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "de") return q;
  try { return localStorage.getItem("sprache") === "en" ? "en" : "de"; } catch (e) { return "de"; }
}
let EN = false;
/* ersetzt überall feld durch feld_en, wenn es eine englische Fassung gibt */
function aufEnglisch(o) {
  if (Array.isArray(o)) { o.forEach(aufEnglisch); return o; }
  if (o && typeof o === "object") {
    Object.keys(o).forEach((k) => {
      if (k.endsWith("_en")) {
        const v = o[k];
        if (v !== "" && v != null) o[k.slice(0, -3)] = v;
      } else aufEnglisch(o[k]);
    });
  }
  return o;
}
/* feste Texte der Seite: [Deutsch, Englisch] */
const TEXTE = {
  film: ["Film läuft", "Film is rolling"],
  fotos: ["Fotos folgen", "Photos to follow"],
  entwurf: ["Entwurf", "Draft"],
  entwurfLang: ["Entwurf, nicht öffentlich", "Draft, not public"],
  projekt: ["Projekt", "Project"],
  archiv: ["Archiv", "Archive"],
  archivUnter: ["Was wir schon gemacht haben.", "What we have done so far."],
  instagram: ["Mehr dazu auf Instagram", "More on Instagram"],
  musik: ["Musik anhören", "Listen to the music"],
  filmAnsehen: ["Film ansehen", "Watch the film"],
  player: ["Beim Klick lädt der Player von", "Clicking loads the player from"],
  programm: ["Programm", "Programme"],
  presse: ["Presse", "Press"],
  danke: ["Netzwerk", "Network"],
  mitgewirkt: ["Mitgewirkt bei", "Involved in"],
  vorbei: ["Vorbei", "Past"],
  alle: ["Alle", "All"],
  zurueck: ["Zurück zur Übersicht", "Back to overview"],
  impressum: ["Impressum", "Imprint"],
  nlTitel: ["Post vom Bären", "Post from the Bear"],
  nlUnter: ["Nicht oft, nur wenn es etwas zu erzählen gibt", "Not often, only when there is something to tell"],
  nlText: ["Wir schreiben dir, wenn etwas Neues entsteht: Projekte, Anlässe, die Eröffnung.", "We write to you when something new is happening: projects, events, the opening."],
  anmeldung: ["Anmeldung", "Sign up"],
  vorname: ["Vorname", "First name"],
  name: ["Name", "Last name"],
  mail: ["E-Mail", "Email"],
  anmelden: ["Anmelden", "Subscribe"],
  nichtVerbunden: ["Nur in der Vorschau sichtbar, für euch: Das Formular ist noch nicht verbunden. Im Admin unter Kontakt die Formular-Adresse eintragen.", "Only visible in the preview, for you: the form is not connected yet. Enter the form address in the admin under Kontakt."],
  abmelden: ["Abmelden kannst du dich jederzeit über den Link in jedem Newsletter. Mehr dazu unter", "You can unsubscribe at any time via the link in every newsletter. More under"],
  datenschutz: ["Datenschutz", "Privacy"],
  pruefen: ["Bitte Vorname und eine gültige E-Mail-Adresse angeben.", "Please enter your first name and a valid email address."],
  sendet: ["Wird gesendet …", "Sending …"],
  fehler: ["Das hat leider nicht geklappt. Versuch es später nochmals oder schreib uns.", "Sorry, that didn't work. Please try again later or write to us."],
  schonDa: ["Diese Adresse ist schon angemeldet.", "This address is already subscribed."],
  anbieter: ["unserem Newsletter-Anbieter", "our newsletter provider"],
  ckTitel: ["Clubkarte bestellen", "Order a club card"],
  ckText: ["Trag dich hier ein, und sag uns, wie viel du aufladen möchtest.", "Sign up here and tell us how much credit you would like to load."],
  ckNachname: ["Nachname", "Last name"],
  ckTelefon: ["Telefon", "Phone"],
  ckStrasse: ["Strasse", "Street"],
  ckOrt: ["PLZ/Ort", "Postcode/town"],
  ckBetrag: ["Betrag CHF", "Amount CHF"],
  ckAb: ["ab CHF 200", "from CHF 200"],
  ckNewsletter: ["Ich möchte auch den Newsletter", "I would also like the newsletter"],
  ckNachricht: ["Nachricht", "Message"],
  ckFreiwillig: ["freiwillig", "optional"],
  ckKnopf: ["Clubkarte bestellen", "Order club card"],
  ckPruefen: ["Bitte Vorname, Nachname, eine gültige E-Mail-Adresse, Adresse, einen Betrag ab CHF 200 und die Bezahlung angeben.", "Please enter your first and last name, a valid email address, your address, an amount of CHF 200 or more and how you would like to pay."],
  ckDanke: ["Danke für deine Bestellung! Wir melden uns per Mail wegen Bezahlung und Übergabe der Karte.", "Thank you for your order! We'll be in touch by email about payment and handing over the card."],
  ckDankeRechnung: ["Danke! Deine Clubkarte hat die Nummer {nr}. Die QR-Rechnung kommt gleich per Mail. Sobald deine Zahlung da ist, laden wir dein Guthaben auf.", "Thank you! Your club card number is {nr}. The QR invoice is on its way by email. As soon as your payment arrives, we load your credit."],
  ckDankeBar: ["Danke! Deine Clubkarte hat die Nummer {nr}. Wir melden uns per Mail wegen der Übergabe.", "Thank you! Your club card number is {nr}. We'll be in touch by email about the handover."],
  ckZahlung: ["Bezahlung", "Payment"],
  ckRechnung: ["Per Rechnung", "By invoice"],
  ckRechnungText: ["Du bekommst eine QR-Rechnung per Mail. Sobald deine Zahlung da ist, laden wir dein Guthaben auf.", "You will receive a QR invoice by email. As soon as your payment arrives, we load your credit."],
  ckBar: ["Bar", "Cash"],
  ckBarText: ["Wir melden uns per Mail und treffen dich für die Übergabe.", "We'll get in touch by email and meet you for the handover."],
  ckStand: ["Bis 23. Dezember auch an unserem Stand an der Adväntsgass vor dem Bären.", "Until 23 December also at our stall at the Adväntsgass in front of the Bär."],
  ckTwintBald: ["Twint folgt bald.", "Twint coming soon."],
  ckFehlt: ["Bitte noch ergänzen:", "Please complete:"],
  ckMailUngueltig: ["E-Mail (gültige Adresse)", "Email (valid address)"],
  ckBetragAb: ["Betrag (mindestens CHF 200)", "Amount (at least CHF 200)"],
  ckMail2: ["E-Mail wiederholen", "Repeat email"],
  ckMailGleich: ["E-Mail wiederholen (stimmt nicht überein)", "Repeat email (does not match)"],
  ckAnrede: ["Ansprache", "Greeting"],
  ckLiebe: ["Liebe …", "Liebe … (female)"],
  ckLieber: ["Lieber …", "Lieber … (male)"],
  ckHallo: ["Hallo …", "Hallo … (neutral)"],
  ckDankeTitel: ["Danke für deine Unterstützung!", "Thank you for your support!"],
  ckDankeNummer: ["Deine Clubkarte: Nr. {nr}", "Your club card: no. {nr}"],
  ckDankeRechnungText: ["Die QR-Rechnung über CHF {betrag} ist unterwegs an {mail}. Sobald deine Zahlung da ist, laden wir dein Guthaben auf und melden uns, wenn die Karte zum Abholen bereitliegt.", "The QR invoice for CHF {betrag} is on its way to {mail}. As soon as your payment arrives, we load your credit and let you know when the card is ready to pick up."],
  ckDankeBarText: ["Wir haben dir eine Mail an {mail} geschickt und melden uns wegen der Übergabe.", "We have sent an email to {mail} and will be in touch about the handover."],
  ckDankeSpam: ["Keine Mail bekommen? Schau im Spam nach oder schreib uns an info@zumschwarzenbaeren.ch.", "No email? Check your spam folder or write to info@zumschwarzenbaeren.ch."],
  ckNochEine: ["Noch eine Karte bestellen", "Order another card"],
  ckKlein: ["Deine Angaben brauchen wir nur für die Clubkarte. Mehr dazu unter", "We only use your details for the club card. More under"],
  bald: ["Wir sind bald online.", "We will be online soon."],
  zurTag: ["Zur Tag-Version", "Switch to day version"],
  zurNacht: ["Zur Nacht-Version", "Switch to night version"]
};
const tx = (k) => TEXTE[k][EN ? 1 : 0];

/* Bildpfad: "/bilder/x.jpg" und "bilder/x.jpg" funktionieren beide */
/* Projektnummer: eigenes Feld "nummer" gilt fest, sonst automatisch nach Reihenfolge */
function nummer(p) {
  const eigene = String(p.nummer || "").trim();
  if (eigene) return eigene;
  // ohne eigene Nummer: fortlaufend nach der höchsten vergebenen Nummer
  const hoechste = Math.max(0, ...PROJEKTE.map((x) => parseInt(x.nummer, 10) || 0));
  const ohne = PROJEKTE.filter((x) => !String(x.nummer || "").trim() && status(x) !== "offline");
  const i = ohne.indexOf(p);
  return i >= 0 ? String(hoechste + i + 1).padStart(2, "0") : "";
}

const pfad = (src) => String(src || "").replace(/^\/+/, "");

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* Links im Text: [Text](https://…) */
function links(s) {
  return s
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]]+)\]\((mailto:[^\s)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\[([^\]]+)\]\((#[a-z0-9-]+)\)/g, '<a href="$2">$1</a>');   /* Link auf ein anderes Projekt, z.B. (#tapas) */
}

function absaetze(text) {
  return (text || "")
    .trim()
    .split(/\n\s*\n/)
    .map((a) => {
      a = a.trim();
      return a.startsWith("## ")
        ? `<h2 class="zwischentitel mono">${esc(a.slice(3))}</h2>`
        : `<p>${links(esc(a))}</p>`;
    })
    .join("");
}

/* Cover: echtes Bild oder Platzhalter */
/* Video statt Titelbild: läuft stumm in Schleife. Das Titelbild dient als Vorschaubild. */
const RUHIG = matchMedia("(prefers-reduced-motion: reduce)").matches;
function videoHtml(src, poster, klasse) {
  /* kurze GIFs (wenige Bilder) direkt als Bild, das ist kleiner als ein Video */
  if (/\.gif$/i.test(src)) return `<img class="${klasse}" src="${esc(pfad(RUHIG && poster ? poster : src))}" alt="">`;  /* «weniger Bewegung»: Titelbild */
  return `<video class="${klasse}" src="${esc(pfad(src))}"${poster ? ` poster="${esc(pfad(poster))}"` : ""}
    width="720" height="900" muted loop playsinline preload="metadata"${RUHIG ? " controls" : " autoplay"}></video>`;
}

/* Safari startet Videos, die per JavaScript eingefügt werden, oft nicht von selbst.
   Darum: stumm schalten und aktiv starten, sonst beim ersten Tippen/Scrollen nochmals versuchen. */
function starteVideos(root = document) {
  if (RUHIG) return;
  const videos = [...root.querySelectorAll("video[autoplay]")];
  const los = () => videos.forEach((v) => {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    const p = v.play(); if (p && p.catch) p.catch(() => {});
  });
  los();
  ["pointerdown", "touchstart", "scroll", "keydown"].forEach((e) =>
    window.addEventListener(e, los, { once: true, passive: true }));
}

function cover(p) {
  if (p.video) return videoHtml(p.video, p.cover, "bild");
  if (!p.cover) {
    return `<div class="bild platzhalter fotos">
      <span class="mono">${tx("film")}</span>
      <span class="mono gross">${tx("fotos")}</span>
    </div>`;
  }
  return `<img class="bild" src="${esc(pfad(p.cover))}" alt="${esc(p.titel)}">`;
}


/* ---------- Häute (PROTOTYP, nur in ?vorschau / ?ansicht) ----------
   Gleicher Inhalt, wechselnde Gestaltung. Gewählt über den Umschalter unten links
   oder zum Testen mit ?haut=kleister. Öffentlich immer «standard». */
const HAEUTE = {
  standard: ["Standard", "Standard"],
  kleister: ["Kleister", "Paste-up"]
};
function gewaehlteHaut() {
  if (!(VORSCHAU || ANSICHT)) return "standard";
  const q = new URLSearchParams(location.search).get("haut");
  if (q && HAEUTE[q]) return q;
  try { const s = sessionStorage.getItem("haut"); if (s && HAEUTE[s]) return s; } catch (e) {}
  return "standard";
}
let HAUT = "standard";
function wechsleHaut(neu) {
  try { sessionStorage.setItem("haut", neu); } catch (e) {}
  const q = new URLSearchParams(location.search);
  q.set("haut", neu);
  const rest = q.toString().replace(/=(&|$)/g, "$1");
  location.href = location.pathname + "?" + rest;   /* Startseite neu aufbauen */
}
function zeigeHautSchalter() {
  if (!(VORSCHAU || ANSICHT)) return;
  const leiste = document.createElement("nav");
  leiste.className = "haut-schalter mono";
  leiste.setAttribute("aria-label", "Gestaltung wählen (Prototyp)");
  const knoepfe = Object.keys(HAEUTE).map((k) =>
    `<button type="button" data-haut="${k}"${k === HAUT ? ' aria-current="true"' : ""}>${esc(HAEUTE[k][EN ? 1 : 0])}</button>`).join("");
  leiste.innerHTML = `<span>${EN ? "Look" : "Haut"}</span>${knoepfe}<button type="button" data-haut="zufall">${EN ? "Surprise me" : "Überrasch mich"}</button>`;
  leiste.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    let neu = b.dataset.haut;
    if (neu === "zufall") {
      const andere = Object.keys(HAEUTE).filter((k) => k !== HAUT);
      neu = andere[Math.floor(Math.random() * andere.length)];
    }
    if (neu !== HAUT) wechsleHaut(neu);
  });
  document.body.appendChild(leiste);
}

/* ---------- Nur Bilder (Kamera-Symbol oben rechts, PROTOTYP nur ?vorschau/?ansicht) ----------
   Startseite zeigt nur noch die Fotos aller Projekte (auch Archiv). Nochmals drücken = wieder normal.
   «Wild» = alle gemischt, «Aufgeräumt» = nach Fotograf:in mit kleinem Übertitel «Fotos von: …».
   Wer fotografiert hat: Feld foto_von am Bild oder am Projekt; Dateien cl-… = Claudia Link; sonst «Sonstige».
   Zum Testen: ?bilder */
const FOTO_REIHENFOLGE = ["Claudia Link", "Gregor Brändli", "Zum Schwarzen Bären, Rollei 35AF", "Zum Schwarzen Bären und Stiftung Edith Maryon", "Emilie (Jazzcampus)", "Elena Palumbo"];
function nurBilderErlaubt() { return true; }   /* öffentlich seit 6.12.2026 */
function nurBilder() {
  if (!nurBilderErlaubt()) return false;
  if (new URLSearchParams(location.search).has("bilder")) return true;
  try { return sessionStorage.getItem("nurbilder") === "1"; } catch (e) { return false; }
}
function bildwandArt() {
  try { return sessionStorage.getItem("bildwand") === "ordnung" ? "ordnung" : "wild"; } catch (e) { return "wild"; }
}
/* dasselbe Foto kann in mehreren Projekten stehen (z.B. Gastronomie zeigt Tapas-Fotos):
   dann gilt die Angabe aus dem Projekt, wo sie eingetragen ist */
function fotoVonListe() {
  const m = {};
  PROJEKTE.forEach((p) => (p.bilder || []).forEach((b) => {
    const v = b.foto_von || p.foto_von;
    if (b.bild && v && !m[pfad(b.bild)]) m[pfad(b.bild)] = v;
  }));
  return m;
}
function fotoVon(b, p, liste) {
  return String(b.foto_von || p.foto_von || liste[pfad(b.bild)] || (/\/cl-\d+/.test(b.bild || "") ? "Claudia Link" : "Sonstige")).trim();
}
function bauFotoWand() {
  const fotos = [], schon = new Set(), liste = fotoVonListe();
  [...sichtbare, ...archiv].forEach((p) => {
    const eigene = (p.bilder || []).filter((b) => b.bild && (!b.entwurf || VORSCHAU));
    (eigene.length ? eigene : p.cover ? [{ bild: p.cover }] : []).forEach((b) => {
      const key = pfad(b.bild);
      if (schon.has(key)) return;             /* gleiches Foto in zwei Projekten nur einmal */
      schon.add(key);
      fotos.push({ p, b, von: fotoVon(b, p, liste) });
    });
  });
  const art = bildwandArt();
  const bildHtml = ({ p, b }) => `<a class="fotowand-bild" href="#${esc(p.id)}">
      <img src="${esc(pfad(b.bild))}" alt="${esc(b.text || p.titel)}" loading="lazy">
      <span class="fotowand-text mono">${esc(p.titel)}${b.text ? " · " + esc(b.text) : ""}</span></a>`;
  let inhalt;
  if (art === "wild") {
    for (let i = fotos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fotos[i], fotos[j]] = [fotos[j], fotos[i]]; }
    inhalt = `<div class="fotowand">${fotos.map(bildHtml).join("")}</div>`;
  } else {
    const namen = [...new Set(fotos.map((f) => f.von))].sort((x, y) => {
      const r = (n) => n === "Sonstige" ? 999 : FOTO_REIHENFOLGE.includes(n) ? FOTO_REIHENFOLGE.indexOf(n) : 100;
      return r(x) - r(y) || x.localeCompare(y, "de");
    });
    inhalt = namen.map((n) => `<section class="fotogruppe">
        <h2 class="fotowand-titel mono">${EN ? "Photos by" : "Fotos von"}: ${esc(EN && n === "Sonstige" ? "Others" : n)}</h2>
        <div class="fotowand">${fotos.filter((f) => f.von === n).map(bildHtml).join("")}</div>
      </section>`).join("");
  }
  const knopf = (k, de, en) => `<button type="button" data-art="${k}"${art === k ? ' aria-current="true"' : ""}>${EN ? en : de}</button>`;
  $("#buehne").innerHTML = `<div class="bildwand-art mono">${knopf("wild", "Wild", "Mixed")}${knopf("ordnung", "Aufgeräumt", "Sorted")}</div>${inhalt}`;
  $("#buehne .bildwand-art").addEventListener("click", (e) => {
    const k = e.target.closest("button"); if (!k || k.dataset.art === art) return;
    try { sessionStorage.setItem("bildwand", k.dataset.art); } catch (err) {}
    bauFotoWand();
  });
}
function zeigeStartseite() {
  const wand = huette();
  const an = !wand && nurBilder();
  document.documentElement.classList.toggle("nur-bilder", an);
  document.documentElement.classList.toggle("huette", wand);
  const k = $("#bilder-schalter");
  k.setAttribute("aria-pressed", an ? "true" : "false");
  k.setAttribute("aria-label", an ? (EN ? "Back to all" : "Wieder alles zeigen") : (EN ? "Pictures only" : "Nur Bilder zeigen"));
  const h = $("#huette-schalter");
  h.setAttribute("aria-pressed", wand ? "true" : "false");
  h.setAttribute("aria-label", wand ? (EN ? "Back to all" : "Wieder alles zeigen") : (EN ? "Poster wall like at the hut" : "Plakatwand wie an der Hütte"));
  const buehne = $("#buehne");
  buehne.classList.remove("bereit");
  if (wand) { bauHuette(); buehne.classList.add("bereit"); return; }
  if (an) { bauFotoWand(); buehne.classList.add("bereit"); return; }
  bauBuehne();
  starteVideos(buehne);
  const bilder = [...buehne.querySelectorAll("img")];
  Promise.all(bilder.map((img) => img.complete ? null : new Promise((ok) => { img.onload = img.onerror = ok; })))
    .then(() => { platziere(); buehne.classList.add("bereit"); });
  setTimeout(() => buehne.classList.add("bereit"), 2500);
}
function zeigeBilderSchalter() {
  const k = $("#bilder-schalter");
  if (!nurBilderErlaubt()) return;
  k.hidden = false;
  k.addEventListener("click", (e) => {
    if (e.detail > 0) k.blur();   /* mit der Maus: kein Rahmen stehen lassen */
    const neu = huette() ? true : !nurBilder();
    try { sessionStorage.setItem("nurbilder", neu ? "1" : "0"); if (neu) sessionStorage.setItem("huette", "0"); } catch (e) {}
    const q = new URLSearchParams(location.search);
    if (q.has("bilder")) {
      q.delete("bilder");
      const rest = q.toString().replace(/=(&|$)/g, "$1");
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
    if (!$("#detail").hidden) zurStartseite();
    zeigeStartseite();
    window.scrollTo(0, 0);
  });
}


/* ---------- Hütte (Haus-Symbol, öffentlich seit 7.12.2026) ----------
   Startseite als Plakatwand wie an der Hütte der Adväntsgass: Fotos und Textkacheln
   aus den Projekten (Titel/Untertitel, Absätze des Texts, Listen), dicht aneinander.
   Klick auf eine Kachel öffnet das Projekt. Schliesst «Nur Bilder» aus. Zum Testen: ?huette */
function huetteErlaubt() { return true; }   /* öffentlich seit 7.12.2026 */
function huette() {
  if (!huetteErlaubt()) return false;
  if (new URLSearchParams(location.search).has("huette")) return true;
  try { return sessionStorage.getItem("huette") === "1"; } catch (e) { return false; }
}
function klartext(t) {
  return String(t || "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*?|__/g, "").trim();
}
/* Textkacheln: immer im Format A4 (hoch), nur längere Texte.
   Absätze (mit Zwischentitel) werden zu Blöcken von etwa 400–700 Zeichen (Handy 200–330) zusammengefasst,
   der erste Block trägt Titel und Untertitel des Projekts. Kurze Reste fallen weg.
   Die Schrift wird pro Kachel so verkleinert, dass der Text ins A4 passt (passeHuette). */
function huetteBloecke(p) {
  const schmal = innerWidth <= 720;   /* Handy: kleinere Blöcke, damit die Schrift lesbar bleibt */
  const HUETTE_MIN = schmal ? 140 : 220, HUETTE_ZIEL = schmal ? 200 : 420, HUETTE_MAX = schmal ? 330 : 720;
  const teile = [];
  let zt = "";
  String(p.text || "").split(/\n\s*\n/).forEach((abs) => {
    abs = abs.trim(); if (!abs) return;
    if (abs.startsWith("## ")) { zt = klartext(abs.slice(3)); return; }
    /* sehr lange Absätze an Satzgrenzen teilen */
    let rest = klartext(abs), erst = true;
    while (rest.length > HUETTE_MAX) {
      const saetze = rest.split(/(?<=[.!?:])\s+/);
      let stueck = "";
      while (saetze.length && (stueck.length + saetze[0].length < HUETTE_ZIEL || !stueck)) stueck += (stueck ? " " : "") + saetze.shift();
      if (!saetze.length) break;
      teile.push({ titel: erst ? zt : "", text: stueck }); erst = false;
      rest = saetze.join(" ");
    }
    teile.push({ titel: erst ? zt : "", text: rest }); zt = "";
  });
  (p.listen || []).forEach((l) => {
    const namen = (l.eintraege || []).map((e) => klartext(e.name)).filter(Boolean);
    if (namen.length >= 3) teile.push({ titel: l.titel || "", text: namen.join(", "), liste: true });
  });
  const bloecke = [];
  let akt = { html: `<h2>${esc(p.titel)}</h2>${p.untertitel ? `<p class="unter">${esc(klartext(p.untertitel))}</p>` : ""}`, laenge: 0 };
  const teilHtml = (t) => `${t.titel ? `<h3>${esc(t.titel)}</h3>` : ""}<p>${esc(t.text)}</p>`;
  teile.forEach((t) => {
    const l = t.text.length;
    if (akt.laenge > 0 && (akt.laenge >= HUETTE_ZIEL || akt.laenge + l > HUETTE_MAX || (t.liste && akt.laenge >= HUETTE_MIN))) {
      bloecke.push(akt); akt = { html: "", laenge: 0 };
    }
    akt.html += teilHtml(t); akt.laenge += l;
  });
  bloecke.push(akt);
  return bloecke.filter((b) => b.laenge >= HUETTE_MIN).map((b) => b.html);
}
/* Anteil der Fotos pro Projekt auf der Plakatwand (sonst alle), zufällig ausgewählt */
const HUETTE_ANTEIL = { advaentsgass: 0.5 };
/* Seitenverhältnisse (Höhe/Breite) der Fotos aus bilder/masse.json, damit die Wand vorab
   berechnet werden kann. Fehlt ein Foto dort (z.B. neu aus dem CMS), gilt 3:2 hoch. */
let MASSE = null;
async function ladeMasse() {
  if (MASSE) return MASSE;
  try { MASSE = await fetch("/bilder/masse.json", { cache: "no-cache" }).then((r) => r.json()); } catch (e) { MASSE = {}; }
  return MASSE;
}
function huetteSpalten() {
  const w = $("#buehne").clientWidth || innerWidth;
  return innerWidth <= 720 ? 2 : Math.max(2, Math.min(4, Math.floor((w + 4) / 254)));
}
let huetteN = 0;
async function bauHuette() {
  await ladeMasse();
  if (!document.documentElement.classList.contains("huette")) return;
  const projekte = [], schon = new Set(), reserve = [];
  [...sichtbare, ...archiv].forEach((p) => {
    /* weniger beschriftete Kacheln: pro Projekt das erste Blatt (mit Titel) und höchstens ein weiteres */
    const alle = huetteBloecke(p);
    const texte = alle.slice(0, 1);
    if (alle.length > 2) texte.push(alle[1 + Math.floor(Math.random() * (alle.length - 1))]);
    else if (alle.length === 2 && Math.random() < 0.5) texte.push(alle[1]);
    let fotos = (p.bilder || []).filter((b) => b.bild && (!b.entwurf || VORSCHAU) && !schon.has(pfad(b.bild)));
    if (!fotos.length && p.cover) fotos = [{ bild: p.cover }];
    fotos.forEach((b) => schon.add(pfad(b.bild)));
    for (let i = fotos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fotos[i], fotos[j]] = [fotos[j], fotos[i]]; }
    const n = Math.ceil(fotos.length * (HUETTE_ANTEIL[p.id] || 1));
    fotos.slice(n).forEach((b) => reserve.push({ p, b }));   /* übrige Fotos: Füller, damit keine zwei Blätter aneinanderstossen */
    projekte.push({ p, texte, fotos: fotos.slice(0, n) });
  });
  for (let i = reserve.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [reserve[i], reserve[j]] = [reserve[j], reserve[i]]; }

  const fotoKachel = (p, b) => ({ text: false, h: MASSE["/" + pfad(b.bild)] || 1.5,
    html: `<a class="plakat plakat-bild" href="#${esc(p.id)}"><img src="${esc(pfad(b.bild))}" alt="${esc(b.text || p.titel)}" loading="lazy">
      <span class="fotowand-text mono">${esc(p.titel)}${b.text ? " · " + esc(b.text) : ""}</span></a>` });
  const textKachel = (p, t) => ({ text: true, h: 297 / 210,
    html: `<a class="plakat plakat-text" href="#${esc(p.id)}"><span class="plakat-satz">${t}</span><span class="plakat-fuss mono">${esc(p.titel)}</span></a>` });

  /* Reihenfolge wie bisher: Projekt für Projekt, Bild – Blatt – zwei bis drei Bilder – Blatt … */
  const folge = [];
  projekte.forEach(({ p, texte, fotos }) => {
    let f = 0;
    if (fotos.length) folge.push(fotoKachel(p, fotos[f++]));
    texte.forEach((t, i) => {
      if (i > 0) t = `<h2>${esc(p.titel)}</h2>` + t;   /* jedes Blatt oben zentriert mit dem Projektnamen */
      folge.push(textKachel(p, t));
      const n = 2 + Math.floor(Math.random() * 2);
      for (let k = 0; k < n && f < fotos.length; k++) folge.push(fotoKachel(p, fotos[f++]));
    });
    while (f < fotos.length) folge.push(fotoKachel(p, fotos[f++]));
  });

  /* Spalten selber füllen (immer in die kürzeste). Ein Blatt darf weder direkt über/unter
     noch neben einem anderen Blatt stehen; sonst kommt zuerst ein weiteres Foto. */
  const N = huetteSpalten(); huetteN = N;
  const spalten = Array.from({ length: N }, () => ({ hoehe: 0, teile: [] }));
  /* Kacheln ohne Abstand (Klasse huette-dicht), öffentlich seit 9.12.2026 */
  const dicht = true;
  document.documentElement.classList.toggle("huette-dicht", dicht);
  const luecke = dicht ? 0 : innerWidth <= 720 ? 3 : 4;
  const breite = (($("#buehne").clientWidth || innerWidth) - 2 * luecke - (N - 1) * luecke) / N;
  const ABST = luecke / breite || 0.0001;   /* Abstand relativ zur Spaltenbreite */
  const kuerzeste = () => spalten.reduce((a, s, i) => (s.hoehe < spalten[a].hoehe ? i : a), 0);
  const setze = (i, k) => { const s = spalten[i]; s.teile.push({ ...k, oben: s.hoehe, unten: s.hoehe + k.h }); s.hoehe += k.h + ABST; };
  const passt = (i, k) => {
    const s = spalten[i], letzte = s.teile[s.teile.length - 1];
    if (letzte && letzte.text) return false;
    const oben = s.hoehe, unten = s.hoehe + k.h;
    return [i - 1, i + 1].every((j) => !spalten[j] || !spalten[j].teile.some((t) => t.text && t.oben < unten + ABST && t.unten + ABST > oben));
  };
  const warte = [];
  const fuellen = () => {
    if (reserve.length) { const { p, b } = reserve.shift(); return fotoKachel(p, b); }
    const i = folge.findIndex((k) => !k.text);
    return i >= 0 ? folge.splice(i, 1)[0] : null;
  };
  while (folge.length || warte.length) {
    /* wartende Blätter zuerst versuchen */
    let gesetzt = false;
    for (let w = 0; w < warte.length; w++) {
      const reihe = spalten.map((s, i) => i).sort((a, b) => spalten[a].hoehe - spalten[b].hoehe);
      const ziel = reihe.find((i) => passt(i, warte[w]));
      if (ziel !== undefined && spalten[ziel].hoehe <= spalten[kuerzeste()].hoehe + 0.6) { setze(ziel, warte.splice(w, 1)[0]); gesetzt = true; break; }
    }
    if (gesetzt) continue;
    const k = folge.shift();
    if (!k) {                                   /* nur noch wartende Blätter: Fotos dazwischen */
      const f = fuellen();
      if (!f) break;                            /* keine Fotos mehr: übrige Blätter fallen weg */
      setze(kuerzeste(), f); continue;
    }
    if (!k.text) { setze(kuerzeste(), k); continue; }
    const reihe = spalten.map((s, i) => i).sort((a, b) => spalten[a].hoehe - spalten[b].hoehe);
    const ziel = reihe.find((i) => passt(i, k));
    if (ziel !== undefined && spalten[ziel].hoehe <= spalten[kuerzeste()].hoehe + 0.6) setze(ziel, k);
    else warte.push(k);
  }
  $("#buehne").innerHTML = `<div class="plakatwand" lang="${EN ? "en" : "de-CH"}">${spalten.map((s) =>
    `<div class="plakatspalte">${s.teile.map((t) => t.html).join("")}</div>`).join("")}</div>`;
  passeHuette();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(passeHuette);
}
/* Schrift so gross wie möglich, aber der ganze Text im A4 */
function passeHuette() {
  const start = innerWidth <= 720 ? 12 : 17;
  document.querySelectorAll(".plakat-text").forEach((k) => {
    let g = start;
    k.style.fontSize = g + "px";
    while (k.scrollHeight > k.clientHeight + 1 && g > 7) { g -= 0.5; k.style.fontSize = g + "px"; }
  });
}
let huetteZeit;
addEventListener("resize", () => {
  if (!document.documentElement.classList.contains("huette")) return;
  clearTimeout(huetteZeit);
  huetteZeit = setTimeout(() => (huetteSpalten() !== huetteN ? bauHuette() : passeHuette()), 150);
});
function zeigeHuetteSchalter() {
  const k = $("#huette-schalter");
  if (!huetteErlaubt()) return;
  k.hidden = false;
  k.addEventListener("click", (e) => {
    if (e.detail > 0) k.blur();
    const neu = !huette();
    try { sessionStorage.setItem("huette", neu ? "1" : "0"); if (neu) sessionStorage.setItem("nurbilder", "0"); } catch (err) {}
    const q = new URLSearchParams(location.search);
    if (q.has("huette") || q.has("bilder")) {
      q.delete("huette"); q.delete("bilder");
      const rest = q.toString().replace(/=(&|$)/g, "$1");
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
    if (!$("#detail").hidden) zurStartseite();
    zeigeStartseite();
    window.scrollTo(0, 0);
  });
}

/* ---------- Startseite ---------- */

/* Newsletter als Kachel zwischen den Projekten: öffentlich nur, wenn im Admin
   «Newsletter als Kachel auf der Startseite» an ist (in ?vorschau/?ansicht immer) */
function newsletterKachel() {
  const K = KONTAKT;
  if (!(K.newsletter || VORSCHAU || ANSICHT)) return null;
  if (!(K.newsletter_kachel || VORSCHAU || ANSICHT)) return null;
  /* Bären-Sticker (bilder/newsletter/baer-sticker.png, Stil .sticker-kachel) ist vorbereitet, aber nicht aktiv */
  const bild = K.newsletter_bild
    ? `<img class="bild" src="${esc(pfad(K.newsletter_bild))}" alt="${esc(K.newsletter_titel || "Newsletter")}">`
    : `<div class="bild platzhalter brief"><span class="gross">${esc(K.newsletter_uebertitel || "Newsletter")}</span></div>`;
  return { id: "newsletter", bild, titel: K.newsletter_bild ? K.newsletter_uebertitel || "Newsletter" : "", rechts: "", klasse: K.newsletter_bild ? "" : "punkt" };
}

function bauBuehne() {
  const kacheln = sichtbare.map((p) => {
    const nr = nummer(p);
    return { id: p.id, bild: cover(p), titel: p.titel, rechts: entwurf(p) ? tx("entwurf") + (nr ? " · " + nr : "") : nr, kachel: p.kachel };
  });
  const nl = newsletterKachel();
  if (nl) kacheln.push(nl);
  $("#buehne").innerHTML = kacheln.map((k, i) => {
    const pos = POSITIONEN[i % POSITIONEN.length];
    const w = SCHWEBEN[i % SCHWEBEN.length];
    /* der Newsletter-Punkt saust viermal so schnell herum (doppelte Strecke in halber Zeit) */
    const f = k.klasse === "punkt" ? 2 : 1;
    const strecke = (v) => parseFloat(weiter(v)) * f + (v.endsWith("deg") ? "deg" : "px");
    const zeit = (v) => (parseFloat(schneller(v)) / f).toFixed(1) + "s";
    return `<div class="projekt ${i % 2 ? "rechts" : "links"} ${k.klasse || ""}"
      style="left:${pos.x}%;top:${pos.y}%;--breite:${w.breite};--kachel:${Number(k.kachel) > 0 ? Number(k.kachel) : 1};--dx:${strecke(w.dx)};--dy:${strecke(w.dy)};--dr:${weiter(w.dr)};--dauer:${zeit(w.dauer)};--start:-${i * 3}s;--kr:${(Math.random() * 7 - 3.5).toFixed(1)}deg">
      <a href="#${esc(k.id)}">
        ${k.bild}
        ${k.unter ? `<span class="sticker-text">${esc(k.unter)}</span>` : ""}
        ${k.titel ? `<span class="titel"><span>${esc(k.titel)}</span><span class="mono">${esc(k.rechts)}</span></span>` : ""}
      </a>
    </div>`;
  }).join("");
}

/* Zufällig verteilen, ohne dass sich Projekte überlappen.
   Findet sich kein Platz (kleiner Bildschirm, viele Projekte), werden alle Kacheln
   Schritt für Schritt etwas kleiner, bis alles frei liegt. RAND hält Abstand zu Kopf und Fuss,
   damit auch beim Schweben nichts über Name, Links oder Fusszeile rutscht. */
const RAND = 28;
function platziere() {
  const buehne = $("#buehne");
  const items = [...buehne.querySelectorAll(".projekt")];
  items.forEach((el) => { el.style.width = ""; el.style.minWidth = ""; });
  if (!ZUFALL || matchMedia("(max-width: 720px), (max-height: 560px)").matches) return;

  const B = buehne.getBoundingClientRect();
  const grundbreite = items.map((el) => el.getBoundingClientRect().width);

  for (let faktor = 1; faktor >= 0.45; faktor -= 0.05) {
    if (faktor < 1) items.forEach((el, i) => { el.style.minWidth = "0"; el.style.width = grundbreite[i] * faktor + "px"; });
    const masse = items.map((el) => el.getBoundingClientRect());
    for (let runde = 0; runde < 40; runde++) {
      const gesetzt = [];
      for (const m of masse) {
        let platz = null;
        for (let versuch = 0; versuch < 200 && !platz; versuch++) {
          const x = RAND + m.width / 2 + Math.random() * Math.max(0, B.width - m.width - 2 * RAND);
          const y = RAND + m.height / 2 + Math.random() * Math.max(0, B.height - m.height - 2 * RAND);
          const frei = gesetzt.every((g) =>
            Math.abs(g.x - x) > (g.w + m.width) / 2 + ABSTAND ||
            Math.abs(g.y - y) > (g.h + m.height) / 2 + ABSTAND);
          if (frei && m.height + 2 * RAND <= B.height) platz = { x, y, w: m.width, h: m.height };
        }
        if (!platz) break;
        gesetzt.push(platz);
      }
      if (gesetzt.length === items.length) {
        items.forEach((el, i) => {
          el.style.left = (gesetzt[i].x / B.width) * 100 + "%";
          el.style.top = (gesetzt[i].y / B.height) * 100 + "%";
        });
        return;
      }
    }
  }
  /* kein Platz gefunden: feste Positionen bleiben */
}

/* erst verteilen, wenn die Bilder geladen sind (dann stimmen die Grössen) */
function verteileWennBereit() {
  const buehne = $("#buehne");
  const zeigen = () => buehne.classList.add("bereit");
  const bilder = [...buehne.querySelectorAll("img")];
  Promise.all(bilder.map((img) =>
    img.complete ? null : new Promise((ok) => { img.onload = img.onerror = ok; })
  )).then(() => { platziere(); zeigen(); });
  setTimeout(zeigen, 2500); // Sicherheit: nach 2.5 s auf jeden Fall zeigen

  let timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(platziere, 300);
  });
}

/* ---------- Detailansicht ---------- */

let letzterFokus = null;

function listenHtml(listen) {
  return (listen || [])
    .map((l) => `<div class="liste">
        <h2 class="mono">${esc(l.titel)}</h2>
        <dl>${(l.eintraege || [])
          .map((e) => `<div class="zeile"><dt>${e.link
            ? String(e.link).startsWith("#")
              ? `<a href="${esc(e.link)}">${esc(e.name)}</a>`
              : `<a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.name)}</a>`
            : esc(e.name)}</dt><dd>${esc(e.rolle || "")}</dd></div>`)
          .join("")}</dl>
      </div>`)
    .join("");
}

/* Programm: was als Nächstes ansteht (inhalt/programm.json).
   Termine mit «bis»-Datum verschwinden am Tag danach von selbst.
   Öffentlich erst, wenn im Admin «Programm öffentlich zeigen» an ist (in ?vorschau/?ansicht immer). */
function programmTermine() {
  const heute = new Date().toISOString().slice(0, 10);
  return (PROGRAMM.termine || []).filter((t) => t.titel && (!t.bis || String(t.bis).slice(0, 10) >= heute));
}
/* Vergangene Termine erscheinen darunter unter «Vorbei», neueste zuerst */
function programmVorbei() {
  const heute = new Date().toISOString().slice(0, 10);
  return (PROGRAMM.termine || []).filter((t) => t.titel && t.bis && String(t.bis).slice(0, 10) < heute)
    .sort((a, b) => String(b.bis).localeCompare(String(a.bis)));
}
const programmSichtbar = () => (programmTermine().length + programmVorbei().length) > 0 && (PROGRAMM.zeigen || VORSCHAU || ANSICHT);

/* «Fr 4.12.» → Wochentag und Datum auf zwei Zeilen (besser lesbar) */
function programmWann(w) {
  const m = String(w || "").match(/^((?:Mo|Di|Mi|Do|Fr|Sa|So|Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:[\/–-](?:Mo|Di|Mi|Do|Fr|Sa|So|Mon|Tue|Wed|Thu|Fri|Sat|Sun))?)\s+(.+)$/);
  return m ? `<span class="programm-tag">${esc(m[1])}</span><span class="programm-datum">${esc(m[2])}</span>` : esc(w || "");
}
function oeffneProgramm() {
  const zeile = (t) => {
    const p = t.projekt && [...sichtbare, ...archiv].find((x) => x.id === t.projekt);
    const inhalt = `
      <span class="programm-wann">${programmWann(t.wann)}</span>
      <span class="archiv-titel">${esc(t.titel)}${t.wo ? `<span class="programm-wo">${esc(t.wo)}</span>` : ""}</span>
      <span class="archiv-unter">${esc(t.info || "")}</span>`;
    return p
      ? `<a class="programm-zeile" href="#${esc(p.id)}">${inhalt}</a>`
      : `<div class="programm-zeile">${inhalt}</div>`;
  };
  const zeilen = programmTermine().map(zeile).join("");
  const vorbei = programmVorbei().map(zeile).join("");
  zeigeDetail(`
    <div class="archiv programm">
      <h1>${esc(PROGRAMM.titel || tx("programm"))}</h1>
      <p class="unter">${esc(PROGRAMM.intro || "")}</p>
      ${zeilen ? `<div class="archiv-liste">${zeilen}</div>` : ""}
      ${vorbei ? `<h2 class="mono programm-vorbei-titel">${tx("vorbei")}</h2><div class="archiv-liste programm-vorbei">${vorbei}</div>` : ""}
    </div>`, PROGRAMM.titel || tx("programm"));
}

/* Presse: Medienberichte (inhalt/presse.json), neueste zuerst, Links öffnen den Artikel.
   Öffentlich erst mit «zeigen» (in ?vorschau/?ansicht immer). */
const presseBerichte = () => (PRESSE.berichte || []).filter((b) => b.titel && b.link)
  .sort((a, b) => String(b.datum || "").localeCompare(String(a.datum || "")));
const presseSichtbar = () => presseBerichte().length > 0 && (PRESSE.zeigen || VORSCHAU || ANSICHT);
function datumKurz(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso || "");
  return EN ? `${+m[3]} ${["January","February","March","April","May","June","July","August","September","October","November","December"][+m[2] - 1]} ${m[1]}` : `${+m[3]}.${+m[2]}.${m[1]}`;
}
function oeffnePresse() {
  const zeilen = presseBerichte().map((b) => `
    <a class="programm-zeile" href="${esc(b.link)}" target="_blank" rel="noopener">
      <span class="programm-wann">${esc(datumKurz(b.datum))} · ${esc(b.medium || "")}</span>
      <span class="archiv-titel">${esc(b.titel)}</span>
      <span class="archiv-unter">${esc(b.text || "")}</span>
    </a>`).join("");
  zeigeDetail(`
    <div class="archiv programm">
      <h1>${esc(PRESSE.titel || tx("presse"))}</h1>
      <p class="unter">${esc(PRESSE.intro || "")}</p>
      <div class="archiv-liste">${zeilen}</div>
    </div>`, PRESSE.titel || tx("presse"));
}

function oeffneDanke() {
  /* mit eigenen Seiten: Namen führen auf #netzwerk/<name> statt direkt auf die Webseite */
  const gruppen = netzwerkSeiten()
    ? (DANKE.gruppen || []).map((g) => ({ ...g, eintraege: (g.eintraege || []).map((e) => ({ ...e, link: "#netzwerk/" + netzSlug(e.name) })) }))
    : DANKE.gruppen;
  zeigeDetail(`
    <div class="archiv danke">
      <h1>${esc(DANKE.titel || tx("danke"))}</h1>
      <p class="unter">${esc(DANKE.intro || "")}</p>
      <div class="danke-gruppen">${listenHtml(gruppen)}</div>
    </div>`, DANKE.titel || tx("danke"));
}

/* ---------- Netzwerk: eigene Seite pro Name (#netzwerk/<name>) ----------
   Zeigt Rolle, Webseite und bei welchen Projekten jemand mitgewirkt hat.
   Gefunden wird automatisch über den Namen oder die gleiche Webseite in den Listen der Projekte;
   zusätzlich kann im Admin pro Eintrag «projekte» (IDs) gesetzt werden.
   Öffentlich erst mit «seiten_zeigen: true» in danke.json (in ?vorschau/?ansicht immer). */
function netzwerkSeiten() { return !!(DANKE.seiten_zeigen || VORSCHAU || ANSICHT); }
function netzNorm(s) {
  return String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}
function netzSlug(s) {
  return String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function netzHost(link) {
  try { return /^https?:/.test(link || "") ? new URL(link).hostname.replace(/^www\./, "") : ""; } catch (e) { return ""; }
}
function netzPasst(netz, eintrag) {
  const h1 = netzHost(netz.link), h2 = netzHost(eintrag.link);
  if (h1 && h1 === h2) return true;
  const a = netzNorm(netz.name), b = netzNorm(eintrag.name);
  if (!a || !b) return false;
  if (a === b) return true;
  return (a.length >= 5 && b.includes(a)) || (b.length >= 5 && a.includes(b));
}
function netzEintrag(slug) {
  for (const g of DANKE.gruppen || []) for (const e of g.eintraege || []) if (netzSlug(e.name) === slug) return e;
  return null;
}
function netzProjekte(e) {
  const fest = [].concat(e.projekte || []).map(String);
  const treffer = [];
  [...sichtbare, ...archiv].forEach((p) => {
    let rolle = null;
    (p.listen || []).forEach((l) => (l.eintraege || []).forEach((x) => {
      if (rolle === null && netzPasst(e, x)) rolle = x.rolle || "";
    }));
    if (rolle === null && fest.includes(p.id)) rolle = "";
    if (rolle !== null) treffer.push({ p, rolle });
  });
  return treffer;
}
function oeffneNetzwerkEintrag(e) {
  const treffer = netzProjekte(e);
  const zeilen = treffer.map(({ p, rolle }) => `
    <a class="archiv-zeile" href="#${esc(p.id)}">
      ${p.cover ? `<img src="${esc(pfad(p.cover))}" alt="">` : `<span class="archiv-leer"></span>`}
      <span class="archiv-titel">${nummer(p) ? `<span class="mono archiv-nr">${esc(nummer(p))}</span>` : ""}${esc(p.titel)}</span>
      <span class="archiv-unter">${esc(rolle || p.untertitel || "")}</span>
    </a>`).join("");
  const web = e.link && !String(e.link).startsWith("#")
    ? `<p class="netz-web"><a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(netzHost(e.link) || e.link)} ↗</a></p>` : "";
  zeigeDetail(`
    <div class="archiv netz">
      <p class="netz-zurueck"><a href="#danke">← ${esc(DANKE.titel || tx("danke"))}</a></p>
      <h1>${esc(e.name)}</h1>
      ${e.rolle ? `<p class="unter">${esc(e.rolle)}</p>` : ""}
      ${web}
      ${zeilen ? `<h2 class="mono netz-titel">${tx("mitgewirkt")}</h2><div class="archiv-liste">${zeilen}</div>` : ""}
    </div>`, e.name);
}

/* Impressum & Datenschutz (Angaben aus dem Handelsregister Basel-Stadt) */
function oeffneImpressum() {
  if (EN) return oeffneImpressumEn();
  zeigeDetail(`
    <div class="archiv impressum">
      <h1>Impressum &amp; Datenschutz</h1>
      <div class="liste"><h2 class="mono">Betrieb</h2>
        <p>Zum Schwarzen Bären wird betrieben von der</p>
        <p><a href="https://www.baerimschafspelz.ch" target="_blank" rel="noopener">Bär im Schafspelz GmbH</a><br>
        Sperrstrasse 91, 4057 Basel<br>
        <a href="mailto:info@baerimschafspelz.ch">info@baerimschafspelz.ch</a><br>
        UID: CHE-390.420.636</p>
        <p>Geschäftsführung: Christoph Schön (Vorsitz), Nora Garberson, Valentin Ismail, Thomas Keller</p>
        <p>Mehr über uns: <a href="https://www.baerimschafspelz.ch" target="_blank" rel="noopener">baerimschafspelz.ch</a></p>
      </div>
      <div class="liste"><h2 class="mono">Datenschutz</h2>
        <p>Verantwortlich ist die Bär im Schafspelz GmbH, Adresse oben.</p>
        <p>Wir sammeln über diese Seite keine Daten über euch, ausser ihr meldet euch für den Newsletter an${clubkarteDatenschutz() ? " oder bestellt eine Clubkarte" : ""}. Es gibt keine Cookies und kein Tracking. Die Schriften liegen auf unserem eigenen Server.</p>
        <p>Musik und Filme: Auf einigen Projektseiten gibt es Musik von Spotify und Filme von YouTube. Diese Player laden erst, wenn ihr auf den Play-Knopf klickt. Erst dann werden Daten (zum Beispiel eure IP-Adresse) an Spotify oder YouTube (Google) übertragen, und diese können Cookies setzen. Es gelten die Datenschutzbestimmungen von <a href="https://www.spotify.com/ch-de/legal/privacy-policy/" target="_blank" rel="noopener">Spotify</a> und <a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noopener">Google</a>.</p>
        ${KONTAKT.newsletter ? `<p>Newsletter: Wenn ihr euch anmeldet, speichern wir Vorname, Name und E-Mail-Adresse bei ${esc(newsletterAnbieter())}, nur um euch den Newsletter zu schicken.${newsletterAnbieter() === "MailerLite" ? " MailerLite speichert die Daten in der EU." : ""} Abmelden könnt ihr euch jederzeit über den Link in jedem Newsletter, dann löschen wir eure Angaben.</p>` : ""}
        ${clubkarteDatenschutz() ? `<p>Clubkarte: Wenn ihr eine Clubkarte bestellt, speichern wir Name, Adresse, E-Mail-Adresse, Telefon (falls angegeben) und Betrag ${clubkarteDatenschutz() === "Google" ? "in unserer Mitgliederliste (Google Tabelle, Google Workspace)" : "bei " + esc(clubkarteDatenschutz())}${clubkarteDatenschutz() === "MailerLite" ? " (in der EU)" : ""}, nur um die Karte abzuwickeln und euer Guthaben zu führen. Wer zusätzlich das Häkchen beim Newsletter setzt, wird auch für den Newsletter angemeldet (siehe oben).</p>` : ""}
        <p>Die Seite wird bei Vercel Inc. gehostet. Beim Aufruf speichert Vercel technisch notwendige Angaben wie IP-Adresse und Zeitpunkt, um die Seite auszuliefern und vor Missbrauch zu schützen.</p>
        <p>Wenn ihr uns eine Mail schreibt, verwenden wir eure Angaben nur, um zu antworten. Unsere Mails laufen über Google Workspace.</p>
        <p>Fragen dazu: <a href="mailto:info@baerimschafspelz.ch">info@baerimschafspelz.ch</a></p>
      </div>
    </div>`, "Impressum & Datenschutz");
}

function oeffneImpressumEn() {
  zeigeDetail(`
    <div class="archiv impressum">
      <h1>Imprint &amp; privacy</h1>
      <div class="liste"><h2 class="mono">Operator</h2>
        <p>Zum Schwarzen Bären is run by</p>
        <p><a href="https://www.baerimschafspelz.ch" target="_blank" rel="noopener">Bär im Schafspelz GmbH</a><br>
        Sperrstrasse 91, 4057 Basel, Switzerland<br>
        <a href="mailto:info@baerimschafspelz.ch">info@baerimschafspelz.ch</a><br>
        UID: CHE-390.420.636</p>
        <p>Management: Christoph Schön (chair), Nora Garberson, Valentin Ismail, Thomas Keller</p>
        <p>More about us: <a href="https://www.baerimschafspelz.ch" target="_blank" rel="noopener">baerimschafspelz.ch</a></p>
      </div>
      <div class="liste"><h2 class="mono">Privacy</h2>
        <p>The controller is Bär im Schafspelz GmbH, address above.</p>
        <p>We do not collect any data about you through this site unless you sign up for the newsletter${clubkarteDatenschutz() ? " or order a club card" : ""}. There are no cookies and no tracking. The fonts are hosted on our own server.</p>
        <p>Music and films: some project pages include music from Spotify and films from YouTube. These players only load when you click the play button. Only then is data (for example your IP address) sent to Spotify or YouTube (Google), and they may set cookies. The privacy policies of <a href="https://www.spotify.com/ch-en/legal/privacy-policy/" target="_blank" rel="noopener">Spotify</a> and <a href="https://policies.google.com/privacy?hl=en" target="_blank" rel="noopener">Google</a> apply.</p>
        ${KONTAKT.newsletter ? `<p>Newsletter: when you sign up, we store your first name, last name and email address with ${esc(newsletterAnbieter())}, solely to send you the newsletter.${newsletterAnbieter() === "MailerLite" ? " MailerLite stores the data in the EU." : ""} You can unsubscribe at any time via the link in every newsletter; we then delete your details.</p>` : ""}
        ${clubkarteDatenschutz() ? `<p>Club card: when you order a club card, we store your name, address, email address, phone (if given) and amount ${clubkarteDatenschutz() === "Google" ? "in our member list (Google Sheet, Google Workspace)" : "with " + esc(clubkarteDatenschutz())}${clubkarteDatenschutz() === "MailerLite" ? " (in the EU)" : ""}, solely to handle the card and keep track of your credit. If you also tick the newsletter box, you will be signed up for the newsletter as well (see above).</p>` : ""}
        <p>The site is hosted by Vercel Inc. When you visit, Vercel stores technically necessary information such as IP address and time in order to deliver the site and protect it from abuse.</p>
        <p>If you send us an email, we only use your details to reply. Our email runs on Google Workspace.</p>
        <p>Questions: <a href="mailto:info@baerimschafspelz.ch">info@baerimschafspelz.ch</a></p>
      </div>
    </div>`, "Imprint & privacy");
}

/* ---------- Newsletter ----------
   Im Admin unter Kontakt die Formular-Adresse des Anbieters eintragen (Mailchimp oder MailerLite).
   Leer = kein Newsletter-Link (ausser in der Vorschau). Ein Willkommensmail verschickt der Anbieter (Automation). */
function newsletterAnbieter(adresse = KONTAKT.newsletter) {
  const u = String(adresse || "");
  if (/list-manage\.com/.test(u)) return "Mailchimp";
  if (/mailerlite\.com/.test(u)) return "MailerLite";
  if (/script\.google(usercontent)?\.com/.test(u)) return "Google";
  return u ? tx("anbieter") : "";
}

function oeffneNewsletter() {
  const bereit = !!KONTAKT.newsletter;
  const K = KONTAKT;
  const bild = K.newsletter_bild
    ? `<div class="detail-bilder"><figure><img src="${esc(pfad(K.newsletter_bild))}" alt=""></figure></div>` : "";
  zeigeDetail(`
    <div class="detail-text newsletter">
      <p class="mono" style="color:var(--grau);margin:0 0 14px">${esc(K.newsletter_uebertitel || "Newsletter")}</p>
      <h1>${esc(K.newsletter_titel || tx("nlTitel"))}</h1>
      <p class="unter">${esc(K.newsletter_untertitel || tx("nlUnter"))}</p>
      ${absaetze(K.newsletter_text || tx("nlText"))}
      <div class="liste">
        <h2 class="mono">${tx("anmeldung")}</h2>
        <form class="nl-formular" id="nl-formular" novalidate>
          <label class="zeile"><span>${tx("vorname")}</span><input name="vorname" autocomplete="given-name" required></label>
          <label class="zeile"><span>${tx("name")}</span><input name="name" autocomplete="family-name"></label>
          <label class="zeile"><span>${tx("mail")}</span><input name="mail" type="email" autocomplete="email" required></label>
          <input class="nl-falle" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button type="submit"${bereit ? "" : " disabled"}>${tx("anmelden")}</button>
          <p class="nl-meldung" id="nl-meldung" role="status">${bereit ? "" : tx("nichtVerbunden")}</p>
        </form>
      </div>
      <p class="mono nl-klein">${tx("abmelden")} <a href="#impressum">${tx("datenschutz")}</a>.</p>
    </div>${bild}`, "Newsletter");
  if (bereit) $("#nl-formular").addEventListener("submit", sendeNewsletter);
}

/* gemeinsam für Newsletter und Clubkarte: Felder lesen (getrimmt), Spam-Falle ausgefüllt = null */
function formularDaten(e) {
  e.preventDefault();
  const d = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, String(v).trim()]));
  return d.website ? null : d;
}
/* Knopf sperren, «sendet …» zeigen; fertig/fehler setzen die Meldung und geben den Knopf frei */
function formularSendet(f, meldung) {
  const knopf = f.querySelector("button");
  knopf.disabled = true;
  meldung.textContent = tx("sendet");
  return {
    fertig: (text) => { f.reset(); meldung.textContent = text; knopf.disabled = false; },
    fehler: (text) => { meldung.textContent = text || tx("fehler"); knopf.disabled = false; }
  };
}
/* MailerLite und andere: Formular direkt an den Anbieter schicken (Antwort nicht lesbar, no-cors) */
function sendeMailerLite(url, felder, status, danke) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(felder)) fd.append(`fields[${k}]`, v);
  fd.append("ml-submit", "1");
  fd.append("anticsrf", "true");
  fetch(url, { method: "POST", body: fd, mode: "no-cors" }).then(() => status.fertig(danke), () => status.fehler());
}

function sendeNewsletter(e) {
  const f = e.target, meldung = $("#nl-meldung");
  const d = formularDaten(e);
  if (!d) return; // Spam-Falle
  if (!d.vorname || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.mail)) {
    meldung.textContent = tx("pruefen");
    return;
  }
  const status = formularSendet(f, meldung);
  const danke = EN
    ? `Thank you, you are subscribed with ${d.mail}. A short welcome email is on its way. If it doesn't arrive, check your spam folder or check the address and sign up again.`
    : `Danke, du bist angemeldet mit ${d.mail}. Gleich kommt ein kurzes Willkommensmail. Falls nicht: Schau im Spam nach oder prüf die Adresse und melde dich nochmals an.`;
  const url = String(KONTAKT.newsletter);

  if (newsletterAnbieter() === "Mailchimp") {
    /* Mailchimp: Antwort per JSONP, damit man auf der Seite bleibt */
    const cb = "nl" + Date.now();
    const q = new URLSearchParams({ EMAIL: d.mail, FNAME: d.vorname, LNAME: d.name || "" });
    const s = document.createElement("script");
    window[cb] = (r) => {
      delete window[cb]; s.remove();
      if (r && r.result === "success") return status.fertig(danke);
      const msg = String((r && r.msg) || "");
      if (/already subscribed|bereits/i.test(msg)) return status.fehler(tx("schonDa"));
      status.fehler();
    };
    s.src = url.replace("/post?", "/post-json?") + "&" + q + "&c=" + cb;
    s.onerror = () => status.fehler();
    document.body.appendChild(s);
    return;
  }

  sendeMailerLite(url, { email: d.mail, name: d.vorname, last_name: d.name || "" }, status, danke);
}

/* ---------- Clubkarte: Bestellformular auf der Projektseite (id «clubkarte») ----------
   Im Admin unter Kontakt die MailerLite-Formular-Adresse eintragen (Feld clubkarte_formular).
   Öffentlich erst mit Adresse UND Schalter clubkarte_formular_zeigen; in der Vorschau immer
   (ohne Adresse mit Hinweis). Felder bei MailerLite: siehe LIESMICH.md.
   Bezahlung und Übergabe klären wir danach persönlich. */
/* Projekttext als Entwurf: Feld text_entwurf (+ _en) ersetzt in ?vorschau/?ansicht den Text.
   Öffentlich bleibt «text», bis der Entwurf freigegeben (nach «text» kopiert) wird.
   Bei der Clubkarte erscheint der Entwurf öffentlich automatisch zusammen mit dem Formular.
   Eine Zeile «[formular]» im Text setzt dort das Clubkarte-Formular ein (sonst am Schluss). */
function projektText(p) {
  const entwurfAn = p.text_entwurf && (VORSCHAU || ANSICHT || (p.id === "clubkarte" && clubkarteOeffentlich()));
  return entwurfAn ? p.text_entwurf : p.text;
}
function textMitFormular(p) {
  const text = projektText(p) || "";
  const form = p.id === "clubkarte" ? clubkarteHtml() : "";
  const teile = text.split(/\n\s*\[formular\]\s*(?:\n|$)/);
  if (teile.length > 1) return absaetze(teile[0]) + form + absaetze(teile.slice(1).join("\n\n"));
  return absaetze(text) + form;
}
function clubkarteOeffentlich() {
  return !!(KONTAKT.clubkarte_formular && KONTAKT.clubkarte_formular_zeigen);
}
function clubkarteHtml() {
  const bereit = !!KONTAKT.clubkarte_formular;
  if (!(clubkarteOeffentlich() || VORSCHAU || ANSICHT)) return "";
  const K = KONTAKT;
  return `
      <div class="liste clubkarte-bestellen">
        <h2 class="mono">${esc(K.clubkarte_formular_titel || tx("ckTitel"))}</h2>
        ${absaetze(K.clubkarte_formular_text || tx("ckText"))}
        <form class="nl-formular" id="ck-formular" novalidate>
          <div class="zeile ck-wahl ck-anrede" role="radiogroup" aria-label="${tx("ckAnrede")}"><span>${tx("ckAnrede")}</span><div>
            <label class="ck-option"><input type="radio" name="anrede" value="Liebe" required><span>${tx("ckLiebe")}</span></label>
            <label class="ck-option"><input type="radio" name="anrede" value="Lieber"><span>${tx("ckLieber")}</span></label>
            <label class="ck-option"><input type="radio" name="anrede" value="Hallo"><span>${tx("ckHallo")}</span></label>
          </div></div>
          <label class="zeile"><span>${tx("vorname")}</span><input name="vorname" autocomplete="given-name" required></label>
          <label class="zeile"><span>${tx("ckNachname")}</span><input name="nachname" autocomplete="family-name" required></label>
          <label class="zeile"><span>${tx("mail")}</span><input name="mail" type="email" autocomplete="email" required></label>
          <label class="zeile"><span>${tx("ckMail2")}</span><input name="mail2" type="email" autocomplete="off" required></label>
          <label class="zeile"><span>${tx("ckTelefon")}</span><input name="telefon" type="tel" autocomplete="tel" placeholder="${tx("ckFreiwillig")}"></label>
          <label class="zeile"><span>${tx("ckStrasse")}</span><input name="adresse" autocomplete="street-address" required></label>
          <label class="zeile"><span>${tx("ckOrt")}</span><input name="ort" autocomplete="address-level2" required></label>
          <label class="zeile"><span>${tx("ckBetrag")}</span><input name="betrag" type="number" inputmode="numeric" min="200" step="10" placeholder="${tx("ckAb")}" required></label>
          <input type="hidden" name="bezahlung" value="Rechnung">
          <p class="zeile ck-hinweis"><span>${tx("ckZahlung")}</span><span>${tx("ckRechnungText")}</span></p>
          <label class="zeile"><span>${tx("ckNachricht")}</span><textarea name="nachricht" rows="3" placeholder="${tx("ckFreiwillig")}"></textarea></label>
          ${KONTAKT.newsletter ? `<label class="haken"><input type="checkbox" name="newsletter" value="ja"><span>${tx("ckNewsletter")}</span></label>` : ""}
          <input class="nl-falle" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button type="submit"${bereit ? "" : " disabled"}>${tx("ckKnopf")}</button>
          <p class="nl-meldung" id="ck-meldung" role="status">${bereit ? "" : tx("nichtVerbunden")}</p>
        </form>
        <p class="mono nl-klein">${tx("ckKlein")} <a href="#impressum">${tx("datenschutz")}</a>.</p>
        ${clubkarteZahlungHtml()}
      </div>`;
}
/* Bezahlung: Wahl im Formular (Rechnung oder bar). Twint folgt später:
   sobald im CMS unter Kontakt «zahlung_twint» (Link) steht, erscheint er hier. Ohne Eintrag: nichts. */
function clubkarteZahlungHtml() {
  const K = KONTAKT;
  if (K.zahlung_twint) return `<p class="mono nl-klein">Twint: ${/^https?:/.test(K.zahlung_twint)
    ? `<a href="${esc(K.zahlung_twint)}" target="_blank" rel="noopener">${EN ? "Pay with Twint" : "Mit Twint bezahlen"}</a>`
    : esc(K.zahlung_twint)}</p>`;
  return ""; // Twint noch nicht (vielleicht später): kein Hinweis
}
/* Stand an der Adväntsgass: Hinweis bei «Bar» bis und mit 23.12.2026 */
function standOffen() {
  return new Date() < new Date("2026-12-24T00:00:00+01:00");
}
/* Anbieter für den Satz im Datenschutz: öffentlich nur, wenn das Formular öffentlich ist;
   in der Vorschau immer (ohne Adresse: geplant ist MailerLite) */
function clubkarteDatenschutz() {
  if (!(clubkarteOeffentlich() || VORSCHAU || ANSICHT)) return "";
  return KONTAKT.clubkarte_formular ? newsletterAnbieter(KONTAKT.clubkarte_formular) : "Google";
}

/* Pflichtfelder prüfen: Liste [name, fehlt?, Text] der fehlenden */
function clubkarteFehlt(d) {
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.mail || "");
  return [
    ["anrede", !d.anrede, tx("ckAnrede")],
    ["vorname", !d.vorname, tx("vorname")],
    ["nachname", !d.nachname, tx("ckNachname")],
    ["mail", !mailOk, tx("ckMailUngueltig")],
    ["mail2", mailOk && (d.mail2 || "").trim().toLowerCase() !== d.mail.trim().toLowerCase(), d.mail2 ? tx("ckMailGleich") : tx("ckMail2")],
    ["adresse", !d.adresse, tx("ckStrasse")],
    ["ort", !d.ort, tx("ckOrt")],
    ["betrag", !(Number(d.betrag) >= 200), tx("ckBetragAb")],
    ["bezahlung", false, tx("ckZahlung")]   // nur noch Rechnung (Bar nur persönlich über Slack)
  ].filter((x) => x[1]);
}

function sendeClubkarte(e) {
  const f = e.target, meldung = $("#ck-meldung");
  const d = formularDaten(e);
  if (!d) return; // Spam-Falle
  /* fehlende Angaben: Zeilen markieren, erste fokussieren, Liste in der Meldung */
  const fehlt = clubkarteFehlt(d);
  f.querySelectorAll(".fehlt").forEach((z) => z.classList.remove("fehlt"));
  if (fehlt.length) {
    fehlt.forEach(([name]) => { const el = f.querySelector(`[name="${name}"]`); if (el) el.closest(".zeile").classList.add("fehlt"); });
    meldung.classList.add("ck-fehler");
    meldung.textContent = tx("ckFehlt") + " " + fehlt.map((x) => x[2]).join(", ");
    const erstes = f.querySelector(`[name="${fehlt[0][0]}"]`);
    if (erstes) erstes.focus({ preventScroll: true });
    (erstes ? erstes.closest(".zeile") : meldung).scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  meldung.classList.remove("ck-fehler");
    /* freiwilliges Häkchen: zusätzlich beim Newsletter anmelden (eigene Anfrage, Antwort egal) */
  if (d.newsletter && KONTAKT.newsletter && newsletterAnbieter() === "MailerLite") {
    const nl = new FormData();
    nl.append("fields[email]", d.mail); nl.append("fields[name]", d.vorname); nl.append("fields[last_name]", d.nachname);
    nl.append("ml-submit", "1"); nl.append("anticsrf", "true");
    fetch(String(KONTAKT.newsletter), { method: "POST", body: nl, mode: "no-cors" }).catch(() => {});
  }
  const url = String(KONTAKT.clubkarte_formular);
  /* Google Tabelle (Apps Script, werkzeug/clubkarte-apps-script.gs): Antwort enthält die Kartennummer */
  if (newsletterAnbieter(url) === "Google") {
    const status = formularSendet(f, meldung);
    fetch(url, { method: "POST", body: JSON.stringify({
      anrede: d.anrede, vorname: d.vorname, nachname: d.nachname, mail: d.mail, telefon: d.telefon || "", adresse: d.adresse, ort: d.ort,
      betrag: d.betrag, bezahlung: d.bezahlung, nachricht: d.nachricht || "", newsletter: !!d.newsletter, website: d.website || ""
    }) })
      .then((r) => r.json())
      .then((r) => {
        if (!r || !r.ok) return status.fehler(r && r.fehler && r.fehler !== "intern" ? tx("ckPruefen") : "");
        if (!r.nummer) return status.fertig(KONTAKT.clubkarte_formular_danke || tx("ckDanke"));
        status.fertig("");
        clubkarteDanke(f, d, r.nummer);
      })
      .catch(() => status.fehler());
    return;
  }
  /* MailerLite: eigene Felder adresse, ort, betrag, nachricht */
  sendeMailerLite(url, {
    email: d.mail, name: d.vorname, last_name: d.nachname, anrede: d.anrede,
    phone: d.telefon || "", adresse: d.adresse, ort: d.ort, betrag: d.betrag, bezahlung: d.bezahlung, nachricht: d.nachricht || ""
  }, formularSendet(f, meldung), KONTAKT.clubkarte_formular_danke || tx("ckDanke"));
}

/* Abschluss nach der Bestellung: Formular ausblenden, Danke-Kasten mit Kartennummer zeigen */
function clubkarteDanke(f, d, nummer) {
  const ersetze = (t) => t.replaceAll("{nr}", esc(nummer)).replaceAll("{mail}", esc(d.mail))
    .replaceAll("{betrag}", esc(Number(d.betrag).toFixed(2)));
  const text = d.bezahlung === "Bar"
    ? tx("ckDankeBarText") + (standOffen() ? " " + tx("ckStand") : "")
    : tx("ckDankeRechnungText");
  const kasten = document.createElement("div");
  kasten.className = "ck-danke";
  kasten.setAttribute("role", "status");
  kasten.innerHTML = `<p class="ck-danke-titel">${tx("ckDankeTitel")}</p>
    <p class="ck-danke-nr">${ersetze(tx("ckDankeNummer"))}</p>
    <p>${ersetze(text)}</p>
    <p class="ck-danke-klein">${tx("ckDankeSpam")}</p>
    <button type="button" class="ck-noch-eine">${tx("ckNochEine")}</button>`;
  f.hidden = true;
  f.parentNode.insertBefore(kasten, f);
  kasten.querySelector(".ck-noch-eine").addEventListener("click", () => { kasten.remove(); f.hidden = false; });
  kasten.scrollIntoView({ behavior: "smooth", block: "center" });
}

function zeigeDetail(html, titel) {
  $("#detail-inhalt").innerHTML = html;
  starteVideos($("#detail-inhalt"));
  const detail = $("#detail");
  if (detail.hidden) letzterFokus = document.activeElement;
  detail.hidden = false;
  detail.scrollTop = 0;
  document.body.style.overflow = "hidden";
  document.title = `${titel} · ${KONTAKT.name}`;
  $("#zurueck").focus({ preventScroll: true });
}

function oeffneArchiv() {
  const zeilen = archiv.map((p) => `
    <a class="archiv-zeile" href="#${esc(p.id)}">
      ${p.cover ? `<img src="${esc(pfad(p.cover))}" alt="">` : `<span class="archiv-leer"></span>`}
      <span class="archiv-titel">${nummer(p) ? `<span class="mono archiv-nr">${esc(nummer(p))}</span>` : ""}${esc(p.titel)}</span>
      <span class="archiv-unter">${esc(p.untertitel || "")}</span>
    </a>`).join("");
  zeigeDetail(`
    <div class="archiv">
      <h1>${tx("archiv")}</h1>
      <p class="unter">${tx("archivUnter")}</p>
      <div class="archiv-liste">${zeilen}</div>
    </div>`, tx("archiv"));
}

/* Musik und Filme im Projekt (Feld «medien»: Liste mit titel + link zu Spotify oder YouTube).
   Die Player laden erst nach einem Klick auf den Play-Knopf, vorher gibt es keine Verbindung
   zu Spotify oder YouTube (kein Tracking, solange niemand klickt). Siehe auch Datenschutz. */
function spotifyEmbed(url) {
  const m = String(url || "").match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(artist|album|track|playlist|episode|show)\/([A-Za-z0-9]+)/);
  if (!m) return "";
  const dunkel = document.documentElement.classList.contains("nacht");
  return `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator${dunkel ? "&theme=0" : ""}`;
}
function youtubeEmbed(url) {
  const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0` : "";
}
function musikHtml(p) {
  return (p.medien || []).map((m) => {
    const art = spotifyEmbed(m.link) ? "spotify" : youtubeEmbed(m.link) ? "youtube" : "";
    if (!art) return "";
    const dienst = art === "spotify" ? "Spotify" : "YouTube";
    return `<div class="musik" data-art="${art}" data-url="${esc(m.link)}">
      <button class="musik-knopf" type="button"><span class="musik-punkt" aria-hidden="true"></span><span>${esc(m.titel || (art === "spotify" ? tx("musik") : tx("filmAnsehen")))}</span></button>
      <p class="musik-hinweis mono">${tx("player")} ${dienst}.</p>
    </div>`;
  }).join("");
}
function starteMusik(knopf) {
  const box = knopf.closest(".musik");
  box.innerHTML = box.dataset.art === "youtube"
    ? `<iframe class="film-player" src="${esc(youtubeEmbed(box.dataset.url))}" title="YouTube"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`
    : `<iframe class="musik-player" src="${esc(spotifyEmbed(box.dataset.url))}" height="152" loading="lazy" title="Spotify"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;
}

function oeffne(p) {
  const imArchiv = status(p) === "archiv";
  const nr = nummer(p);

  const liste = listenHtml(p.listen);
  const insta = p.instagram
    ? `<p class="insta"><a href="${esc(p.instagram)}" target="_blank" rel="noopener">${tx("instagram")}</a></p>`
    : "";

  const film = p.video ? `<figure>${videoHtml(p.video, p.cover, "")}</figure>` : "";
  const fotos = (p.bilder || []).filter((b) => b.bild && (!b.entwurf || VORSCHAU));
  const figur = (b, i) => `<figure data-kapitel="${esc(b.kapitel || "")}" data-stichworte="${esc((b.stichworte || []).join("|"))}">
          <img src="${esc(pfad(b.bild))}" alt="${esc(b.text || p.titel + " " + (i + 1))}" loading="lazy">
          <figcaption class="mono"><span>${nr ? nr + "–" : ""}${String(i + 1).padStart(2, "0")}</span>${b.text ? `<span>${esc(b.text)}</span>` : ""}</figcaption>
        </figure>`;
  const mitKapitel = kapitelAktiv(p, fotos);
  const bilder = film + (fotos.length
    ? (mitKapitel ? kapitelHtml(p, fotos, figur) : fotos.map(figur).join(""))
    : (film ? "" : `<figure>${cover({ ...p, cover: "" })}</figure>`));

  zeigeDetail(`
    <div class="detail-text">
      <p class="mono" style="color:var(--grau);margin:0 0 14px">${imArchiv
        ? `<a href="#archiv">${tx("archiv")}</a>${nr ? " · " + esc(nr) : ""}`
        : entwurf(p) ? `${tx("entwurfLang")}${nr ? " · " + esc(nr) : ""}`
        : `${tx("projekt")} ${esc(nr)}`}</p>
      <h1>${esc(p.titel)}</h1>
      <p class="unter">${esc(p.untertitel || "")}</p>
      ${textMitFormular(p)}
      ${musikHtml(p)}
      ${insta}
      ${liste}
    </div>
    <div class="detail-bilder">${bilder}</div>`, p.titel);
  if (mitKapitel) filterAnbinden();
  const ck = KONTAKT.clubkarte_formular && $("#ck-formular");
  if (ck) {
    ck.addEventListener("submit", sendeClubkarte);
    const weg = (e) => { const z = e.target.closest(".zeile"); if (z) z.classList.remove("fehlt"); };
    ck.addEventListener("input", weg);
    ck.addEventListener("change", weg);
    /* Betrag und Mail-Wiederholung gleich beim Verlassen des Felds prüfen */
    ck.addEventListener("focusout", (e) => {
      const n = e.target.name;
      if (!["betrag", "mail2"].includes(n) || !e.target.value.trim()) return;
      const d = Object.fromEntries([...new FormData(ck)].map(([k, v]) => [k, String(v).trim()]));
      const x = clubkarteFehlt(d).find((y) => y[0] === n);
      const meldung = $("#ck-meldung");
      e.target.closest(".zeile").classList.toggle("fehlt", !!x);
      if (x) { meldung.classList.add("ck-fehler"); meldung.textContent = x[2]; }
      else if (meldung.classList.contains("ck-fehler")) { meldung.classList.remove("ck-fehler"); meldung.textContent = ""; }
    });
  }
}

/* ---------- Kapitel und Stichworte bei den Fotos ----------
   Projekt-Feld «kapitel» [{id, titel, text}], pro Foto «kapitel» (id), «stichworte» (Liste), «entwurf» (nur in ?vorschau).
   Oben eine Filterzeile: Alle · Kapitel … und darunter die Stichworte. Die Nummern der Fotos bleiben gleich.
   Öffentlich erst mit «kapitel_zeigen: true» im Projekt (in ?vorschau/?ansicht immer). */
function kapitelAktiv(p, fotos) {
  return (p.kapitel || []).length > 0 && fotos.some((b) => b.kapitel || (b.stichworte || []).length)
    && !!(p.kapitel_zeigen || VORSCHAU || ANSICHT);
}
function kapitelHtml(p, fotos, figur) {
  const nummern = new Map(fotos.map((b, i) => [b, i]));
  const kap = (p.kapitel || []).filter((k) => fotos.some((b) => b.kapitel === k.id));
  const ohne = fotos.filter((b) => !kap.some((k) => k.id === b.kapitel));
  const stichworte = [];
  fotos.forEach((b) => (b.stichworte || []).forEach((s) => { if (s && !stichworte.includes(s)) stichworte.push(s); }));
  /* Reihenfolge der Stichwort-Knöpfe: zuerst wie im Projekt-Feld «stichworte», danach der Rest */
  const reihe = (p.stichworte || []).map(String);
  const rang = (s) => (reihe.indexOf(s) < 0 ? 999 : reihe.indexOf(s));
  stichworte.sort((x, y) => rang(x) - rang(y));
  const knopf = (typ, wert, text, aktiv) =>
    `<button type="button" class="filter-knopf${aktiv ? " aktiv" : ""}" data-typ="${typ}" data-wert="${esc(wert)}">${esc(text)}</button>`;
  const filter = `
    <div class="bilder-filter" role="group" aria-label="Fotos filtern">
      <div class="filter-zeile">${knopf("alle", "", tx("alle"), true)}${kap.map((k) => knopf("kapitel", k.id, k.titel)).join("")}</div>
      ${stichworte.length ? `<div class="filter-zeile filter-stichworte">${stichworte.map((s) => knopf("stichwort", s, s)).join("")}</div>` : ""}
    </div>`;
  const teile = kap.map((k) => `
    <div class="kapitel-kopf" data-kapitel="${esc(k.id)}">
      <h2>${esc(k.titel)}</h2>${k.text ? `<p>${esc(k.text)}</p>` : ""}
    </div>${fotos.filter((b) => b.kapitel === k.id).map((b) => figur(b, nummern.get(b))).join("")}`).join("");
  return filter + teile + ohne.map((b) => figur(b, nummern.get(b))).join("");
}
function filterAnbinden() {
  const box = $("#detail-inhalt .detail-bilder");
  if (!box) return;
  box.querySelectorAll(".filter-knopf").forEach((k) => k.addEventListener("click", () => {
    box.querySelectorAll(".filter-knopf").forEach((x) => x.classList.toggle("aktiv", x === k));
    const typ = k.dataset.typ, wert = k.dataset.wert;
    box.querySelectorAll("figure").forEach((f) => {
      const zeigen = typ === "alle"
        || (typ === "kapitel" && f.dataset.kapitel === wert)
        || (typ === "stichwort" && (f.dataset.stichworte || "").split("|").includes(wert));
      f.hidden = !zeigen;
    });
    box.querySelectorAll(".kapitel-kopf").forEach((h) => {
      h.hidden = typ === "stichwort" || ![...box.querySelectorAll(`figure[data-kapitel="${h.dataset.kapitel}"]`)].some((f) => !f.hidden);
    });
  }));
}

function schliesse() {
  $("#detail").hidden = true;
  document.body.style.overflow = "";
  document.title = KONTAKT.name;
  if (letzterFokus) letzterFokus.focus({ preventScroll: true });
}

/* Projekte haben eine eigene Adresse ohne # (z.B. /tapas), damit beim Teilen in WhatsApp & Co.
   das Bild des Projekts erscheint (siehe api/teilen.js). Intern läuft alles weiter über #. */
function aktuelleId() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h) return h;
  const pfad = location.pathname.replace(/^\/+|\/+$/g, "");
  return pfad && !pfad.includes("/") && !pfad.includes(".") ? decodeURIComponent(pfad) : "";
}

function adresse(ziel) {
  const url = ziel.startsWith("/") ? ziel + location.search : "/" + location.search + ziel;
  if (url === location.pathname + location.search + location.hash) return;
  try { history.replaceState(history.state, "", url); } catch (e) {}
}

function route() {
  const id = aktuelleId();
  if (id === "archiv" && archiv.length) { oeffneArchiv(); return adresse("#archiv"); }
  if (id === "impressum") { oeffneImpressum(); return adresse("#impressum"); }
  if (id === "newsletter" && (KONTAKT.newsletter || VORSCHAU || ANSICHT)) { oeffneNewsletter(); return adresse("#newsletter"); }
  if (id === "programm" && programmSichtbar()) { oeffneProgramm(); return adresse("#programm"); }
  if (id === "presse" && presseSichtbar()) { oeffnePresse(); return adresse("#presse"); }
  if (id === "danke" && DANKE.gruppen && DANKE.gruppen.length) { oeffneDanke(); return adresse("#danke"); }
  if (id.startsWith("netzwerk/") && netzwerkSeiten()) {
    const e = netzEintrag(id.slice(9));
    if (e) { oeffneNetzwerkEintrag(e); return adresse("#" + id); }
  }
  const p = [...sichtbare, ...archiv].find((x) => x.id === id);
  if (p) { oeffne(p); return adresse("/" + encodeURIComponent(p.id)); }
  schliesse();
  adresse("");
}

/* Laufschrift unter dem Namen (z.B. «In Entstehung · Work in Progress»):
   öffentlich nur, wenn im Admin «Laufschrift zeigen» an ist (in ?vorschau/?ansicht immer) */
function zeigeLaufschrift() {
  const fest = festtage() && String(KONTAKT.festtage_laufschrift || "").trim();
  const text = fest || String(KONTAKT.laufschrift || "").trim();
  if (!text || !(fest || KONTAKT.laufschrift_zeigen || VORSCHAU || ANSICHT)) return;
  const stueck = `<span>${esc(text)}</span>`.repeat(4);
  document.querySelectorAll(".laufschrift").forEach((el) => {   /* Startseite und Projekte */
    el.innerHTML = `<span class="laufschrift-band">${stueck}${stueck}</span>`;
    el.hidden = false;
  });
}

/* Weihnachtsanstrich: Festtags-Laufschrift, Gruss im Fuss, leiser Schnee.
   Öffentlich nur mit «festtage_zeigen», in ?vorschau/?ansicht immer; endet nach «festtage_bis».
   ?festtage zum Testen, ?ohnefesttage zum Abschalten. */
function festtage() {
  const q = new URLSearchParams(location.search);
  if (q.has("ohnefesttage")) return false;
  if (q.has("festtage")) return true;
  const bis = KONTAKT.festtage_bis ? new Date(KONTAKT.festtage_bis + "T23:59:59") : null;
  if (bis && new Date() > bis) return false;
  return !!(KONTAKT.festtage_zeigen || VORSCHAU || ANSICHT);
}

function starteSchnee() {
  if (!festtage() || KONTAKT.festtage_schnee === false) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas");
  c.className = "schnee";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const g = c.getContext("2d");
  let w, h, flocken = [];
  const neu = (oben) => ({
    x: Math.random() * w, y: oben ? -5 : Math.random() * h,
    r: 0.8 + Math.random() * 1.6, v: 0.25 + Math.random() * 0.45,
    p: Math.random() * 6.28, s: 0.3 + Math.random() * 0.5,
  });
  const groesse = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round(Math.min(70, w / 22));
    while (flocken.length < n) flocken.push(neu(false));
    flocken.length = n;
  };
  groesse();
  addEventListener("resize", groesse);
  const male = () => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--grau") || "#999";
    g.globalAlpha = 0.55;
    for (const f of flocken) {
      f.y += f.v; f.p += 0.01; f.x += Math.sin(f.p) * f.s * 0.3;
      if (f.y > h + 5) Object.assign(f, neu(true));
      g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.283); g.fill();
    }
    requestAnimationFrame(male);
  };
  requestAnimationFrame(male);
}

function zurStartseite() {
  try { history.pushState("", KONTAKT.name, "/" + location.search); }
  catch (e) { location.hash = ""; }
  route();
}

/* ---------- Start ---------- */

/* Schalter EN / DE neben dem Nacht-Symbol, und die festen Texte in index.html */
function zeigeSprachSchalter(erlaubt) {
  const knopf = $("#sprache-schalter");
  if (erlaubt) {
    knopf.hidden = false;
    knopf.textContent = EN ? "DE" : "EN";
    knopf.lang = EN ? "de" : "en";
    knopf.setAttribute("aria-label", EN ? "Auf Deutsch lesen" : "Read in English");
    knopf.addEventListener("click", () => {
      const q = new URLSearchParams(location.search);
      q.delete("lang");
      try { localStorage.setItem("sprache", EN ? "de" : "en"); }
      catch (e) { if (!EN) q.set("lang", "en"); }   /* ohne Speicher: Sprache in der Adresse mitgeben */
      const rest = q.toString().replace(/=(&|$)/g, "$1");
      location.href = location.pathname + (rest ? "?" + rest : "") + location.hash;
    });
  }
  if (!EN) return;
  $("#zurueck").textContent = tx("zurueck");
  $("#impressum-link").textContent = tx("impressum");
  $("#archiv-link").textContent = tx("archiv");
  $("#programm-link").textContent = tx("programm");
  $("#danke-link").textContent = tx("danke");
  $("#presse-link").textContent = tx("presse");
  $("#detail").setAttribute("aria-label", tx("projekt"));
  const nacht = $("#nacht-schalter");
  const nachtLabel = () => nacht.setAttribute("aria-label",
    document.documentElement.classList.contains("nacht") ? tx("zurTag") : tx("zurNacht"));
  nachtLabel();
  nacht.addEventListener("click", () => setTimeout(nachtLabel));
}

function zeigeBald() {
  document.title = KONTAKT.name;
  const zeilen = String(KONTAKT.bald_text || tx("bald")).trim().split(/\n\s*\n/)
    .map((t) => `<p>${esc(t).replace(/\n/g, "<br>")}</p>`).join("");
  document.body.innerHTML = `
    <main class="bald">
      <p class="wortmarke">${esc(KONTAKT.name)}</p>
      <div class="bald-text">${zeilen}</div>
      <p class="mono">${esc(KONTAKT.adresse || "")}</p>
    </main>`;
}

async function start() {
  const laden = (datei) => fetch(datei, { cache: "no-cache" }).then((r) => r.json());
  let pj;
  [pj, KONTAKT, DANKE, PROGRAMM, PRESSE] = await Promise.all([
    laden("inhalt/projekte.json"),
    laden("inhalt/kontakt.json"),
    laden("inhalt/danke.json").catch(() => ({})),
    laden("inhalt/programm.json").catch(() => ({})),
    laden("inhalt/presse.json").catch(() => ({}))
  ]);
  PROJEKTE = Array.isArray(pj) ? pj : pj.projekte || [];
  /* Video als Entwurf: nur in ?vorschau/?ansicht, öffentlich bleibt das Titelbild */
  if (!(VORSCHAU || ANSICHT)) PROJEKTE.forEach((p) => { if (p.video_entwurf) delete p.video; });

  /* Englisch: nur wenn gewählt und freigegeben */
  const englischErlaubt = !!(KONTAKT.englisch_zeigen || VORSCHAU || ANSICHT);
  EN = englischErlaubt && gewaehlteSprache() === "en";
  if (EN) [PROJEKTE, KONTAKT, DANKE, PROGRAMM, PRESSE].forEach(aufEnglisch);
  document.documentElement.lang = EN ? "en" : "de-CH";

  /* «Bald online»: Solange im Admin unter Kontakt «Bald-Seite» eingeschaltet ist,
     sehen Besucher*innen nur einen kurzen Gruss. Mit ?vorschau sieht man die ganze Seite. */
  if (KONTAKT.bald && !VORSCHAU && !ANSICHT) return zeigeBald();
  if (ANSICHT && KONTAKT.bald) document.head.insertAdjacentHTML("beforeend", '<meta name="robots" content="noindex">');
  sichtbare = PROJEKTE.filter((p) => status(p) === "aktuell" || (VORSCHAU && entwurf(p))).slice(0, POSITIONEN.length);
  HAUT = gewaehlteHaut();
  document.documentElement.classList.add("haut-" + HAUT);
  if (HAUT === "kleister") ABSTAND = -16;
  if (VORSCHAU) {
    document.body.classList.add("vorschau");
    document.querySelector('meta[name="robots"]') || document.head.insertAdjacentHTML("beforeend", '<meta name="robots" content="noindex">');
  }
  archiv = PROJEKTE.filter((p) => status(p) === "archiv");
  $("#archiv-link").hidden = archiv.length === 0;
  const programmLink = $("#programm-link");
  programmLink.hidden = !programmSichtbar();
  if (PROGRAMM.titel) programmLink.textContent = PROGRAMM.titel;
  $("#presse-link").hidden = !presseSichtbar();
  if (PRESSE.titel) $("#presse-link").textContent = PRESSE.titel;
  const dankeLink = $("#danke-link");
  dankeLink.hidden = !(DANKE.gruppen && DANKE.gruppen.length);
  if (DANKE.titel) dankeLink.textContent = DANKE.titel;

  zeigeSprachSchalter(englischErlaubt);

  zeigeHautSchalter();
  zeigeBilderSchalter();
  zeigeHuetteSchalter();
  if (nurBilder() || huette()) zeigeStartseite();
  else { bauBuehne(); starteVideos($("#buehne")); }
  verteileWennBereit();
  document.querySelectorAll("[data-name]").forEach((el) => (el.textContent = KONTAKT.name));
  $("#adresse").textContent = KONTAKT.adresse;
  if (KONTAKT.untertitel) $("#untertitel").textContent = KONTAKT.untertitel;
  $("#hinweis").textContent = (festtage() && KONTAKT.festtage_hinweis) || KONTAKT.hinweis || "";
  const mail = $("#mail");
  mail.textContent = KONTAKT.mail;
  mail.href = "mailto:" + KONTAKT.mail;
  const ig = $("#instagram");
  /* Instagram-Link im Fuss: öffentlich erst, wenn im Admin «Instagram-Link öffentlich zeigen» an ist */
  if (KONTAKT.instagram && (KONTAKT.instagram_zeigen || VORSCHAU || ANSICHT)) { ig.href = KONTAKT.instagram; ig.hidden = false; }
  $("#newsletter-link").hidden = !(KONTAKT.newsletter || VORSCHAU || ANSICHT);

  $("#zurueck").addEventListener("click", zurStartseite);
  $("#detail-inhalt").addEventListener("click", (e) => {
    const knopf = e.target.closest(".musik-knopf");
    if (knopf) starteMusik(knopf);
  });
  zeigeLaufschrift();
  starteSchnee();
  /* Klick auf «Zum Schwarzen Bären» (oben und im Projekt) = zurück zur Startseite */
  document.querySelectorAll("a.wortmarke").forEach((marke) => {
    marke.href = "/" + location.search;
    marke.addEventListener("click", (e) => { e.preventDefault(); zurStartseite(); });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#detail").hidden) $("#zurueck").click();
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);
  route();
}

start();
