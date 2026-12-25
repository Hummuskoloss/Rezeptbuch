// Klangfarben: Ablauf des Abends vom Einspielen im dunklen Saal bis zum fertigen Gemälde.

import { SECTIONS, SEC, KOMPONISTEN, KOMP, GEFUEHLE, ANFANG } from './besetzung.js';
import { waehleWerk, WERKE, MAPPE } from './stile.js';
import { Klang } from './audio.js';
import { Kapelle } from './kapelle.js';
import { Raum, maleSaal, maleLandschaft, STIMMUNG, hex, misch } from './saal.js';
import { Leinwand } from './leinwand.js';
import { Buehne, AMB } from './musiker.js';
import { Spuren, GOLD, WEISS } from './spuren.js';
import { Schriftzug } from './schrift.js';
import { Einstimmung, GRUPPEN } from './einstimmen.js';
import { Lampen, Fries } from './lampen.js';
import { Linien } from './linien.js';
import { SOLO } from './momente.js';
import { Frei } from './frei.js';
import { Blatt, auswertung, programm, titel, kritik, minuten } from './finale.js';

const $ = id => document.getElementById(id), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, frage = new URLSearchParams(location.search), ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const klein = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 620;

let ctx, klang, L, raum, buehne, spuren, kapelle = null, stimmung = null, schrift = null, blatt = null, phase = 'laden', seit = 0, uhr = 0, letzte = 0, laut = 0, gelernt = false, kannLinien = false, allesDa = false;
// Das Bild und wohin es sich bewegt. gl, wi, li, da, se sind die fünf Gefühle
const bild = { a: STIMMUNG.chopin, b: STIMMUNG.chopin, wechsel: 0, offen: .1, bunt: 0, saallicht: .8, puls: .2, nebel: 1, herd: [.5, .15], zug: .3, kraft: 0, trift: .4, lebhaft: ruhig ? .45 : 1, werden: 0, dunkel: 0, rand: 0, gl: .25, wi: .2, li: .55, da: .5, se: .5, quelle: [.45, .75, .45, .55] }, soll = { offen: .2, bunt: .9, saallicht: .85, dunkel: 0, gl: .3, wi: .25, li: .62, da: .5, se: .5 };
const zeiger = { x: 0, y: 0, unten: false, gruppe: null, zuletzt: 0 }, arm = { x: 0, y: 0, heb: 0, druck: false, links: 0, wiege: 0 };
const stat = { gelernt: {} }; let jubel = 0, jubelSoll = 0, jubelAb = 0, tasteGruppe = null, schriftAn = 0, rampe = 0, nachWelle = 0, stilWarten = [], klopfWunsch = false, schlag = null, lehrlampe = -1, wahl = 'chopin', kuer = 0;

// ---------------------------------------------------------------- Oberfläche
const hin = $('hinweis'); let hinText = '', hinBis = 0;
function hinweis(text, dauer = 0) { if (text !== hinText) { hinText = text; if (text) { hin.style.width = ''; hin.textContent = text; const r = document.createRange(); r.selectNodeContents(hin); hin.style.width = Math.ceil(r.getBoundingClientRect().width) + 38 + 'px'; } hin.classList.toggle('da', !!text); } hinBis = text && dauer ? uhr + dauer : 0; }
// Unter dem Namen steht das Stück. Licht und Wind können ein anderes desselben Komponisten aufrufen
const stueck = id => (kapelle?.stil === id && kapelle.werk && (phase === 'spiel' || phase === 'fermate') ? kapelle.werk : waehleWerk(id, lampen.werte, null)).titel;
function szene(id) { const s = KOMP[id], e = $('szene'); szene.id = id; szene.satz = stueck(id); szene.neu = 0; e.querySelector('.name').textContent = s.name; e.querySelector('.zusatz').textContent = szene.satz; e.classList.add('da'); e.classList.remove('klein'); clearTimeout(szene.t); szene.t = setTimeout(() => e.classList.add('klein'), 6000); }
// Zieht jemand Licht oder Wind über eine Grenze, steht sofort da, welches Stück gleich beginnt
function kuendige() { const K = kapelle; let x = ''; if (phase === 'spiel' && K.phase === 'spielt' && K.werk && !K.m.vamp) { if (K.naechst) x = KOMP[K.naechst.id].name; else { const W = waehleWerk(K.stil, K.soll, K.werk); if (W !== K.werk) x = W.titel; } } if (x !== kuendige.x) { kuendige.x = x; $('szene').querySelector('.gleich').textContent = x && 'gleich: ' + x; } }
// Das Programmheft in der Hilfe: sechs Stücke je Komponist, für jede Verbindung von Licht und Wind eines
function heft() {
  const id = kapelle?.stil || wahl, jetzt = kapelle?.werk?.id; $('heft').querySelector('h3').textContent = id === 'frei' ? 'Das freie Spiel' : `Das Programm von ${KOMP[id].name}`; const T = $('heft').querySelector('tbody'); T.replaceChildren(...['ruhig', 'bewegt', 'stürmisch'].map((w, i) => { const z = document.createElement('tr'), h = document.createElement('th'); h.scope = 'row'; h.textContent = w; z.append(h, ...[0, 1].map(l => { const d = document.createElement('td'), W = WERKE[MAPPE[id][l][i]]; d.textContent = W.titel; if (W.id === jetzt) { d.className = 'jetzt'; d.setAttribute('aria-current', 'true'); } return d; })); return z; }));
}
const schild = $('schild'); let schildText = '';
function zeigeSchild(x, y, text, zusatz = '') { const t = text + '|' + zusatz; if (t !== schildText) { schildText = t; schild.firstElementChild.textContent = text; schild.lastElementChild.textContent = zusatz; zeigeSchild.b = schild.offsetWidth; } const b = zeigeSchild.b || 100; schild.style.transform = `translate(${Math.round(clamp(x - b / 2, 8, raum.w - b - 8))}px, ${Math.round(Math.max(8, y - 38))}px)`; schild.classList.add('da'); }
const ohneSchild = () => { schild.classList.remove('da'); };
function fehler(t) { $('fehler').hidden = false; $('fehler').firstElementChild.textContent = t; }

const lampen = new Lampen($('lampen'), {
  fass: () => { if (ctx && ctx.state !== 'running') ctx.resume(); zeiger.zuletzt = uhr; },
  zieh: q => { zeiger.zuletzt = uhr; q.ruf = 0; if (kapelle) kapelle.fuehle(q.id, q.v); stat.gezogen = true; },
  los: q => { if (phase === 'lampen' && q.i === lehrlampe && q.v > .1) naechsteLampe(); },
});
// Ein Name am Fries: ab jetzt spielt das Orchester in dieser Handschrift. Die Flammen bleiben, wie sie sind
const fries = new Fries($('fries'), id => {
  zeiger.zuletzt = uhr; if (phase === 'spiel') { if (kapelle.phase !== 'spielt') return; kapelle.waehle(id); wahl = id; stat.gewaehlt = true; if (hinText && stat.friesHinweis) hinweis(''); }
  else if (phase === 'lampen' && lehrlampe === 9) { wahl = id; beginne(); } else if (phase === 'bereit') { wahl = id; zeigeAussicht(id); }
});
// Die goldenen Linien im Konzert: beim Innehalten, beim Wechsel des Komponisten und im Solo
const einmal = (k, lang, kurz) => { const g = stat.gelernt, neu = !g[k]; g[k] = 1; if (neu) hinweis(lang, 9); else if (kurz) hinweis(kurz, 3.5); else if (hinText) hinweis(''); }, gross = s => s[0].toUpperCase() + s.slice(1);
const frei = new Frei(), linien = new Linien($('linien'), {
  beginnt: (art, d) => { ohneSchild(); if (art === 'halt') einmal('halt', `Das Orchester hält inne. Zieh ${SEC[d.zieht].eine} auf eine der goldenen Linien.`, 'Welche Farbe soll es sein?'); else if (art === 'vamp') einmal('vamp', `Zieh die drei Gruppen auf die goldene Linie, dann beginnt ${KOMP[d.neu].wen}.`, `Stimm das Orchester auf ${KOMP[d.neu].wen} ein.`); else { const S = SOLO[d.id], vor = `${gross(S.eine)} ${S.viele ? 'treten' : 'tritt'} vor.`; einmal('solo', `${vor} Halt gedrückt und folge der goldenen Linie: Dann blüht das Solo auf. Daneben gerät es ins Wanken.`, vor); } },
  sitzt: (art, d, y) => { const ids = art === 'halt' ? [d.zieht] : d.ids; if (art === 'halt' || d.selbst || kapelle.m.vamp?.stimmen.every(s => s.fest)) hinweis(''); for (const id of ids) { const q = raum.gruppen[id]; if (q) for (let i = 0; i < 28 / ids.length + 4; i++) spuren.funke(q.x + (Math.random() - .5) * q.r * 1.4, q.y + (Math.random() - .5) * q.r * .6, misch(misch(buehne.v[id].farbe, GOLD, .4), WEISS, Math.random() * .4), 1.2, 1.6, 90); } },
});
function zeigeAussicht(id) { if (offeneAussichten.includes(id)) maleAussicht(id); szene(id); if (bild.a !== bild.b) bild.a = bild.b; bild.b = STIMMUNG[id]; bild.wechsel = 0; if (bild.a === bild.b) bild.a = bild.b; }

const plaetze = $('plaetze'); for (const s of SECTIONS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = s.id; b.onclick = () => (phase === 'spiel' ? schalte(s.id) : beruehre(s.id, 1)); plaetze.append(b); }
function plaetzeSetzen() { for (const b of plaetze.children) { const g = raum.gruppen[b.dataset.id]; Object.assign(b.style, { left: g.x - g.rx + 'px', top: g.y - g.ry + 'px', width: g.rx * 2 + 'px', height: g.ry * 2 + 'px' }); } }
const LAGE = { an: 'spielt mit', vorn: 'steht vorn', aus: 'schweigt' };
function plaetzeZeigen(an) { plaetze.hidden = !an; plaetzeZeigen.art = an; if (an) for (const b of plaetze.children) b.textContent = SEC[b.dataset.id].name + (an === 'solo' ? ' vorspielen lassen' : `, ${LAGE[kapelle?.zustand(b.dataset.id) || 'an']}`); }
// Ein Tipp auf eine Gruppe: Sie tritt vor und bekommt eine eigene Stimme. Noch ein Tipp, und sie schweigt. Der dritte holt sie zurück
function schalte(id) {
  if (!id || phase !== 'spiel' || kapelle.phase !== 'spielt') return; const z = kapelle.schalte(id), g = raum.gruppen[id]; stat.geschaltet = true; stat.schild = { id, bis: uhr + 2.2 }; stat.gelernt.schalten = 1; plaetzeZeigen('welle'); if (stat.schaltHinweis && hinText) { stat.schaltHinweis = false; hinweis(''); }
  if (z === 'vorn') for (let i = 0; i < 30; i++) spuren.funke(g.x + (Math.random() - .5) * g.r * 1.4, g.y + (Math.random() - .5) * g.ry, misch(misch(buehne.v[id].farbe, GOLD, .5), WEISS, Math.random() * .6), 1.2, 1.7, 110);
}
const zusatz = id => { const z = kapelle?.zustand(id), n = kapelle?.vorn.indexOf(id), viele = /^die /.test(SEC[id].eine); return z === 'aus' ? (viele ? 'schweigen' : 'schweigt') : z !== 'vorn' ? (stat.schild?.id === id && uhr < stat.schild.bis ? (viele ? 'spielen wieder mit' : 'spielt wieder mit') : '') : kapelle.stil === 'frei' && !n ? (viele ? 'singen deine Melodie' : 'singt deine Melodie') : n ? (viele ? 'antworten' : 'antwortet') : viele ? 'führen' : 'führt'; };

// ---------------------------------------------------------------- Saal aufbauen
function baue() {
  const w = innerWidth, h = innerHeight; raum = new Raum(w, h); L.groesse(w, h, Math.min(devicePixelRatio || 1, 2)); L.vorlage('saal', maleSaal(raum)); aussicht(true); bild.herd = [raum.fw.x / w, 1 - raum.fries.y / h]; bild.quelle = [raum.sonne.x / w, 1 - raum.sonne.y / h, raum.feuer[0] / w, 1 - raum.feuer[1] / h];
  if (!buehne) { buehne = new Buehne(raum, L); spuren = new Spuren(L, raum); for (const id in buehne.v) { buehne.v[id].da = 0; buehne.v[id].kommt = false; } } else { buehne.raum = spuren.raum = raum; if (stimmung) stimmung.raum = raum; } const s = Math.min(w * (raum.hoch ? .92 : .60), h * 1.05); schrift = new Schriftzug('Klangfarben', s, '"Old Standard TT", "Bodoni 72", Didot, Georgia, serif'); plaetzeSetzen(); lampen.ordne(raum); fries.ordne(raum); hin.style.setProperty('--mitte', Math.round(raum.fries.y + raum.fries.h + 12) + 'px');
}
// Die Aussichten entstehen eine nach der anderen, damit nichts ruckelt; die gerade sichtbare zuerst
let offeneAussichten = []; const maleAussicht = id => { offeneAussichten = offeneAussichten.filter(x => x !== id); L.vorlage(id, maleLandschaft(id, raum)); };
function aussicht(neu) { if (neu) { const jetzt = [...new Set([bild.a.id, bild.b.id])]; offeneAussichten = Object.keys(STIMMUNG); jetzt.forEach(maleAussicht); clearTimeout(aussicht.t); } else if (offeneAussichten.length) maleAussicht(offeneAussichten[0]); if (offeneAussichten.length) aussicht.t = setTimeout(aussicht, 220); }
let bauZeit; addEventListener('resize', () => { clearTimeout(bauZeit); bauZeit = setTimeout(() => raum && (raum.w !== innerWidth || raum.h !== innerHeight) && baue(), 180); });
function wechsle(p) { phase = p; seit = uhr; const tief = p === 'ruhe' || p === 'stimmen' || (p === 'gewusel' && innerHeight < 500); hin.classList.toggle('tief', tief); $('leiste').classList.toggle('eng', p === 'spiel'); $('fries').classList.toggle('leise', p === 'ruhe' || p === 'stimmen' || p === 'quinten'); }

// ---------------------------------------------------------------- Ablauf
const FRUEH = ['violinen', 'floeten', 'oboen', 'saal', 'klarinetten', 'solocello'], SPAET = ['celli', 'fluegel', 'harfe', 'hoerner', 'bratschen', 'solovioline', 'kontrabass', 'trompeten', 'fagotte', 'pauken', 'posaunen', 'glocken', 'celesta', 'cembalo', 'orgel'];
async function lade() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); klang = new Klang(ctx, { sparsam: klein || (navigator.deviceMemory || 8) <= 4 }); const los = $('los');
  await klang.load({ order: [...FRUEH, ...SPAET], erst: FRUEH.length, onBytes: a => { los.lastElementChild.style.transform = `scaleX(${a.toFixed(3)})`; }, onReady: id => { if (buehne.v[id]) buehne.v[id].kommt = true; } });
  klang.rest.then(() => { allesDa = true; }, e => { console.error(e); fehler('Ein Teil der Aufnahmen fehlt. Prüf deine Verbindung und lade die Seite neu.'); }); los.disabled = false; los.firstElementChild.textContent = 'Das Licht geht aus'; if (phase === 'laden') wechsle('titel');
}
$('los').onclick = () => {
  if (phase !== 'titel') return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} ctx.resume(); document.activeElement?.blur(); $('titel').classList.add('weg'); setTimeout(() => ($('titel').hidden = true), 900); $('ueberspringen').hidden = false; const t = ctx.currentTime;
  stimmung = new Einstimmung(klang, raum); stimmung.anwesend = id => buehne.v[id].da > .3; klang.dampf(.35, t, .1); klang.murmeln(true, t, 2.5, .5); klang.geraeusch('kommen', t + .4, .7, { pan: -.3 }); Object.assign(soll, { saallicht: .5, bunt: .30, offen: 0, gl: 0, wi: .06, li: .16, da: .42, se: .5 }); plaetzeZeigen('solo'); wechsle('gewusel');
};
$('ueberspringen').onclick = () => { if (!stimmung) return; const t = ctx.currentTime; stimmung.lausche(null); if (stimmung.schritt === 'lampen') stimmung.ausklingen(t); klang.stille(t, .5); klang.murmeln(false, t, 1); stimmung = null; for (const id in klang.bus) klang.level(id, 0, t + .1, .3); for (const id in buehne.v) buehne.v[id].kommt = true; bereit(); };

$('klopfen').onclick = () => { if (phase === 'gewusel') klopfe(); };
function klopfe() {
  if (!allesDa) { klopfWunsch = true; hinweis('Ein paar suchen noch ihre Plätze.'); return; } klopfWunsch = false; const t = ctx.currentTime; for (let i = 0; i < 3; i++) klang.geraeusch('tap', t + i * .17, [.55, .5, .7][i]); stimmung.stille(t); klang.murmeln(false, t + .5, 1.6); klang.geraeusch('husten', t + 1.7, .26, { pan: .5 }); for (const id in buehne.v) buehne.v[id].kommt = true;
  hinweis(''); $('klopfen').hidden = true; plaetzeZeigen(false); Object.assign(soll, { saallicht: .42, da: .3 }); klang.dampf(.2, t, 1); wechsle('ruhe');
}
function lampenprobe() { const t = ctx.currentTime; stimmung.lampen(t - .1); fries.alle(); lehrlampe = -1; wechsle('lampen'); naechsteLampe(); }
const LEHRE = ['Fünf Lampen, fünf Gefühle. Zieh die erste Flamme hoch: die Glut.', 'Der Wind treibt die Musik an.', 'Das Licht hellt alles auf, auch die Tonart.', 'Dampf rückt alles in die Ferne, wie im Traum.', 'Und die Sehnsucht lässt die Melodien schwärmen.'];
function naechsteLampe() { const a = lampen.l[lehrlampe]; if (a) a.ruf = 0; lehrlampe++; if (lehrlampe >= 5) { lehrlampe = 9; kuer = uhr; fries.frei(true); hinweis('Und wen spielen wir? Tipp oben am Fries einen Namen an.'); return; } const q = lampen.l[lehrlampe]; lampen.entzuende(q.id, .05); q.ruf = 1; hinweis(LEHRE[lehrlampe]); }
const BEREIT = 'Wähl oben einen Komponisten, dann heb den Taktstock: drücken und halten.', WARTE = 'Die Letzten nehmen noch Platz.';
function bereit() {
  $('ueberspringen').hidden = $('klopfen').hidden = true; plaetzeZeigen(false); lehrlampe = 9; Object.assign(soll, { bunt: 1, saallicht: .62, offen: .06, gl: .2, wi: .25, li: .4, da: .4, se: .6 }); for (const id in buehne.v) { buehne.v[id].bunt = 1; buehne.v[id].soll = 0; } fries.alle(); for (const g of GEFUEHLE) if (!lampen.id[g.id].brennt) lampen.entzuende(g.id, ANFANG[g.id]); fries.frei(true); klang.dampf(.3); wechsle('bereit'); hinweis(allesDa ? BEREIT : WARTE);
}
function beginne() {
  const t = ctx.currentTime + .30; if (stimmung) { stimmung.ausklingen(t + .7); stimmung = null; } hinweis(''); schlag = null; stilWarten = []; kapelle = new Kapelle(klang, { onStil: (id, ab) => stilWarten.push([id, ab]), onLicht: L => lampen.setze('licht', L) }); Object.assign(kapelle.soll, lampen.werte); kapelle.waehle(wahl); kapelle.beginne(t); kapelle.advance(ctx.currentTime + .8);
  linien.weg(); frei.leeren(); Object.assign(stat, { schild: null, geschaltet: false, freiHinweis: 0, gewaehlt: false, friesHinweis: false, wellen: 0, gelernt: { ...(gelernt ? { fries: 1 } : {}), ...(kannLinien ? { halt: 1, vamp: 1, solo: 1, pult: 1 } : {}) } }); $('hilfe').hidden = false; $('ueberspringen').hidden = $('klopfen').hidden = true; fries.alle(); fries.frei(true); plaetzeZeigen('welle'); soll.bunt = 1; for (const id in buehne.v) buehne.v[id].bunt = 1; wechsle('spiel');
}
$('tutti').onclick = () => { if (phase === 'spiel') { kapelle.alleAn(); plaetzeZeigen('welle'); $('tutti').hidden = true; } }; $('wischen').onclick = () => { frei.leeren(); frei._rechne(); };
$('schluss').onclick = () => { if (phase !== 'spiel') return; kapelle.schliesse(); $('schluss').hidden = true; hinweis('Gleich kommt der letzte Akkord.', 6); };
function winkAb() {
  if (phase !== 'fermate') return; const t = ctx.currentTime + .03; stat.fermate = t - kapelle.schlussZeit; kapelle.abschlag(t); hinweis(''); $('hilfe').hidden = true; plaetzeZeigen(false); fries.frei(false); lampen.loesche(); for (let i = 0; i < 60; i++) spuren.funke(raum.pult[0], raum.pult[1] - raum.pult[2] * 1.6, misch(GOLD, WEISS, Math.random()), 1.4, 1.8, 190);
  klang.geraeusch('applaus', t + 2.3, .62); setTimeout(() => { jubelSoll = 1; jubelAb = uhr; Object.assign(soll, { saallicht: 1, li: .85, da: .25, gl: .25, wi: .1 }); }, 2300); clearTimeout(szene.t); $('szene').classList.remove('da'); $('tutti').hidden = $('wischen').hidden = true; setTimeout(zeigeEnde, 8600); wechsle('applaus');
}
function zeigeEnde() {
  if (phase !== 'applaus') return; const a = auswertung(kapelle, stat.fermate), n = titel(a); $('ende').hidden = false; $('werk').textContent = n; $('angaben').textContent = `${new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}, ${minuten(a.dauer)}`; $('programm').textContent = programm(a); $('kritik').textContent = kritik(a); $('blatt').setAttribute('aria-label', `Gemälde deiner Aufführung: ${n}`); $('meldung').textContent = '';
  const c = $('blatt'), neu = c.cloneNode(); c.replaceWith(neu); try { blatt = new Blatt(neu, kapelle, a, Math.min(2, Math.max(1.35, devicePixelRatio || 1))); blatt.name = n; blatt.start = performance.now(); } catch (e) { console.error(e); blatt = null; } wechsle('ende'); gelernt = true; kannLinien ||= kapelle.m.buch.length > 1; try { localStorage.setItem('klangfarben', kannLinien ? '4' : '2'); } catch {}
}
$('nochmal').onclick = () => { blatt?.frei(); blatt = null; $('ende').hidden = true; jubelSoll = jubel = 0; kapelle = null; bild.a = bild.b = STIMMUNG[wahl]; bild.wechsel = 0; spuren.p = []; spuren.klang = []; klang.stille(ctx.currentTime, .3); bereit(); };
let downloads = null; (async () => { try { downloads = await window.claude?.use?.('downloads'); } catch {} $('speichern').hidden = !downloads; })();
$('speichern').onclick = async () => { const m = $('meldung'); try { m.textContent = 'Einen Moment …'; const b = await blatt.datei(); await downloads.save({ filename: blatt.name.replace(/\s+/g, '-') + '.jpg', data: b }); m.textContent = 'Gespeichert.'; } catch { m.textContent = 'Das Speichern hat nicht geklappt.'; } };
const spick = auf => { $('spickzettel').hidden = !auf; $('hilfe').setAttribute('aria-expanded', auf); if (auf) { heft(); $('hilfezu').focus({ preventScroll: true }); $('spickzettel').scrollTop = 0; } }; $('hilfe').onclick = () => spick($('spickzettel').hidden); $('hilfezu').onclick = () => spick(false);

// Hinweise beim ersten Dirigat: die Namen am Fries, das Streichen über das Orchester, der Schluss
function lehre() {
  if (hinBis && uhr > hinBis) hinweis(''); if (phase === 'bereit' && allesDa && hinText === WARTE) hinweis(BEREIT); if (phase !== 'spiel' || linien.art) return; const g = stat.gelernt, p = uhr - seit;
  if (frei.aktiv) { const F = stat.freiHinweis ||= { ab: uhr, n: 0 }, u = uhr - F.ab; if (!F.n && u > 1) { F.n = 1; hinweis('Mal eine Melodie in den Bogen über dem Orchester. Eine ruhige Linie wird ein langer Ton.', 60); } else if (F.n === 1 && !frei.leer) { F.n = 2; F.ab = uhr; hinweis(''); } else if (F.n === 2 && u > 9 && !hinText) { F.n = 3; hinweis('Tipp Instrumente an, dann spielen sie mit. Noch ein Tipp: Wer vorn steht, singt deine Melodie.', 10); } else if (F.n === 3 && u > 30 && !hinText) { F.n = 4; hinweis('Licht und Wind geben dir andere Harmonien und Rhythmen.', 8); } return; } else if (stat.freiHinweis?.n === 1) { stat.freiHinweis = 0; hinweis(''); }
  if (!g.fries && p > 9 && !hinText) { g.fries = 1; stat.friesHinweis = true; hinweis(stat.gewaehlt ? 'Die Flammen gelten für jeden Komponisten. Probier Chopin im Sturm oder Vivaldi ganz still.' : 'Tipp oben einen anderen Namen an: neue Handschrift, gleiche Flammen.', 9); }
  else if (!g.schalten && p > 24 && !hinText && !kapelle.m.beschaeftigt) { g.schalten = 1; stat.schaltHinweis = true; hinweis('Tipp eine Gruppe an, dann tritt sie vor. Noch ein Tipp, und sie schweigt.', 9); }
  else if (!g.mappe && p > 44 && !hinText && !kapelle.m.beschaeftigt) { g.mappe = 1; hinweis('Licht und Wind rufen andere Stücke auf. Welche es gibt, steht in der Hilfe.', 8); }
  else if (!g.welle && p > 62 && !hinText && !kapelle.m.beschaeftigt) { g.welle = 1; hinweis('Streich über das Orchester, dann blüht es auf.', 7); }
  else if (!g.pult && g.solo && p > 78 && !hinText && !kapelle.m.beschaeftigt) { g.pult = 1; hinweis('Tipp aufs Pult, wenn das Orchester wieder für dich innehalten soll.', 7); }
  $('tutti').hidden = kapelle.stil === 'frei' || !(kapelle.aus.size || kapelle.vorn.length); if ($('schluss').hidden && p > (gelernt ? 20 : 45) && kapelle.phase === 'spielt') { $('schluss').hidden = false; if (!g.schluss) stat.schlussHinweis = uhr + 20; g.schluss = 1; } if (stat.schlussHinweis && uhr > stat.schlussHinweis && !hinText) { stat.schlussHinweis = 0; hinweis('Wenn es am schönsten ist: Oben rechts wartet der Schlussakkord.', 7); }
}

// ---------------------------------------------------------------- Zeiger auf dem Bild: Laterne beim Einspielen, Wellen im Konzert
const cv = $('bild'), amPult = (x, y) => !!raum && Math.abs(x - raum.pult[0]) < raum.pult[2] * .75 && y > raum.pult[1] - raum.pult[2] * 1.9 && y < raum.pult[1] + raum.pult[2] * .35, wer = (x, y, grob) => raum?.treffer(x, y, grob ? 16 : 5);
function beruehre(id, stark) { // eine Gruppe aufblühen oder vorspielen lassen
  const g = id && raum.gruppen[id]; if (phase === 'gewusel') { if (!g || !(buehne.v[id].da > .3) || !klang.has(id)) return; const st = stimmung.solo(id, ctx.currentTime); stimmung.lausche(id); stat.solo = (stat.solo || 0) + 1; if (st && fries.entdecke(st)) { stat.funde = (stat.funde || 0) + 1; hinweis(stat.funde === 6 ? 'Alle sechs gefunden. Klopf ans Pult, dann wird es still.' : `Das klingt nach ${KOMP[st].name}.`, 5); const f = raum.fries.felder[KOMP[st].i]; for (let i = 0; i < 26; i++) spuren.funke(f.x + (Math.random() - .5) * f.b, f.y + (Math.random() - .5) * f.h, misch(GOLD, WEISS, Math.random()), .9, 1.6, 60); } return; }
  if (phase !== 'spiel') return; kapelle.welle(id, stark); if (g) for (let i = 0; i < 5 + 12 * stark; i++) spuren.funke(g.x + (Math.random() - .5) * g.r * 1.3, g.y + (Math.random() - .5) * g.ry, misch(misch(buehne.v[id].farbe, GOLD, .4), WEISS, Math.random() * .6), 1.1, 1.5, 80); else for (let i = 0; i < 6; i++) spuren.funke(zeiger.x, zeiger.y, misch(GOLD, WEISS, Math.random()), 1, 1.2, 70);
}
// Ein Tipp aufs Pult: am Ende der Phrase hält das Orchester inne
function halteInne() { if (!kapelle.m.innehalten()) return; stat.gelernt.pult = 1; hinweis('Gleich hält das Orchester inne.', 3); for (let i = 0; i < 16; i++) spuren.funke(raum.pult[0], raum.pult[1] - raum.pult[2] * 1.2, misch(GOLD, WEISS, Math.random()), 1, 1.2, 80); }
cv.addEventListener('pointerdown', e => {
  if (zeiger.unten) return; const x = e.clientX, y = e.clientY, grob = e.pointerType !== 'mouse'; Object.assign(zeiger, { x, y, unten: true, id: e.pointerId, x0: x, y0: y, ly: y, weit: 0, grob, zuletzt: uhr }); try { cv.setPointerCapture(e.pointerId); } catch {} if (ctx && ctx.state !== 'running' && phase !== 'laden' && phase !== 'titel') ctx.resume();
  if (phase === 'bereit') { if (!allesDa) return; arm.druck = true; for (const id in buehne.v) buehne.v[id].soll = 1; hinweis('Loslassen, dann beginnt die Musik.'); return; } if (phase === 'fermate') { winkAb(); return; } if (phase === 'stimmen') { stimmung.fass(x, y); cv.classList.add('zieht'); return; } if (phase === 'spiel' && !linien.aktiv && frei.packe(x, y)) { zeiger.malt = true; zeiger.gruppe = null; return; } zeiger.linie = phase === 'spiel' && linien.packe(x, y); if (zeiger.linie) { zeiger.gruppe = null; cv.classList.add('zieht'); return; }
  zeiger.gruppe = wer(x, y, grob); if (phase === 'spiel') { if (!zeiger.gruppe) { if (amPult(x, y)) halteInne(); else beruehre(null, .6); } nachWelle = uhr + .45; }
});
cv.addEventListener('pointermove', e => {
  if (zeiger.unten && e.pointerId !== zeiger.id) return; const x = e.clientX, y = e.clientY, dy = y - (zeiger.ly ?? y), dx = x - zeiger.x; Object.assign(zeiger, { x, y, ly: y, zuletzt: uhr, grob: e.pointerType !== 'mouse' }); arm.wiege = clamp(arm.wiege + dx * .01, -1, 1); if (zeiger.unten) zeiger.weit = Math.max(zeiger.weit, Math.hypot(x - zeiger.x0, y - zeiger.y0));
  if (phase === 'stimmen') { if (zeiger.unten) stimmung.fuehr(x, y); cv.classList.toggle('greif', !zeiger.unten); return; } if (zeiger.malt) { frei.zieh(x, y); return; } if (zeiger.linie) { linien.zieh(dy, y); return; } const vor = zeiger.gruppe; zeiger.gruppe = wer(x, y, zeiger.grob); cv.classList.toggle('greif', phase === 'gewusel' && (!!zeiger.gruppe || amPult(x, y)) || phase === 'spiel' && (!!zeiger.gruppe || linien.aktiv || amPult(x, y) || frei.aktiv && y < raum.fries.y));
  if (phase === 'spiel' && zeiger.unten && zeiger.weit > 10 && zeiger.gruppe && (zeiger.gruppe !== vor || !zeiger.streicht)) { zeiger.streicht = true; beruehre(zeiger.gruppe, .5); nachWelle = uhr + .3; } if (zeiger.unten && spuren && Math.hypot(dx, dy) > 2 && phase === 'spiel') spuren.funke(x, y, misch(GOLD, WEISS, Math.random() * .7), .8, .9, 26);
});
function los(e) {
  if (!zeiger.unten || (e && e.pointerId !== zeiger.id)) return; const kurz = zeiger.weit <= 10, auf = e?.type === 'pointerup'; Object.assign(zeiger, { unten: false, zuletzt: uhr, streicht: false }); arm.druck = false; if (phase === 'stimmen') { stimmung.lass(); cv.classList.remove('zieht'); return; } if (zeiger.malt) { zeiger.malt = false; frei.los(kurz && auf); return; } if (zeiger.linie) { zeiger.linie = false; cv.classList.remove('zieht'); linien.los(kurz && e?.type === 'pointerup', zeiger.y); if (kurz && auf && linien.art === 'solo') schalte(wer(zeiger.x, zeiger.y, zeiger.grob)); return; } if (phase === 'bereit') { if (e?.type === 'pointerup' && allesDa) beginne(); return; }
  if (phase === 'spiel' && auf && kurz && zeiger.gruppe) schalte(zeiger.gruppe);
  if (phase === 'gewusel' && e?.type === 'pointerup' && kurz) { if (zeiger.gruppe) beruehre(zeiger.gruppe, 1); else if (amPult(zeiger.x, zeiger.y)) klopfe(); } if (zeiger.grob && phase !== 'gewusel') zeiger.gruppe = null;
}
cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los); cv.addEventListener('lostpointercapture', los); cv.addEventListener('pointerleave', () => { if (!zeiger.unten) zeiger.gruppe = null; }); cv.addEventListener('contextmenu', e => e.preventDefault());
plaetze.addEventListener('focusin', e => { tasteGruppe = e.target.dataset.id; }); plaetze.addEventListener('focusout', () => { tasteGruppe = null; });
let taste = false; addEventListener('keydown', e => {
  if (e.repeat && phase !== 'stimmen') return; if (e.key === 'Escape' && !$('spickzettel').hidden) { spick(false); return; } const pfeil = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (e.target.closest?.('button, [role=slider]') && !(phase === 'fermate' && e.key === ' ') && !(pfeil && linien.aktiv && !e.target.closest('[role=slider]'))) return; const leer = e.key === ' ' || e.key === 'Enter';
  if (phase === 'gewusel' && leer) klopfe(); else if (phase === 'stimmen' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) stimmung.zieh(e.key === 'ArrowUp' ? 3 : -3); else if (phase === 'bereit' && leer && allesDa) { for (const id in buehne.v) buehne.v[id].soll = 1; taste = true; arm.druck = true; hinweis('Loslassen, dann beginnt die Musik.'); } else if (phase === 'fermate' && leer) winkAb(); else if (phase === 'spiel' && pfeil && linien.taste(pfeil)) taste = 'linie'; else if (phase === 'spiel' && e.key === 'Enter') { if (!linien.bestaetige()) halteInne(); } else if (phase === 'spiel' && leer) beruehre(null, 1); else return; e.preventDefault();
}); addEventListener('keyup', () => { linien.tasten = 0; if (taste === 'linie') taste = false; else if (taste) { taste = false; arm.druck = false; if (phase === 'bereit') beginne(); } });
document.addEventListener('visibilitychange', () => { if (!ctx || phase === 'laden' || phase === 'titel') return; if (document.hidden) ctx.suspend(); else { ctx.resume(); letzte = performance.now(); } });
let bremse = 0; setInterval(() => { if (kapelle && ctx.state === 'running') { if (phase === 'spiel') Object.assign(kapelle.soll, lampen.werte); kapelle.advance(ctx.currentTime + clamp(bremse * 1.9, .24, .9)); } }, 45); // stockt das Bild, plant die Musik weiter voraus

// ---------------------------------------------------------------- Einspielen und Einstimmen, Schritt für Schritt
function stimme(dt) {
  if (!stimmung) return; const t = ctx.currentTime, s = stimmung.tick(t, dt), p = uhr - seit, V = buehne.v;
  for (let i = stimmung.ereignisse.length - 1; i >= 0; i--) { const e = stimmung.ereignisse[i]; if (e.t <= t) { stimmung.ereignisse.splice(i, 1); klinge(e, t); } }
  if (phase === 'gewusel') {
    const spielend = new Set(spuren.klang.map(k => k.e.id)); for (const id in V) V[id].soll = spielend.has(id) || stimmung.solist === id ? 1 : 0; stimmung.lausche(tasteGruppe || zeiger.gruppe || (stimmung.solist ?? null)); stat.solo ||= 0; if (klopfWunsch && allesDa) { klopfe(); return; }
    if (!hinText && !klopfWunsch) { if (p > 3 && !stat.solo && !stat.laterne) { stat.laterne = 1; hinweis('Leuchte mit der Laterne ins Orchester und hör dich um.', 7); } else if (p > 12 && stat.solo < 2 && !stat.tippHinweis) { stat.tippHinweis = 1; hinweis('Tipp jemanden an, dann spielt er dir etwas vor.', 7); } else if (p > 34 && !stat.klopfHinweis && !stimmung.solist) { stat.klopfHinweis = 1; hinweis('Genug gehört? Klopf ans Pult, dann wird es still.', 8); } } if (p > 5) $('klopfen').hidden = false;
  }
  else if (phase === 'ruhe') { for (const id in V) V[id].soll = 0; if (s === 'still' && p > 3) { stimmung.oboe(t + .08); V.oboen.soll = 1; hinweis('Die Oboe gibt das A.'); } if (s === 'oboe' && t - stimmung.seit > 3.2) { stimmung.gruppe(t); wechsle('stimmen'); for (const id of stimmung.G.ids) V[id].soll = 1; hinweis(`Zieh ${stimmung.G.name} auf die goldene Linie, bis der Ton nicht mehr schwebt.`); } }
  else if (phase === 'stimmen') {
    if (s === 'sitzt' && !stimmung.gesagt) { stimmung.gesagt = 1; for (const id of stimmung.G.ids) V[id].hell = 1; const f = (stimmung.n + 1) / GRUPPEN.length; Object.assign(soll, { bunt: .3 + .6 * f, li: .16 + .26 * f, saallicht: .42 + .2 * f, se: .5 + .2 * f }); hinweis(stimmung.G.fertig); for (const id of stimmung.G.ids) { const q = raum.gruppen[id]; for (let i = 0; i < 22; i++) spuren.funke(q.x + (Math.random() - .5) * q.r * 1.4, q.y + (Math.random() - .5) * q.r * .6, misch(misch(V[id].farbe, GOLD, .3), WEISS, Math.random() * .4), 1.3, 1.8, 90); } }
    if (s === 'sitzt' && t - stimmung.seit > 1.7) { stimmung.gesagt = 0; if (stimmung.n < GRUPPEN.length - 1) { stimmung.gruppe(t); for (const id of stimmung.G.ids) V[id].soll = 1; hinweis(`Jetzt ${stimmung.G.name}.`); } else { stimmung.quinten(t + .15); Object.assign(soll, { bunt: 1, li: .5, offen: .05, da: .35 }); hinweis(''); for (const id in V) V[id].soll = 1; wechsle('quinten'); } }
  } else if (phase === 'quinten') { if (p > 9.3) { if (!gelernt) lampenprobe(); else { for (const id in V) V[id].soll = 0; if (p > 11.2) { stimmung = null; bereit(); } } } }
  else if (phase === 'lampen') { const w = Object.fromEntries(lampen.l.map(q => [q.id, q.brennt ? q.z : 0])); stimmung.klangbild(t, w); for (const id in V) V[id].soll = klang.bus[id].level > .16 && id !== 'glocken' && id !== 'harfe' && id !== 'fluegel' ? 1 : 0; Object.assign(soll, { gl: w.glut, wi: .05 + w.wind * .95, li: .22 + w.licht * .75, da: w.dampf, se: .2 + .8 * w.sehn, saallicht: .5 + .4 * w.licht, offen: .04 + .1 * w.licht }); if (lehrlampe === 9 && uhr - kuer > 25) beginne(); }
}
function klinge(e, t) { if (e.m == null) return; buehne.ereignis(e, t); if (e.id === 'orgel') return; const q = raum.gruppen[e.id]; if (!q) return; const X = phase === 'spiel' && e.r === 1 ? linien.solist : null, s = X?.id === e.id ? X.sitz : q.sitze[e.r === 1 ? 0 : Math.floor(Math.random() * q.sitze.length)]; spuren.ton(e, [s.sx + s.blick * s.s * .3, s.sy - s.s * .95, s.s], t); }

// Der Taktstock: Schlagfiguren im Dreier und Vierer, größer mit der Glut
const V4 = [[.30, .86], [.02, 1.10], [.80, 1.12], [.46, 1.62]], V3 = [[.30, .86], [.82, 1.12], [.46, 1.62]];
function taktstock(tv) {
  const P = raum.pult, S = P[2], F = kapelle ? kapelle.f : null, hand = lampen.l.find(q => q.hand); if (hand && phase !== 'spiel') return [P[0] + (raum.lampen[hand.i].x - raum.w / 2) * .5 + S * .3, P[1] - S * (.9 + .95 * hand.z)]; if (zeiger.unten && phase !== 'gewusel') return [zeiger.x, zeiger.y];
  if (phase === 'spiel' && kapelle.phase !== 'fermate') { const E = kapelle.schlaege; while (E.length && E[0].t <= tv) schlag = E.shift(); if (schlag && tv - schlag.t < schlag.d * 1.6) { const Z = schlag.n === 3 ? V3 : V4, u = clamp((tv - schlag.t) / schlag.d), k = u * u * (3 - 2 * u), a = Z[schlag.b % Z.length], b = Z[(schlag.b + 1) % Z.length], g = .42 + .75 * F.glut, bogen = Math.sin(u * Math.PI) * .16 * (1 - F.wind * .4); return [P[0] + S * (.42 + (mix(a[0], b[0], k) - .42) * g), P[1] - S * (1.22 + (mix(a[1], b[1], k) - 1.18 + bogen) * g + .12 * F.glut)]; } return [P[0] + S * .5, P[1] - S * 1.35]; }
  if (phase === 'fermate') return [P[0] + S * (.55 + .03 * Math.sin(uhr * 9)), P[1] - S * (1.85 + .02 * Math.sin(uhr * 7))]; return [zeiger.x || raum.w * .62, zeiger.y || raum.h * .4];
}

// ---------------------------------------------------------------- Jedes Bild
function bildAuf(now) {
  requestAnimationFrame(bildAuf); if (document.hidden || now - letzte < 12) return; const echt = (now - letzte) / 1000, dt = probe.dt || Math.min(.4, echt); letzte = now; uhr += dt; bremse = Math.max(Math.min(echt, .5), bremse * .96); guete(echt); if (phase === 'ende') { if (blatt && !blatt.voll) blatt.voll = blatt.weiter(clamp((now - blatt.start) / (ruhig ? 1200 : 9000)) ** 1.3); if (blatt?.voll || uhr - seit > 2.5) return; }
  const t = ctx ? ctx.currentTime : 0, tv = t - (ctx?.outputLatency || 0) * .8; laut += (clamp(klang?.laut() * 5 || 0) - laut) * Math.min(1, dt * 8);
  if (kapelle) {
    const E = kapelle.ereignisse; for (let i = E.length - 1; i >= 0; i--) if (E[i].t <= tv + .015) { const e = E[i]; E[i] = E[E.length - 1]; E.pop(); klinge(e, tv); } while (stilWarten.length && stilWarten[0][1] - 1.2 <= tv) { zeigeAussicht(stilWarten.shift()[0]); }
    if (phase === 'spiel' && kapelle.phase === 'fermate' && tv > kapelle.schlussZeit) { wechsle('fermate'); hinweis('Halt den Klang, so lange du willst. Tippen zum Abwinken.'); for (let i = 0; i < 90; i++) { const id = SECTIONS[i % 15].id, g = raum.gruppen[id]; if (kapelle.g[id].eff) spuren.funke(g.x, g.y, misch(misch(buehne.v[id].farbe, GOLD, .4), WEISS, Math.random() * .5), 1.6, 2.4, 200); } } if (phase === 'fermate' && uhr - seit > 14) winkAb();
    if (phase === 'spiel' && zeiger.unten && !zeiger.malt && zeiger.streicht && zeiger.gruppe && uhr > nachWelle) { nachWelle = uhr + .3; kapelle.welle(zeiger.gruppe, .22); }
  }
  frei.tick(phase === 'spiel' ? kapelle : null, tv, dt, raum, uhr); if (kapelle) kuendige(); $('wischen').hidden = !(frei.aktiv && !frei.leer); linien.tick(phase === 'spiel' ? kapelle : null, tv, dt, raum, uhr); hin.classList.toggle('mitte', frei.aktiv || phase === 'spiel' && !!linien.art); const G = kapelle?.m.gelungen; if (G && tv > G.t) { kapelle.m.gelungen = null; const q = raum.gruppen[G.wer]; for (let i = 0; i < 70; i++) spuren.funke(i % 3 ? q.x : linien.kopf?.[0] ?? q.x, i % 3 ? q.y : linien.kopf?.[1] ?? q.y, misch(GOLD, WEISS, Math.random()), 1.5, 2.2, 190); }
  if (szene.id && (phase === 'spiel' || phase === 'bereit')) { if (stueck(szene.id) === szene.satz) szene.neu = 0; else if ((szene.neu += dt) > 1.4 || phase === 'spiel' && kapelle.stil === szene.id && ctx.currentTime > kapelle.werkSeit - .2) szene(szene.id); }
  lampen.tick(dt, uhr); if (phase !== 'laden' && phase !== 'titel') stimme(dt); lehre(); const spielt = phase === 'spiel' || phase === 'fermate'; fries.tick(dt, spielt ? kapelle.stil : phase === 'bereit' ? wahl : null, spielt && kapelle.phase === 'spielt' ? kapelle.naechst?.id : null, uhr);

  // Die Gefühle färben das Bild
  if (spielt) { const f = kapelle.f, W = kapelle.welle_; Object.assign(soll, { gl: clamp(f.glut + .15 * W), wi: f.wind, li: clamp(.10 + .9 * f.licht + .08 * W), da: f.dampf, se: f.sehn, saallicht: .55 + .4 * f.licht + STIMMUNG[kapelle.stil].hell - .2 * linien.dunkel, offen: clamp(.04 + .22 * f.licht + .10 * f.dampf + .06 * f.glut + (phase === 'fermate' ? .14 : 0)) }); soll.dunkel = .20 * linien.nah + (frei.aktiv ? .12 : 0); soll.se = clamp(f.sehn + .3 * linien.nah); soll.gl = clamp(soll.gl + .2 * linien.nah);
    // Wer beim Übergang noch nicht stimmt, verliert die Farbe. Rastet er ein, kommt sie zurück
    const X = kapelle.m.vamp && linien.art === 'vamp' ? kapelle.m.vamp : null; for (const id in buehne.v) { const v = buehne.v[id], S = X?.stimmen.find(s => s.ids.includes(id)), z = S && !S.fest ? .06 : 1; v.hell = false; v.bunt += (z - v.bunt) * Math.min(1, dt * (z < 1 ? 2.2 : 3.4)); } }
  if (bild.a !== bild.b) { bild.wechsel += dt / 5.5; if (bild.wechsel >= 1) { bild.a = bild.b; bild.wechsel = 0; } } const zu = (k, v) => { bild[k] += (soll[k] - bild[k]) * Math.min(1, dt * v); }; zu('offen', .5); zu('bunt', phase === 'stimmen' || phase === 'quinten' ? .9 : 1.4); zu('saallicht', .8); zu('dunkel', 1.5); for (const k of ['gl', 'wi', 'li', 'da', 'se']) zu(k, 1.6);
  bild.werden = clamp(bild.werden + dt / (ruhig ? .6 : 3.6)); bild.kraft += ((spielt ? .5 * bild.gl + .5 * bild.wi : 0) - bild.kraft) * Math.min(1, dt * .8); bild.trift = (ruhig ? .1 : .45) + bild.kraft * (ruhig ? .1 : .9); bild.lebhaft = ruhig ? .45 : .72 + .75 * bild.wi; bild.zug = .2 + bild.kraft * .75; bild.puls = .12 + laut * .75; bild.glanz = .3 - .2 * bild.li; bild.sehn = bild.se;
  const am = AMB[bild.a.id], bm = AMB[bild.b.id], hell = .80 + .28 * bild.li, st = { amb: am.map((x, i) => mix(x, bm[i], bild.wechsel) * hell), bunt: clamp(bild.bunt * 1.6) };

  // Bühne
  jubel += (jubelSoll - jubel) * Math.min(1, dt * 1.2); const leuchtet = tasteGruppe || (phase === 'gewusel' || phase === 'spiel' && !linien.art ? zeiger.gruppe : null); buehne.bewege(dt, spielt ? kapelle : null, leuchtet); let nr = 0;
  for (const id in buehne.v) { const v = buehne.v[id]; nr++; const darf = v.kommt && (phase === 'laden' || phase === 'titel' ? nr % 3 !== 0 : phase !== 'gewusel' || uhr - seit > (nr * 7 % 15) * .55); if (darf && v.da < 1) v.da = Math.min(1, v.da + dt * (phase === 'gewusel' ? .42 : .9)); if (v.hell) v.bunt = Math.min(1, v.bunt + dt * .9); if (v.licht > .16) { const g = raum.gruppen[id]; L.farbfleck(g.x, g.y - g.s * .2, g.r * .6, dt * v.licht * (.10 + v.akt * .55) * (.4 + .6 * v.bunt), misch(v.farbe, [.95, .74, .42], .5)); } }
  const schwade = bild.da * bild.da * dt * .9; if (schwade > .001) for (let i = 0; i < 2; i++) { const x = raum.w * (.5 + .52 * Math.sin(uhr * (.13 + i * .05) + i * 2.6)); L.farbfleck(x, raum.h * (raum.hoch ? .42 : .46) + Math.sin(uhr * .4 + i * 2) * raum.h * .05, raum.h * .10, schwade, misch([.72, .72, .72], [1, .95, .84], bild.li)); }
  arm.heb += ((phase === 'spiel' || phase === 'fermate' || arm.druck || lampen.l.some(q => q.hand) ? 1 : phase === 'stimmen' ? .4 : 0) - arm.heb) * Math.min(1, dt * 5); const [ax, ay] = taktstock(tv), fa = Math.min(1, dt * (phase === 'spiel' && !zeiger.unten ? 26 : 14)); arm.x += (ax - arm.x) * fa; arm.y += (ay - arm.y) * fa; arm.links = phase === 'spiel' ? (kapelle.f.glut - .5) * .8 + kapelle.welle_ * .5 : 0; arm.wiege *= Math.exp(-dt * 3);
  buehne.solist = phase === 'spiel' ? linien.solist : null; buehne.zeichne(uhr, st, ruhig); if (jubelSoll) buehne.verbeugung(uhr, st, uhr - jubelAb, ruhig); else if (phase !== 'laden' && phase !== 'titel') buehne.dirigent(uhr, st, arm, ruhig);
  rampe += ((phase === 'lampen' || phase === 'bereit' || spielt ? 1 : phase === 'gewusel' || phase === 'ruhe' || phase === 'stimmen' || phase === 'quinten' ? .75 : 0) - rampe) * Math.min(1, dt * 1.6); buehne.publikum(uhr, st, jubel, ruhig, clamp(1 - rampe * 1.5) * clamp(bild.werden * 3 - 1.6));
  if (jubel > .3 && Math.random() < dt * 9) { const x = Math.random() * raum.w; spuren.strich({ x, y: raum.h * .97, vx: (raum.pult[0] - x) * (.5 + Math.random() * .4), vy: -raum.h * (.75 + Math.random() * .3), a: 0, l: 1.5, f: [hex('#e8604e'), hex('#ffe2d0'), hex('#ffcf6d'), hex('#f0a25a')][Math.floor(Math.random() * 4)], b: 7, len: 13, s: Math.random(), frei: 1, g: raum.h * 1.25, m: .5, w: null }); }
  bild.mitte = () => { spuren.male(tv, dt, laut, bild.wi); if (bild.werden > .5 && !ruhig) spuren.regen(uhr, bild.wi, bild.li, bild.gl); };
  bild.oben = () => {
    fries.male(L, uhr); if (phase === 'gewusel') laterne(dt); if (tasteGruppe) spuren.kranz(raum.gruppen[tasteGruppe], GOLD, uhr, .9); if (stimmung) stimmung.male(L, farben); if (phase === 'spiel') { kapelle.vorn.forEach((id, i) => spuren.kranz(raum.gruppen[id], i ? [.80, .88, 1] : GOLD, uhr, i ? .5 : .72)); frei.male(L, farben, spuren, ruhig); linien.male(L, farben, spuren, ruhig); } lampen.male(L, uhr, dt, rampe);
    const raus = phase !== 'laden' && phase !== 'titel'; schriftAn = clamp(schriftAn + (raus ? -dt * 1.5 : bild.werden > .35 ? dt * .5 : 0)); if (schriftAn > .01) schrift.male(L, (raum.w - schrift.w) / 2, raum.h * (raum.hoch ? .205 : .205) - schrift.h * .5, raus ? schriftAn * .75 : schriftAn, uhr, ruhig);
  };
  L.male(uhr, dt, bild); beschildere(leuchtet);
}
// Beim Einspielen führt der Zeiger ein warmes Licht durch den dunklen Saal
const lat = { x: 0, y: 0, an: 0 };
function laterne(dt) {
  const da = zeiger.x && uhr - zeiger.zuletzt < 9; lat.an += ((da ? 1 : 0) - lat.an) * Math.min(1, dt * 2.5); if (lat.an < .03) { lat.x = zeiger.x; lat.y = zeiger.y; return; } const f = Math.min(1, dt * 11), hoch = zeiger.grob ? raum.h * .055 : 0; lat.x += (zeiger.x - lat.x) * f; lat.y += (zeiger.y - hoch - lat.y) * f; const e = Math.max(.7, Math.sqrt(raum.w * raum.h) / 930), g = lat.an * (zeiger.gruppe ? 1 : .7);
  L.farbfleck(lat.x, lat.y, 62 * e, dt * 2.6 * g, [1, .78, .42]); for (let r = 0; r < 3; r++) { const n = [6, 11, 15][r], R = [4, 11, 22][r] * e * (.9 + .1 * Math.sin(uhr * 6 + r)); for (let i = 0; i < n; i++) { const w = i / n * 6.283 + uhr * [.8, -.5, .3][r]; L.strich(lat.x + Math.cos(w) * R, lat.y + Math.sin(w) * R, r === 2 ? w : w + 1.57, [11, 12, 10][r] * e, [8, 5.5, 3][r] * e, .4, (i * .137) % 1, 1, ...misch(r ? [1, .74, .32] : [1, .97, .84], WEISS, (i * 37 % 10) / 18), g * [1, .9, .6][r]); } }
}
let farben = {};
function beschildere(id) {
  if (phase === 'spiel' && stat.schild && uhr < stat.schild.bis && (!id || zeiger.grob)) id = stat.schild.id; if (!id || !(phase === 'gewusel' || phase === 'spiel') || (phase === 'gewusel' && !(buehne.v[id].da > .3))) { ohneSchild(); return; }
  const g = raum.gruppen[id]; zeigeSchild(g.x, (zeiger.unten && zeiger.grob ? Math.min(g.y - g.ry * 1.06, zeiger.y - 64) : g.y - g.ry * 1.06), SEC[id].name, phase === 'gewusel' ? (stimmung?.solist === id ? 'solo' : '') : zusatz(id));
}

// Bildgüte an das Gerät anpassen. Bringt weniger Auflösung nichts, bremst nicht die Grafik, sondern z. B. der Stromsparmodus.
// Ohne Grafikkarte wird mager gemalt: gröber und ohne den letzten Wisch, dafür noch flüssig genug zum Dirigieren.
const G = { z: [], t: 0, vor: 0, umsonst: 0, start: 1, ruhig: 0, fertig: false };
function guete(dt) {
  if (probe.fest || G.fertig || dt > 1.5 || uhr < .8 || phase === 'ende') return; G.z.push(dt); G.t += dt; if (G.z.length < 45 && (G.t < 1.6 || G.z.length < 4)) return;
  const z = G.z.sort((a, b) => a - b), k = Math.max(1, Math.floor(z.length * .85)); let m = 0; for (let i = 0; i < k; i++) m += z[i] / k; G.z = []; G.t = 0; const setze = (g, d) => { L.guete = g; L.dichte = d; L.groesse(raum.w, raum.h, Math.min(devicePixelRatio || 1, 2)); };
  if (G.vor) { if (m > G.vor * .86 && m < .045) G.umsonst++; else { G.umsonst = 0; G.start = L.guete; } }
  if (m > .0245 && L.guete > (m > .05 ? .1 : .3) && G.umsonst < 4) { G.vor = m; const g = Math.max(.1, L.guete * (m > .07 ? .5 : .78)); if (m > .05 && g < .32) L.mager = true; setze(g, Math.max(L.mager ? .4 : .55, L.dichte * (m > .07 ? .78 : .92))); return; }
  if (G.umsonst >= 3) { L.mager = false; setze(Math.min(1, G.start * .9), 1); G.fertig = true; return; } G.vor = 0; if (m < .0175 && L.guete < 1 && ++G.ruhig > 16) { G.ruhig = 0; if (G.hoch) G.fertig = true; else { G.hoch = true; L.mager = false; setze(Math.min(1, L.guete * 1.25), Math.min(1, L.dichte * 1.1)); } }
}

const probe = { dt: +frage.get('dt') || 0, fest: frage.has('fest') };
(async () => {
  try { const v = +localStorage.getItem('klangfarben') || 0; gelernt = v >= 2; kannLinien = v >= 4; } catch {} try { await Promise.race([Promise.all([document.fonts.load('700 80px "Old Standard TT"', 'Klangfarben'), document.fonts.load('17px "Old Standard TT"')]), new Promise(r => setTimeout(r, 2500))]); } catch {}
  try { L = new Leinwand(cv); if (frage.has('klein')) { L.guete = +frage.get('klein'); L.dichte = .6; } baue(); } catch (e) { console.error(e); fehler(e.message === 'webgl2' ? 'Dieser Browser kann das Gemälde leider nicht malen, ihm fehlt WebGL 2. In einem aktuellen Chrome, Safari, Edge oder Firefox klappt es.' : 'Beim Aufbauen des Saals ist etwas schiefgegangen. Lade die Seite bitte neu.'); return; }
  for (const id in buehne.v) farben[id] = misch(buehne.v[id].farbe, [.86, .68, .40], .3); arm.x = raum.w * .62; arm.y = raum.h * .4; letzte = performance.now(); requestAnimationFrame(bildAuf);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fehler('Die Grafik ist eingeschlafen. Lade die Seite neu, dann geht es weiter.'); });
  try { await lade(); } catch (e) { console.error(e); fehler('Die Aufnahmen des Orchesters konnten nicht geladen werden. Prüf deine Verbindung und lade die Seite neu.'); }
  if (frage.has('probe')) window.probe = { probe, bild, soll, stat, zeiger, lampen, fries, linien, frei, schalte, KOMPONISTEN, get phase() { return phase; }, get allesDa() { return allesDa; }, get kapelle() { return kapelle; }, get stimmung() { return stimmung; }, get raum() { return raum; }, L, ctx, klang, buehne, spuren, beginne, bereit, klopfe, lampenprobe, zeigeEnde, get blatt() { return blatt; }, get uhr() { return uhr; } };
})();
