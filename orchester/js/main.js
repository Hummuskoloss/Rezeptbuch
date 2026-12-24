// Klangfarben: Ablauf des Abends vom leeren Saal bis zum fertigen Gemälde.

import { SCENES, SECTIONS, SEC } from './score.js';
import { Klang } from './audio.js';
import { Dirigat } from './arranger.js';
import { Raum, maleSaal, maleLandschaft, STIMMUNG, hex, misch } from './saal.js';
import { Leinwand } from './leinwand.js';
import { Buehne, AMB } from './musiker.js';
import { Spuren, GOLD, SILBER, WEISS } from './spuren.js';
import { Schriftzug } from './schrift.js';
import { Einstimmung, GRUPPEN } from './einstimmen.js';
import { Blatt, auswertung, titel, kritik, minuten } from './finale.js';

const $ = id => document.getElementById(id), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, frage = new URLSearchParams(location.search);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, DYN = [[.15, 'pp'], [.3, 'p'], [.45, 'mp'], [.6, 'mf'], [.8, 'f'], [2, 'ff']], BEW = ['ruhig', 'wiegend', 'fließend', 'erregt'];
const dyn = v => DYN.find(d => v <= d[0])[1], bew = m => BEW[Math.min(3, Math.floor(m * 4))];

let ctx, klang, L, raum, buehne, spuren, dirigat = null, stimmung = null, schrift = null, blatt = null, phase = 'laden', seit = 0, uhr = 0, letzte = 0, laut = 0, gelernt = false;
const bild = { a: STIMMUNG.nebel, b: STIMMUNG.nebel, wechsel: 0, offen: 0, bunt: 0, saallicht: .8, puls: .2, nebel: 1, herd: [.5, .15], zug: .3, kraft: 0, trift: .4, lebhaft: ruhig ? .45 : 1, werden: 0, dunkel: 0, rand: 0 }, soll = { offen: 0, bunt: 0, saallicht: .7, dunkel: 0 };
const licht = { mel: { x: 0, y: 0, an: 0, hand: false, frei: null }, geg: { x: 0, y: 0, an: 0, hand: false, frei: null, da: false } }, zeiger = { x: 0, y: 0, unten: false, art: null, gruppe: null, zuletzt: 0, heb: 0 }, arm = { x: 0, y: 0, heb: 0, druck: false, links: 0, wiege: 0 };
const stat = { einsaetze: 0, gezogen: 0, uebergaben: 0, silber: 0, gelernt: {} }; let jubel = 0, jubelSoll = 0, jubelAb = 0, wunsch = null, naechsterWunsch = 0, tasteGruppe = null, schriftAn = 0, fermateSeit = 0;

// ---------------------------------------------------------------- Oberfläche
const hin = $('hinweis'); let hinText = '', hinBis = 0;
function hinweis(text, dauer = 0) { if (text !== hinText) { hinText = text; if (text) { hin.style.width = ''; hin.textContent = text; const r = document.createRange(); r.selectNodeContents(hin); hin.style.width = Math.ceil(r.getBoundingClientRect().width) + 38 + 'px'; } hin.classList.toggle('da', !!text); } hinBis = text && dauer ? uhr + dauer : 0; }
function szene(id) { const s = SCENES[id], e = $('szene'); e.querySelector('.name').textContent = s.name; e.querySelector('.zusatz').textContent = s.zusatz; e.classList.add('da'); e.classList.remove('still'); clearTimeout(szene.t); szene.t = setTimeout(() => e.classList.add('still'), 7000); }
const schild = $('schild'); let schildText = '';
function zeigeSchild(id, x, y, text) { const t = (id ? SEC[id].name : 'Alle') + '|' + text; if (t !== schildText) { schildText = t; schild.firstElementChild.textContent = id ? SEC[id].name : 'Alle'; schild.lastElementChild.textContent = text; zeigeSchild.b = schild.offsetWidth; } const b = zeigeSchild.b || 100; schild.style.transform = `translate(${Math.round(clamp(x - b / 2, 8, raum.w - b - 8))}px, ${Math.round(Math.max(8, y - 38))}px)`; schild.classList.add('da'); }
const ohneSchild = () => { schild.classList.remove('da'); };
function fehler(t) { $('fehler').hidden = false; $('fehler').firstElementChild.textContent = t; }

const plaetze = $('plaetze'); for (const s of SECTIONS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = s.id; plaetze.append(b); }
function plaetzeSetzen() { for (const b of plaetze.children) { const g = raum.gruppen[b.dataset.id]; Object.assign(b.style, { left: g.x - g.rx + 'px', top: g.y - g.ry + 'px', width: g.rx * 2 + 'px', height: g.ry * 2 + 'px' }); beschrifte(b.dataset.id); } }
function beschrifte(id) { const b = plaetze.children[SEC[id].i], g = dirigat?.g[id]; const t = SEC[id].name + (g?.on ? `, spielen ${dyn(g.level)}, ${bew(g.motion)}` : ', schweigen') + (dirigat?.lichter.mel.soll === id ? ', tragen die Melodie' : ''); if (b.textContent !== t) b.textContent = t; }

// ---------------------------------------------------------------- Saal aufbauen
function baue() {
  const w = innerWidth, h = innerHeight; raum = new Raum(w, h); L.groesse(w, h, Math.min(devicePixelRatio || 1, 2)); L.vorlage('saal', maleSaal(raum)); for (const id in STIMMUNG) L.vorlage(id, maleLandschaft(id, raum)); bild.herd = [raum.pult[0] / w, 1 - raum.pult[1] / h];
  if (!buehne) { buehne = new Buehne(raum, L); spuren = new Spuren(L, raum); for (const id in buehne.v) { buehne.v[id].da = 0; buehne.v[id].bunt = 0; } } else { buehne.raum = spuren.raum = raum; if (stimmung) stimmung.raum = raum; } const s = Math.min(w * (raum.hoch ? .9 : .66), h * 1.15); schrift = new Schriftzug('Klangfarben', s, '"Old Standard TT", "Bodoni 72", Didot, Georgia, serif'); plaetzeSetzen();
  for (const k of ['mel', 'geg']) { const q = licht[k]; if (!q.x) { q.x = w / 2; q.y = h * .4; } q.frei = q.frei && [clamp(q.frei[0], 20, w - 20), clamp(q.frei[1], 20, h - 20)]; }
}
let bauZeit; addEventListener('resize', () => { clearTimeout(bauZeit); bauZeit = setTimeout(() => raum && (raum.w !== innerWidth || raum.h !== innerHeight) && baue(), 180); });

function wechsle(p) { phase = p; seit = uhr; }

// ---------------------------------------------------------------- Ablauf
async function lade() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); klang = new Klang(ctx, { sparsam: (navigator.deviceMemory || 8) <= 2 }); const los = $('los');
  const reihe = ['violinen', 'celli', 'bratschen', 'floeten', 'saal', 'harfe', 'klarinetten', 'hoerner', 'kontrabass', 'oboen', 'trompeten', 'fagotte', 'posaunen', 'pauken', 'glocken', 'orgel'];
  await klang.load({ order: reihe, onBytes: a => { los.lastElementChild.style.transform = `scaleX(${a.toFixed(3)})`; }, onReady: id => { if (buehne.v[id]) buehne.v[id].da = .001; } });
  los.disabled = false; los.firstElementChild.textContent = 'Ans Pult treten'; if (phase === 'laden') wechsle('titel');
}
$('los').onclick = async () => {
  if (phase !== 'titel') return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} ctx.resume(); document.activeElement?.blur(); $('titel').classList.add('weg'); setTimeout(() => ($('titel').hidden = true), 900); $('ueberspringen').hidden = false;
  stimmung = new Einstimmung(klang, raum); klang.murmeln(true, ctx.currentTime, 2.5, .55); soll.saallicht = .9; wechsle('gewusel');
};
$('ueberspringen').onclick = () => { if (!stimmung) return; const t = ctx.currentTime; klang.stille(t, .4); klang.murmeln(false, t, 1); stimmung = null; for (const s of SECTIONS) klang.level(s.id, 0, t + .1, .3); bereit(); };

function klopfe() { const t = ctx.currentTime; for (let i = 0; i < 3; i++) klang.geraeusch('tap', t + i * .17, [.55, .5, .7][i]); stimmung.stille(t); klang.murmeln(false, t + .5, 1.6); hinweis(''); soll.saallicht = .62; wechsle('ruhe'); }
function bereit() { $('ueberspringen').hidden = true; soll.bunt = 1; soll.saallicht = .5; for (const id in buehne.v) { buehne.v[id].bunt = 1; buehne.v[id].soll = 0; } wechsle('bereit'); hinweis('Heb den Taktstock: drücken und halten.'); }
function beginne() {
  const t = ctx.currentTime + .30; stimmung = null; hinweis(''); dirigat = new Dirigat(klang, { onBild: id => szene(id), onTakt: () => {} }); dirigat.gipfel = { swell: 2.7, swells: 1.05 }; dirigat.beginne(t, 'nebel'); dirigat.setze('harfe', { level: .46, motion: .3 }); dirigat.leuchte('floeten'); Object.assign(licht.mel, { x: raum.pult[0], y: raum.pult[1] - raum.pult[2] * 1.8, an: 0, frei: null }); licht.geg.da = false;
  Object.assign(stat, { einsaetze: 0, gezogen: 0, uebergaben: 0, silber: 0, gelernt: gelernt ? { einsatz: 1, pause: 1, ziehen: 1, licht: 1, bild: 1, silber: 0, schluss: 0 } : {} }); $('hilfe').hidden = false; plaetze.hidden = false; wunsch = null; naechsterWunsch = uhr + 40; wechsle('spiel');
}
$('schluss').onclick = () => { if (phase !== 'spiel') return; dirigat.schliesse(); $('schluss').hidden = true; hinweis('Gleich kommt der letzte Akkord.', 6); };
function winkAb() { if (phase !== 'fermate') return; const t = ctx.currentTime + .03; stat.fermate = t - dirigat.schlussZeit; dirigat.abschlag(t); hinweis(''); $('hilfe').hidden = plaetze.hidden = true; for (let i = 0; i < 60; i++) spuren.funke(raum.pult[0], raum.pult[1] - raum.pult[2] * 1.6, misch(GOLD, WEISS, Math.random()), 1.4, 1.8, 190); klang.geraeusch('applaus', t + 2.1, .85); setTimeout(() => { jubelSoll = 1; jubelAb = uhr; soll.saallicht = .95; }, 2100); $('szene').classList.remove('da'); setTimeout(zeigeEnde, 7600); wechsle('applaus'); }

function zeigeEnde() {
  if (phase !== 'applaus') return; const a = auswertung(dirigat, stat.fermate), n = titel(a); $('ende').hidden = false; $('szene').classList.remove('da'); $('werk').textContent = n; $('angaben').textContent = `${new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}, ${minuten(a.dauer)}`; $('kritik').textContent = kritik(a); $('blatt').setAttribute('aria-label', `Gemälde deiner Aufführung: ${n}`); $('meldung').textContent = '';
  const c = $('blatt'), neu = c.cloneNode(); c.replaceWith(neu); try { blatt = new Blatt(neu, dirigat, a, Math.min(2, Math.max(1.35, devicePixelRatio || 1))); blatt.name = n; blatt.start = performance.now(); } catch (e) { console.error(e); blatt = null; } wechsle('ende'); gelernt = true; try { localStorage.setItem('klangfarben', '1'); } catch {}
}
$('nochmal').onclick = () => { blatt?.frei(); blatt = null; $('ende').hidden = true; jubelSoll = jubel = 0; dirigat = null; bild.a = bild.b = STIMMUNG.nebel; bild.wechsel = 0; soll.offen = 0; spuren.p = []; spuren.klang = []; licht.mel.an = licht.geg.an = 0; klang.stille(ctx.currentTime, .3); bereit(); };
let downloads = null; (async () => { try { downloads = await window.claude?.use?.('downloads'); } catch {} $('speichern').hidden = !downloads; })();
$('speichern').onclick = async () => { const m = $('meldung'); try { m.textContent = 'Einen Moment …'; const b = await blatt.datei(); await downloads.save({ filename: blatt.name.replace(/\s+/g, '-') + '.jpg', data: b }); m.textContent = 'Gespeichert.'; } catch { m.textContent = 'Das Speichern hat nicht geklappt.'; } };
const spick = auf => { $('spickzettel').hidden = !auf; $('hilfe').setAttribute('aria-expanded', auf); if (auf) $('hilfezu').focus(); }; $('hilfe').onclick = () => spick($('spickzettel').hidden); $('hilfezu').onclick = () => spick(false);

// ---------------------------------------------------------------- Hinweise beim ersten Dirigat
function lehre() {
  const g = stat.gelernt, p = uhr - seit; if (hinBis && uhr > hinBis) hinweis(''); if (phase !== 'spiel') return; const frei = !hinText && !stat.pause || uhr > (stat.pause || 0);
  if (!g.einsatz) { if (p > 3.5 && !hinText) { hinweis('Tipp die Violinen an, dann setzen sie ein.'); wunsch = { id: 'violinen', bis: uhr + 60 }; } if (stat.einsaetze) { g.einsatz = 1; stat.pause = uhr + 1; wunsch = null; hinweis('Noch einmal antippen, und sie schweigen wieder.', 5); } }
  else if (!g.ziehen) { if (!hinText && frei) hinweis('Zieh eine Gruppe nach oben: lauter. Zur Seite: bewegter.'); if (stat.gezogen > .5 && !zeiger.unten) { g.ziehen = 1; stat.pause = uhr + 4; hinweis(''); } }
  else if (!g.licht) { if (!hinText && frei) hinweis('Das goldene Licht trägt die Melodie. Zieh es zu einer anderen Gruppe.'); if (stat.uebergaben) { g.licht = 1; stat.pause = uhr + 8; hinweis(''); } }
  else if (!g.bild && dirigat.vorher) { g.bild = 1; hinweis('Das Bild folgt deinem Klang: Viel und hell, wenig und dunkel, jede Mischung führt woandershin.', 9); stat.pause = uhr + 14; }
  if (!licht.geg.da && p > (gelernt ? 25 : 62)) { licht.geg.da = true; licht.geg.frei = [raum.w * .5, raum.bogen.o + 30]; licht.geg.x = raum.w / 2; licht.geg.y = -30; if (!g.silber && !hinText) hinweis('Ein silbernes Licht kommt dazu: die Gegenstimme.', 8); g.silber = 1; }
  if ($('schluss').hidden && p > (gelernt ? 20 : 78) && dirigat.phase === 'spielt') { $('schluss').hidden = false; if (!g.schluss) stat.schlussHinweis = uhr + 16; g.schluss = 1; } if (stat.schlussHinweis && uhr > stat.schlussHinweis && !hinText) { stat.schlussHinweis = 0; hinweis('Wenn du fertig bist, wartet unten rechts der Schlussakkord.', 7); }
  if (uhr > naechsterWunsch && g.licht) { if (uhr - zeiger.zuletzt > 7) wunsch = { id: dirigat.wunsch(), bis: uhr + 7 }; naechsterWunsch = uhr + 22; } if (wunsch && (uhr > wunsch.bis || dirigat.g[wunsch.id]?.on)) wunsch = null;
}

// ---------------------------------------------------------------- Zeiger
const cv = $('bild'); const nahe = (q, x, y, r) => q.an > .3 && Math.hypot(q.x - x, q.y - y) < r;
function unterZeiger(x, y, grob) { // im Strahlenkranz eines Lichts hat eine Figur Vorrang, in seiner Mitte das Licht
  if (phase !== 'spiel') return { art: null }; const id = raum.treffer(x, y, grob ? 14 : 4), figur = raum.treffer(x, y, 0, .5); for (const art of ['mel', 'geg']) if ((art === 'mel' || licht.geg.da) && nahe(licht[art], x, y, figur ? (grob ? 24 : 17) : (grob ? 40 : 30))) return { art, id: figur || dirigat.lichter[art].soll || id }; return id ? { art: 'gruppe', id } : { art: 'alle' };
}
cv.addEventListener('pointerdown', e => {
  if (zeiger.unten) return; const x = e.clientX, y = e.clientY, grob = e.pointerType !== 'mouse'; Object.assign(zeiger, { x, y, unten: true, id: e.pointerId, x0: x, y0: y, lx: x, ly: y, t0: performance.now(), weit: 0, grob, zuletzt: uhr }); try { cv.setPointerCapture(e.pointerId); } catch {} arm.druck = true; if (ctx && ctx.state !== 'running' && phase !== 'laden' && phase !== 'titel') ctx.resume();
  if (phase === 'gewusel') { if (uhr - seit > 1.2) klopfe(); return; } if (phase === 'bereit') { for (const id in buehne.v) buehne.v[id].soll = 1; hinweis('Loslassen, dann beginnt die Musik.'); return; } if (phase === 'fermate') { winkAb(); return; } if (phase === 'stimmen') { zeiger.art = 'stimmen'; return; }
  const u = unterZeiger(x, y, grob); zeiger.art = u.art; zeiger.ziel = u.id; if (u.art === 'mel' || u.art === 'geg') { licht[u.art].hand = true; cv.classList.add('zieht'); } else if (u.id) { const g = dirigat.g[u.id]; zeiger.war = g.on; zeiger.l = g.on ? g.level : 0; zeiger.m = g.motion; }
});
cv.addEventListener('pointermove', e => {
  if (zeiger.unten && e.pointerId !== zeiger.id) return; const x = e.clientX, y = e.clientY, dx = x - (zeiger.lx ?? x), dy = y - (zeiger.ly ?? y); Object.assign(zeiger, { x, y, lx: x, ly: y, zuletzt: uhr, grob: e.pointerType !== 'mouse' }); arm.wiege = clamp(arm.wiege + dx * .01, -1, 1);
  if (!zeiger.unten) { if (e.pointerType === 'mouse') { const u = unterZeiger(x, y, false); zeiger.gruppe = u.art === 'gruppe' ? u.id : null; cv.classList.toggle('greif', !!u.art && u.art !== 'alle'); } return; }
  zeiger.weit = Math.max(zeiger.weit, Math.hypot(x - zeiger.x0, y - zeiger.y0)); if (phase === 'stimmen' && zeiger.art === 'stimmen') { stimmung.zieh(-dy / stimmung.jeCent()); return; } if (phase !== 'spiel') return;
  const hh = Math.min(300, raum.h * .34), ww = Math.min(300, raum.w * .42);
  if (zeiger.art === 'mel' || zeiger.art === 'geg') { if (zeiger.weit <= 9) return; const id = raum.treffer(x, y - (zeiger.grob ? 26 : 0), 6), alt = dirigat.lichter[zeiger.art].soll; if (id !== alt) { dirigat.leuchte(id, zeiger.art); if (id && alt !== id) { zeiger.art === 'mel' ? stat.uebergaben++ : stat.silber++; } if (alt) beschrifte(alt); if (id) beschrifte(id); } }
  else if (zeiger.art === 'gruppe' && zeiger.weit > 9) { if (!zeiger.gezogen) { zeiger.gezogen = true; zeiger.y0 = y; zeiger.x0 = x; if (!zeiger.war) { zeiger.l = .3; stat.einsaetze++; } } const l = clamp(zeiger.l + (zeiger.y0 - y) / hh), m = clamp(zeiger.m + (x - zeiger.x0) / ww); dirigat.setze(zeiger.ziel, { level: l, motion: m, on: l > .025 }); stat.gezogen += (Math.abs(dx) + Math.abs(dy)) / 260; if (wunsch?.id === zeiger.ziel) wunsch = null; }
  else if (zeiger.art === 'alle' && zeiger.weit > 9) { for (const g of dirigat.gruppen) if (g.on) dirigat.setze(g.id, { level: Math.max(.05, g.level - dy / hh), motion: g.motion + dx / ww, on: true }); }
});
function los(e) {
  if (!zeiger.unten || (e && e.pointerId !== zeiger.id)) return; const kurz = zeiger.weit <= 9, art = zeiger.art; Object.assign(zeiger, { unten: false, art: null, gezogen: false, zuletzt: uhr }); arm.druck = false; cv.classList.remove('zieht'); if (phase === 'bereit') { if (e?.type === 'pointerup') beginne(); return; } if (phase !== 'spiel') return;
  if (art === 'mel' || art === 'geg') { const q = licht[art]; q.hand = false; if (kurz) { if (zeiger.ziel) tippe(zeiger.ziel); if (zeiger.grob) zeiger.gruppe = null; return; } q.frei = dirigat.lichter[art].soll ? null : [clamp(zeiger.x, 24, raum.w - 24), clamp(zeiger.y - (zeiger.grob ? 26 : 0), 30, raum.h - 60)]; if (art === 'mel' && !dirigat.lichter.mel.soll) hinweis('Ohne Gruppe unter dem Licht schweigt die Melodie.', 4); }
  else if (art === 'gruppe') { if (kurz) tippe(zeiger.ziel); else { beschrifte(zeiger.ziel); zeiger.nach = { id: zeiger.ziel, bis: uhr + 1.3 }; } } if (zeiger.grob) zeiger.gruppe = null;
}
cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los); cv.addEventListener('lostpointercapture', los); cv.addEventListener('pointerleave', () => { if (!zeiger.unten) zeiger.gruppe = null; }); cv.addEventListener('contextmenu', e => e.preventDefault());
const tippe = id => { schalte(id); beschrifte(id); zeiger.nach = { id, bis: uhr + 1.3 }; }; // ein kurzer Tipp gilt immer der Gruppe, auch wenn gerade ein Licht davor schwebt
function schalte(id) { const g = dirigat.g[id], an = !g.on; dirigat.setze(id, { on: an }); if (an) { stat.einsaetze++; const q = raum.gruppen[id]; for (let i = 0; i < 16; i++) spuren.funke(q.x + (Math.random() - .5) * q.r, q.y, misch(buehne.v[id].farbe, WEISS, Math.random() * .5), 1.1, 1.1, 90); if (wunsch?.id === id) wunsch = null; } }

// Tastatur: Gruppen sind Knöpfe an ihren Plätzen
plaetze.addEventListener('focusin', e => { tasteGruppe = e.target.dataset.id; }); plaetze.addEventListener('focusout', () => { tasteGruppe = null; });
plaetze.addEventListener('keydown', e => {
  if (phase !== 'spiel') return; const id = e.target.dataset.id, g = dirigat.g[id], k = e.key; zeiger.zuletzt = uhr;
  if (k === 'Enter' || k === ' ') schalte(id); else if (k === 'ArrowUp') dirigat.setze(id, { level: (g.on ? g.level : 0) + .08 }); else if (k === 'ArrowDown') dirigat.setze(id, { level: g.level - .08 }); else if (k === 'ArrowRight') dirigat.setze(id, { motion: g.motion + .1, on: g.on }); else if (k === 'ArrowLeft') dirigat.setze(id, { motion: g.motion - .1, on: g.on }); else if (k === 'm' || k === 'M') { const alt = dirigat.lichter.mel.soll; dirigat.leuchte(id); licht.mel.frei = null; if (alt !== id) stat.uebergaben++; if (alt) beschrifte(alt); } else if ((k === 'g' || k === 'G') && licht.geg.da) { dirigat.leuchte(id, 'geg'); licht.geg.frei = null; } else return;
  if (k.startsWith('Arrow')) stat.gezogen += .3; e.preventDefault(); beschrifte(id);
});
addEventListener('keydown', e => {
  if (e.repeat && phase !== 'stimmen') return; if (e.key === 'Escape' && !$('spickzettel').hidden) { spick(false); return; } if (e.target.closest?.('button')) return; const leer = e.key === ' ' || e.key === 'Enter';
  if (phase === 'gewusel' && leer) klopfe(); else if (phase === 'stimmen' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) stimmung.zieh(e.key === 'ArrowUp' ? 2 : -2); else if (phase === 'bereit' && leer) { for (const id in buehne.v) buehne.v[id].soll = 1; taste = true; arm.druck = true; hinweis('Loslassen, dann beginnt die Musik.'); } else if (phase === 'fermate' && leer) winkAb(); else return; e.preventDefault();
}); let taste = false; addEventListener('keyup', () => { if (taste) { taste = false; arm.druck = false; if (phase === 'bereit') beginne(); } });
document.addEventListener('visibilitychange', () => { if (!ctx || phase === 'laden' || phase === 'titel') return; if (document.hidden) ctx.suspend(); else { ctx.resume(); letzte = performance.now(); } });
let bremse = 0; setInterval(() => { if (dirigat && ctx.state === 'running') dirigat.advance(ctx.currentTime + clamp(bremse * 1.9, .24, .9)); }, 45); // stockt das Bild, plant die Musik weiter voraus

// ---------------------------------------------------------------- Einstimmen, Schritt für Schritt
function stimme(dt) {
  if (!stimmung) return; const t = ctx.currentTime, s = stimmung.tick(t, dt), p = uhr - seit;
  for (let i = stimmung.ereignisse.length - 1; i >= 0; i--) { const e = stimmung.ereignisse[i]; if (e.t <= t) { stimmung.ereignisse.splice(i, 1); klinge(e, t); } }
  if (phase === 'gewusel') { for (const id in buehne.v) buehne.v[id].soll = klang.bus[id].level > .1 && spuren.klang.some(k => k.e.id === id) ? 1 : 0; if (p > 2.6 && !hinText) hinweis('Klopf ans Pult, dann wird es still.'); }
  else if (phase === 'ruhe') { for (const id in buehne.v) buehne.v[id].soll = 0; if (s === 'still' && p > 2.6) { stimmung.oboe(t + .08); buehne.v.oboen.soll = 1; hinweis('Die Oboe gibt das A.'); } if (s === 'oboe' && p > 6) { stimmung.gruppe(t); wechsle('stimmen'); for (const id of stimmung.G.ids) buehne.v[id].soll = 1; hinweis(`Zieh ${stimmung.G.name} auf die goldene Linie, bis der Ton nicht mehr schwebt.`); } }
  else if (phase === 'stimmen') {
    if (s === 'sitzt' && !stimmung.gesagt) { stimmung.gesagt = 1; for (const id of stimmung.G.ids) buehne.v[id].hell = 1; soll.bunt = (stimmung.n + 1) / GRUPPEN.length * .92; hinweis(stimmung.G.fertig); const g = stimmung.G; for (const id of g.ids) { const q = raum.gruppen[id]; for (let i = 0; i < 22; i++) spuren.funke(q.x + (Math.random() - .5) * q.r * 1.4, q.y + (Math.random() - .5) * q.r * .6, misch(buehne.v[id].farbe, WEISS, Math.random() * .4), 1.3, 1.8, 90); } }
    if (s === 'sitzt' && t - stimmung.seit > 1.7) { stimmung.gesagt = 0; if (stimmung.n < GRUPPEN.length - 1) { stimmung.gruppe(t); for (const id of stimmung.G.ids) buehne.v[id].soll = 1; hinweis(`Jetzt ${stimmung.G.name}.`); } else { stimmung.quinten(t + .15); soll.bunt = 1; hinweis(''); for (const id in buehne.v) buehne.v[id].soll = 1; wechsle('quinten'); } }
  } else if (phase === 'quinten') { if (p > 4.6) for (const id in buehne.v) buehne.v[id].soll = 0; if (p > 6.6) { stimmung = null; for (const x of SECTIONS) klang.level(x.id, 0, t, .3); bereit(); } }
}

function klinge(e, t) { buehne.ereignis(e, t); if (e.id === 'orgel') return; const q = raum.gruppen[e.id]; if (!q) return; const s = e.r ? null : q.sitze[Math.floor(Math.random() * q.sitze.length)], M = e.r === 1 ? licht.mel : licht.geg; spuren.ton(e, s ? [s.sx + s.blick * s.s * .3, s.sy - s.s * .95, s.s] : [M.x, M.y, q.s * .5], t); if (e.r === 1) licht.mel.schlag = 1; if (e.r === 2) licht.geg.schlag = 1; }

// ---------------------------------------------------------------- Jedes Bild
function lichter(dt) {
  for (const k of ['mel', 'geg']) { const q = licht[k], id = dirigat?.lichter[k].soll, da = dirigat && (phase === 'spiel') && (k === 'mel' || q.da); q.an += ((da ? 1 : 0) - q.an) * Math.min(1, dt * 2.2); q.schlag = (q.schlag || 0) * Math.exp(-dt * 3.2); let x = q.x, y = q.y; if (q.hand) { x = zeiger.x; y = zeiger.y - (zeiger.grob ? 26 : 0); } else if (id) { const p = raum.gruppen[id][k === 'mel' ? 'licht' : 'licht2']; x = p[0] + Math.sin(uhr * .7) * 4; y = p[1] + Math.cos(uhr * .9) * 3; } else if (q.frei) { [x, y] = q.frei; y += Math.sin(uhr) * 5; }
    const f = 1 - Math.exp(-dt * (q.hand ? 22 : 5)), ox = q.x, oy = q.y; q.x += (x - q.x) * f; q.y += (y - q.y) * f; const weg = Math.hypot(q.x - ox, q.y - oy); if (weg > 3 && q.an > .4) for (let i = 0; i < Math.min(4, weg / 5); i++) spuren.funke(mix(ox, q.x, Math.random()), mix(oy, q.y, Math.random()), misch(k === 'mel' ? GOLD : SILBER, WEISS, Math.random() * .5), .9, .9, 18); }
}
function bildAuf(now) {
  requestAnimationFrame(bildAuf); if (document.hidden || now - letzte < 12) return; const echt = (now - letzte) / 1000, dt = probe.dt || Math.min(.4, echt); letzte = now; uhr += dt; bremse = Math.max(Math.min(echt, .5), bremse * .96); guete(echt); if (phase === 'ende') { if (blatt && !blatt.voll) blatt.voll = blatt.weiter(clamp((now - blatt.start) / (ruhig ? 1200 : 9000)) ** 1.3); if (blatt?.voll || uhr - seit > 2.5) return; }
  const t = ctx ? ctx.currentTime : 0, tv = t - (ctx?.outputLatency || 0) * .8; laut += (clamp(klang?.laut() * 4.5 || 0) - laut) * Math.min(1, dt * 8);
  if (dirigat) { const E = dirigat.ereignisse; for (let i = E.length - 1; i >= 0; i--) if (E[i].t <= tv + .015) { const e = E[i]; E[i] = E[E.length - 1]; E.pop(); klinge(e, tv); } if (phase === 'spiel' && dirigat.phase === 'fermate' && tv > dirigat.schlussZeit) { wechsle('fermate'); hinweis('Halt den Klang, so lange du willst. Tippen zum Abwinken.'); for (let i = 0; i < 90; i++) { const g = raum.gruppen[SECTIONS[i % 14].id]; if (dirigat.g[SECTIONS[i % 14].id].on) spuren.funke(g.x, g.y, misch(buehne.v[SECTIONS[i % 14].id].farbe, WEISS, Math.random() * .5), 1.6, 2.4, 200); } } if (phase === 'fermate' && uhr - seit > 14) winkAb(); }
  if (phase !== 'laden' && phase !== 'titel') stimme(dt); lehre(); lichter(dt);

  // Stimmung des Bildes
  const spielt = phase === 'spiel' || phase === 'fermate', lg = spielt ? dirigat.lage() : [0, 0]; if (spielt) { const z = dirigat.ziel || dirigat.bild.id; if (z !== bild.b.id && bild.a === bild.b) { bild.b = STIMMUNG[z]; bild.wechsel = 0; } const id = dirigat.bild.id; soll.offen = clamp(.06 + lg[0] * .62 + { nebel: 0, garten: .1, nacht: .14, sturm: .12, licht: .3 }[id] + Math.min(.16, dirigat.runden * .07)); soll.saallicht = { nebel: .58, garten: .8, nacht: .42, sturm: .5, licht: .95 }[id]; if (phase === 'fermate') soll.offen = Math.min(1, soll.offen + .25); }
  if (bild.a !== bild.b) { bild.wechsel += dt / 6.5; if (bild.wechsel >= 1) { bild.a = bild.b; bild.wechsel = 0; } } const zu = (k, v) => { bild[k] += ((soll[k]) - bild[k]) * Math.min(1, dt * v); }; zu('offen', .35); zu('bunt', phase === 'stimmen' || phase === 'quinten' ? .9 : 1.4); zu('saallicht', .7); zu('dunkel', 1.5);
  bild.werden = clamp(bild.werden + dt / (ruhig ? .6 : 3.6)); bild.kraft += ((lg[0] || 0) - bild.kraft) * Math.min(1, dt * .8); bild.trift = (ruhig ? .1 : .5) + bild.kraft * (ruhig ? .1 : .9); bild.zug = .25 + bild.kraft * .75; bild.puls = .12 + laut * .75; bild.nebel = 1;
  const am = AMB[bild.a.id], bm = AMB[bild.b.id], st = { amb: am.map((x, i) => mix(x, bm[i], bild.wechsel)), bunt: clamp(bild.bunt * 2.2) };

  // Bühne
  jubel += (jubelSoll - jubel) * Math.min(1, dt * 1.2); const wer = tasteGruppe || (zeiger.unten ? (zeiger.art === 'gruppe' ? zeiger.ziel : null) : zeiger.gruppe); buehne.bewege(dt, spielt ? dirigat : null, wer);
  for (const id in buehne.v) { const v = buehne.v[id]; if (v.da > 0 && v.da < 1) v.da = Math.min(1, v.da + dt * .9); if (v.hell) v.bunt = Math.min(1, v.bunt + dt * .9); v.mel += ((spielt && (dirigat.lichter.mel.id === id || dirigat.lichter.geg.id === id) ? 1 : 0) - v.mel) * Math.min(1, dt * 4); if (v.licht > .12) { const g = raum.gruppen[id]; L.farbfleck(g.x, g.y - g.s * .2, g.r * .62, dt * v.licht * (.25 + v.akt * .9) * v.bunt, v.farbe); } }
  arm.heb += ((phase === 'spiel' || phase === 'fermate' || arm.druck ? 1 : phase === 'stimmen' ? .4 : 0) - arm.heb) * Math.min(1, dt * 5); const ax = zeiger.x || raum.w * .62, ay = zeiger.y || raum.h * .4; arm.x += (ax - arm.x) * Math.min(1, dt * 14); arm.y += (ay - arm.y) * Math.min(1, dt * 14); arm.wiege *= Math.exp(-dt * 3);
  buehne.zeichne(uhr, st, ruhig); if (jubelSoll) buehne.verbeugung(uhr, st, uhr - jubelAb, ruhig); else if (phase !== 'laden' && phase !== 'titel') buehne.dirigent(uhr, st, arm, ruhig); if (bild.werden > .7) buehne.publikum(uhr, st, jubel, ruhig);
  if (jubel > .3 && Math.random() < dt * 9) { const x = Math.random() * raum.w; spuren.strich({ x, y: raum.h * .97, vx: (raum.pult[0] - x) * (.5 + Math.random() * .4), vy: -raum.h * (.75 + Math.random() * .3), a: 0, l: 1.5, f: [hex('#ff5a6e'), hex('#ffd9e2'), hex('#ffcf4d'), hex('#ff8a5a')][Math.floor(Math.random() * 4)], b: 7, len: 13, s: Math.random(), frei: 1, g: raum.h * 1.25, m: .5, w: null }); }
  bild.mitte = () => spuren.male(tv, dt, laut);
  bild.oben = () => {
    if (wer && phase === 'spiel') spuren.kranz(raum.gruppen[wer], buehne.v[wer].farbe, uhr, .9); if (wunsch && phase === 'spiel') spuren.kranz(raum.gruppen[wunsch.id], misch(buehne.v[wunsch.id].farbe, GOLD, .4), uhr * 1.6, .55 + .4 * Math.sin(uhr * 3.2)); if (stimmung) stimmung.male(L, farben);
    for (const k of ['geg', 'mel']) { const q = licht[k], id = phase === 'spiel' && dirigat.lichter[k].soll; q.kranz = id && q.kranzId === id ? Math.min(1, (q.kranz || 0) + dt * 2.5) : 0; q.kranzId = id; if (id && q.an > .05) spuren.saum(raum.gruppen[id], [q.x, q.y], k === 'geg', uhr, q.an * q.kranz * (.75 + .25 * (q.schlag || 0)), k === 'geg' ? 1.2 : 1.1); }
    if (licht.geg.an > .05) spuren.licht(licht.geg.x, licht.geg.y, uhr, licht.geg.schlag || 0, true, licht.geg.an * .8); if (licht.mel.an > .05) spuren.licht(licht.mel.x, licht.mel.y, uhr, licht.mel.schlag || 0, false, licht.mel.an);
    const raus = phase !== 'laden' && phase !== 'titel'; schriftAn = clamp(schriftAn + (raus ? -dt * 1.5 : bild.werden > .35 ? dt * .5 : 0)); if (schriftAn > .01) schrift.male(L, (raum.w - schrift.w) / 2, raum.h * (raum.hoch ? .25 : .30) - schrift.h * .5, raus ? schriftAn * .75 : schriftAn, uhr, ruhig);
  };
  L.male(uhr, dt, bild); beschildere(wer);
}
let farben = {};
function beschildere(wer) { // Namensschild an der Gruppe, auf die man zeigt
  let id = null, text = '', x, y; if (phase === 'spiel') { if (zeiger.unten && zeiger.art === 'alle' && zeiger.weit > 9) { zeigeSchild(null, zeiger.x, zeiger.y - 14, dirigat.gruppen.some(g => g.on) ? 'führen' : 'schweigen'); return; } if (zeiger.unten && (zeiger.art === 'mel' || zeiger.art === 'geg')) { id = dirigat.lichter[zeiger.art].soll; text = zeiger.art === 'mel' ? 'Melodie' : 'Gegenstimme'; } else id = wer || (zeiger.nach && uhr < zeiger.nach.bis ? zeiger.nach.id : wunsch?.id); }
  if (!id) { ohneSchild(); return; } const g = raum.gruppen[id], d = dirigat.g[id]; x = g.x; y = g.y - g.ry * 1.06; if (!text) text = d.on ? `${dyn(d.level)}, ${bew(d.motion)}` : d.licht ? 'Melodie' : wunsch?.id === id ? 'Einsatz?' : 'schweigen'; if (zeiger.unten && zeiger.grob) y = Math.min(y, zeiger.y - 46); zeigeSchild(id, x, y, text);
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
  try { gelernt = localStorage.getItem('klangfarben') === '1'; } catch {} try { await Promise.race([Promise.all([document.fonts.load('700 80px "Old Standard TT"', 'Klangfarben'), document.fonts.load('17px "Old Standard TT"')]), new Promise(r => setTimeout(r, 2500))]); } catch {}
  try { L = new Leinwand(cv); if (frage.has('klein')) { L.guete = +frage.get('klein'); L.dichte = .6; } baue(); } catch (e) { console.error(e); fehler(e.message === 'webgl2' ? 'Dieser Browser kann das Gemälde leider nicht malen, ihm fehlt WebGL 2. In einem aktuellen Chrome, Safari, Edge oder Firefox klappt es.' : 'Beim Aufbauen des Saals ist etwas schiefgegangen. Lade die Seite bitte neu.'); return; }
  for (const id in buehne.v) farben[id] = buehne.v[id].farbe; arm.x = raum.w * .62; arm.y = raum.h * .4; letzte = performance.now(); requestAnimationFrame(bildAuf);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fehler('Die Grafik ist eingeschlafen. Lade die Seite neu, dann geht es weiter.'); });
  try { await lade(); } catch (e) { console.error(e); fehler('Die Aufnahmen des Orchesters konnten nicht geladen werden. Prüf deine Verbindung und lade die Seite neu.'); }
  if (frage.has('probe')) window.probe = { probe, bild, soll, licht, stat, zeiger, get phase() { return phase; }, get dirigat() { return dirigat; }, get stimmung() { return stimmung; }, get raum() { return raum; }, L, ctx, klang, buehne, spuren, beginne, bereit, zeigeEnde, get blatt() { return blatt; }, get uhr() { return uhr; } };
})();
