// PROEFVERSIE (?proef): zelfde functies als js/samen.js, maar zonder inloggen en zonder database. In een kamer spelen twee nagemaakte vrienden mee.
import { maakPotje } from './potje.js?v=1';
import { MILLIE as M } from './config.js?v=1';
const ik = { uid: 'ik', naam: 'Jij', foto: '' }, B = [{ uid: 'b1', naam: 'Sanne' }, { uid: 'b2', naam: 'Youssef' }], rec = {}; ik.naam = window.PROEFNAAM || 'Katnuf';
const V = [{ uid: 'b1', naam: 'Sanne', foto: '', records: { millie: { score: 64000, goed: 7, tijd: 121 } } }, { uid: 'b2', naam: 'Youssef', foto: '', records: { millie: { score: 16000, goed: 5, tijd: 74 } } }, { uid: 'b3', naam: 'Fatima', foto: '', records: { millie: { score: 250000, goed: 9, tijd: 203 } } }];
export const begin = async () => ik, kan = () => true, mijnRecord = s => rec[s] || null, vrienden = async () => V, mijnCode = () => 'VBKRTSN', vriendLink = () => 'https://snorgames.nl/#vriend-VBKRTSN', vriendWeg = async () => { };
export const beter = (a, b) => !b || a.score > b.score || a.score === b.score && a.tijd < b.tijd;
export async function zetRecord(s, r) { if (!(r.score > 0) || !beter(r, rec[s])) return false; rec[s] = r; return true; }
export async function vriendErbij() { throw Error('Dit is de proefversie. Vrienden toevoegen kan straks op de site.'); }
export const maakKamer = async () => 'SNRPT';
export async function kamer(code) {
  let D = { spel: 'millie', baas: 'ik', speler: 'ik', host: null, fase: 'wacht', potje: 0, uitslag: {}, leden: { ik: { naam: ik.naam, foto: '', op: 1 } } }, opK, opS, opA, uit = false, bot = null, botT, laatst = null; const T = [], later = (s, f) => { const t = setTimeout(() => { if (!uit) f(); }, s * 1000); T.push(t); return t; };
  const meld = () => { if (!uit) setTimeout(() => { if (!uit) opK?.(structuredClone(D)); }, 60); }, rnd = (a, b) => a + Math.random() * (b - a);
  B.forEach((b, i) => later(1.4 + i * 1.5, () => { D.leden[b.uid] = { naam: b.naam, foto: '', op: 2 + i }; meld(); }));
  /* een nagemaakte vriend die speelt: denkt even na en weet het meestal */
  function botSpeelt() {
    const uid = D.speler, nr = D.potje; bot = maakPotje({ naam: D.leden[uid].naam, metHost: !!D.host, wijzig: s => { opS?.({ van: uid, potje: nr, nr: 0, d: structuredClone({ ...s, at: Date.now() }) }); clearTimeout(botT); botT = later(rnd(1.8, 3.4), () => zet(s)); }, klaar: u => { D.uitslag[uid] = { naam: D.leden[uid].naam, score: u.score, tijd: u.tijd }; meld(); } }); bot.start();
    const zet = s => { const G = bot?.G; if (!G || s.busy || G.phase === 'end') return; if (G.phase === 'reveal') return bot.door(); if (G.sel == null) { if (G.level > 3 && G.lives.publiek) return bot.hulp('publiek'); if (G.level > 4 && G.lives.dubbel) return bot.hulp('dubbel'); const o = G.q.opts.map((x, i) => x === null ? -1 : i).filter(i => i >= 0); return bot.kies(Math.random() < .93 - G.level * .035 ? G.q.good : o[Math.random() * o.length | 0]); } if (!D.host) bot.onthul(); };
  }
  /* een nagemaakte vriend als host: laat het antwoord zien */
  function botHost(s) { if (D.host && D.host !== 'ik') { clearTimeout(botT); botT = later(2.2, () => { const k = s.op ? 'extra' : s.phase === 'q' && s.sel != null && !s.busy ? 'toon' : null; if (k) opA?.({ van: D.host, potje: D.potje, nr: 0, d: { k, nr: s.nr } }); }); } }
  return {
    code, link: 'https://snorgames.nl/spellen/wie-wil-een-millie/?kamer=' + code, op(f) { opK = f; meld(); }, opStand(f) { opS = f; }, opActie(f) { opA = f; },
    async zet(v) { const potje = D.potje; Object.assign(D, structuredClone(v)); if (D.potje !== potje || D.fase === 'wacht') { bot?.weg(); bot = null; clearTimeout(botT); } meld(); if (D.potje !== potje && D.fase === 'spel' && D.speler !== 'ik') later(.7, botSpeelt); },
    zetStand(p, s) { laatst = s; botHost(s); }, actie(p, a) { if (!bot || a.nr !== bot.G.nr) return; ({ toon: bot.onthul, door: bot.door, extra: bot.extra, om: bot.om, pauze: bot.pauze })[a.k]?.(); }, async uitslag(r) { D.uitslag.ik = { naam: ik.naam, score: r.score, tijd: r.tijd }; meld(); }, async haalWeg(id) { delete D.leden[id]; meld(); }, async weg() { this.stop(); }, stop() { uit = true; bot?.weg(); T.forEach(clearTimeout); }
  };
}
