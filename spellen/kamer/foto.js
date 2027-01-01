// FOTO VAN JE HOOFD. vraagFoto(el, { kop, tekst, terug }) laat de camera zien en geeft een vierkante JPEG (data-URL) terug, of null bij Terug.
// Doet de camera het niet, dan kies of maak je een foto met de telefoon zelf.
export function vraagFoto(el, { kop = 'Foto van je hoofd', tekst = '', terug = false } = {}) {
  return new Promise(af => {
    let stroom = null, beeld = '';
    el.innerHTML = `<section class="poort"><div class="blad"><h2></h2><div class="selfie"><video playsinline muted autoplay hidden></video><img alt="Jouw foto" hidden></div><p class="uitleg" role="status"></p><div class="duo"></div><input type="file" accept="image/*" capture="user" hidden></div></section>`;
    const $ = s => el.querySelector(s), v = $('video'), im = $('img'), zeg = t => { $('.uitleg').textContent = t; }; $('h2').textContent = kop;
    const stop = () => { stroom?.getTracks().forEach(t => t.stop()); stroom = null; v.hidden = true; }, klaar = r => { stop(); af(r); };
    const snij = (b, w, h, spiegel) => { const c = document.createElement('canvas'), x = c.getContext('2d'), s = Math.min(w, h) * .9; c.width = c.height = 320; if (spiegel) { x.translate(320, 0); x.scale(-1, 1); } x.drawImage(b, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 320, 320); return c.toDataURL('image/jpeg', .82); };
    const knop = (t, f, k = 'knop') => { const b = document.createElement('button'); b.type = 'button'; b.className = k; b.textContent = t; b.onclick = f; return b; };
    const knoppen = (...b) => $('.duo').replaceChildren(...b.filter(Boolean), ...(terug ? [knop('Terug', () => klaar(null), 'tekst')] : []));
    const kies = () => $('input').click();
    async function camera() {
      beeld = ''; im.hidden = true; $('.selfie').classList.remove('klaar'); zeg(tekst || 'Zonder foto kun je niet meedoen.'); knoppen(knop('Camera aan', aan), knop('Foto kiezen', kies, 'knop licht'));
    }
    async function aan() {
      try { stroom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }); v.srcObject = stroom; v.hidden = false; await v.play().catch(() => { }); zeg('Zet je hoofd in de stippellijn.'); knoppen(knop('Maak foto', () => { if (v.videoWidth) toon(snij(v, v.videoWidth, v.videoHeight, true)); })); }
      catch { zeg('De camera mag of kan hier niet. Maak of kies een foto met je telefoon.'); knoppen(knop('Foto maken of kiezen', kies)); }
    }
    function toon(u) { stop(); beeld = u; im.src = u; im.hidden = false; $('.selfie').classList.add('klaar'); zeg('Staat je hele hoofd erop?'); knoppen(knop('Deze is goed', () => klaar(beeld)), knop('Opnieuw', camera, 'knop licht')); }
    $('input').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f), i = new Image(); i.src = u; try { await i.decode(); toon(snij(i, i.naturalWidth, i.naturalHeight)); } catch { zeg('Die foto kan ik niet openen. Probeer een andere.'); } URL.revokeObjectURL(u); };
    camera();
  });
}
