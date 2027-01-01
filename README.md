# snorgames.nl

De site van Snorgames: snor je weg en speel samen.

- `index.html` – de intro met de snor en de tondeuze, de acht vakjes met spellen, de pagina van elk spel, de accountpagina's en de vriendenpagina
- `js/account.js` – inloggen, account maken, mailadres bevestigen, profiel en account verwijderen
- `admin/` en `js/admin.js` – de adminpagina: alle spelers bekijken en bewerken, en wie bericht wil over welk spel
- `img/tondeuze/00.webp` tot en met `24.webp` – de tondeuze uit Blender in 25 standen, met de opdruk powered by Building Bridges; `12.webp` hangt recht en komt als eerste binnen
- Zet nooit `filter: drop-shadow` op iets dat beweegt: Safari op de iPhone tekent het dan eerst wazig. De schaduw van de tondeuze is daarom een eigen canvas
- `img/building-bridges.webp` – het logo rechtsonder bij de spellen
- `js/spellen.js` – alle spellen: korte uitleg, aantal spelers en spelregels. De logo's staan in `img/spellen/<naam>.webp`
- `js/samen.js` – voor elk spel: wie speelt er, vrienden, records en kamers (zie hieronder)
- `spellen/<naam>/` – de spellen zelf
- `js/snijder.js` – het venster waarin je je profielfoto rond bijsnijdt
- `js/libphonenumber-min.js` – kent de telefoonnummers van alle landen (libphonenumber-js, MIT-licentie)
- `js/firebase-config.js` – koppeling met het Firebase-project `snorgames-nl` (niet geheim)
- `firestore.rules` – de regels van de database, zoals ze in Firebase staan
- `privacy.html` – wat we van spelers bewaren

## Een spel op de site zetten of live zetten

- Logo in `img/spellen/<naam>.webp`, tekst in `js/spellen.js` en een vakje in `index.html`.
- Zonder `speel` staat er "Binnenkort beschikbaar" met de knop "Hou me op de hoogte". Vul je `speel` in, dan wordt dat een knop Spelen. Verander dan ook `<em>Binnenkort</em>` in het vakje.
- Wie bericht wil, zie je op de adminpagina bij Hou me op de hoogte (in de database: `meldingen`). De mail gaat niet vanzelf. Verstuur hem met de hand als een spel live gaat.

## De beheerder

- De beheerder ziet bij Je account de knop Admin. Die gaat naar `snorgames.nl/admin/`.
- Wie beheerder is, staat op twee plekken met het nummer van het account (de UID, zie Firebase bij Authentication): in `firestore.rules` bij `beheerder()` en in `js/account.js` bij `BEHEERDERS`. De regels zijn het slot, het andere is alleen de knop.
- De lijst komt uit `spelers`. Daar staan mensen die hun profiel hebben ingevuld. Wie alleen een account maakte, staat alleen in Firebase bij Authentication.
- Gebruikersnamen zijn altijd in kleine letters. De site maakt ze klein en `firestore.rules` weigert hoofdletters.
- Het e-mailadres hoort bij het inloggen en is op de adminpagina niet te wijzigen.
- De tekst van een speler gaat altijd met `textContent` op de pagina, nooit met `innerHTML`.

## Een spel op snorgames

Dit zijn de telefoonversies, voor iedereen. De streamversies met Nabil als host staan in de repo `nabilkasmilive`. Elk spel hier werkt op dezelfde manier:

- **Alleen** spelen, of **met vrienden** in een kamer: iedereen op zijn eigen telefoon, één of meer spelen en de rest kijkt mee.
- De maker van de kamer (de baas) kiest wie er speelt en of er een **host** is. Dat is een van de vrienden, nooit Nabil. Overal staat de gebruikersnaam.
- Aan het eind je eigen record en een ranglijst met je vrienden.

`js/samen.js` regelt dat. Een spel gebruikt het zo (`spellen/wie-wil-een-millie/spel.js` is het voorbeeld):

- `await begin()` geeft `{ uid, naam, foto }`. Niet ingelogd? Dan stuurt hij je naar de site en daarna vanzelf terug naar het spel.
- `kan()` is `false` als de database nog geen vrienden en kamers toestaat. Alleen spelen werkt dan nog wel.
- `zetRecord(spel, { score, goed, tijd })`, `mijnRecord(spel)` en `vrienden()` voor de ranglijst. Hoogste score wint, bij gelijk de snelste tijd.
- `maakKamer(spel)` geeft een code, `kamer(code, spel)` geeft de kamer: `op(f)` (wie zitten erin, wie speelt, wie is host), `zet({...})` (alleen de baas), `zetStand` en `opStand` (het beeld van wie speelt), `actie` en `opActie` (knoppen van de host), `uitslag`, `weg`.
- De regels van het spel draaien op de telefoon van wie speelt. Stuur het goede antwoord pas mee na de onthulling.
- `?proef` achter het adres van een spel: spelen zonder inloggen, met nagemaakte vrienden (`proef.js`).

Wat vrienden van elkaar zien (`kaarten` in de database) is alleen de gebruikersnaam, een klein fotootje en de records. Wijzig je `firestore.rules`, dan moet je ze ook zelf in Firebase plakken bij Firestore Database, Regels, en op Publiceren klikken.

## Wie wil een Millie (`spellen/wie-wil-een-millie/`)

- `potje.js` bevat de regels, `spel.js` de schermen en de kamer, `teken.js` tekent alles aan de hand van `S`, `config.js` de instellingen.
- Hulplijnen: 50-50, Vraag het publiek (procenten, meestal goed), Dubbele kans en Pas. Vraag de chat en Vraag Nabil zijn er bewust niet: die horen bij de stream.
- `drie/`: het 3D-beeld. `wereld.js` bevat het decor en elke animatie. `three.js` en `modellen.js` nooit helemaal lezen. Geen poppetje voor de speler, wel het publiek.
- `vragen.js` maak je met `scripts/millie-vragen.mjs`. Gebruik nooit de vragen van de stream, want deze kan een handige speler terugvinden en op de stream geeft Nabil cadeaus weg.
- Bestanden laden elkaar met `?v=`. Hoog dat overal tegelijk op bij een wijziging.

## Privékamer (`spellen/kamer/`)

- Alleen de beheerder kan een kamer maken en starten, via de link op de adminpagina. Het slot is `prive` en `sleutels` in `firestore.rules`.
- Anderen krijgen een link, loggen in, maken verplicht een foto en wachten tot de beheerder ze binnenlaat.
- `inhoud.bin` is versleuteld. De bron en de sleutel staan niet in deze repo, want die is openbaar. Zet hier dus ook niet neer wat erin zit.
- Sluit de beheerder de kamer of maakt hij een nieuwe, dan gaan alle foto's weg.

## Online zetten

De site staat op GitHub Pages. Elke wijziging op `main` staat een minuut later online.

Browsers onthouden de pagina tien minuten. Daarom bij elke wijziging in `index.html` of `js/`:
hoog het nummer achter `?v=` op bij het bestand dat je veranderde, en zet `snor-versie` in
`index.html` en `VERSIE` in `js/account.js` op hetzelfde nieuwe nummer. Een bezoeker met een
oude pagina haalt dan vanzelf de nieuwe op.
