// Instellingen van Wie wil een Millie op snorgames.nl. Alles wat je wilt aanpassen staat hier.
export const MILLIE = {
  spel: 'millie',              // zo heet dit spel in de database (records en kamers)
  ladder: [1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000],   // één vraag per bedrag
  // Geen veilige bedragen: fout of te laat is alles kwijt. Je houdt je snorren alleen als je op tijd stopt.
  seconds: 45,                 // bedenktijd per vraag
  extraSeconds: 30,            // extra tijd die een host kan geven
  publiekSeconds: 4,           // zo lang stemt het publiek
  publiekGoed: [.98, .97, .95, .93, .9, .86, .82, .77, .72, .66, .6],   // hoe vaak het publiek gelijk heeft, per vraag
  showSeconds: 6.4,            // openingsshow en de show bij de laatste vraag (hoort bij drie/wereld.js)
  flitsSeconds: 3.6,           // zo lang duurt de film van een hulplijn (hoort bij drie/wereld.js)
  misSeconds: 1.9,             // dubbele kans: zo lang duurt "mis, nog één kans"
  // Geluiden uit de map geluid/. Muziek = [bestand, lengte van de lus in seconden]. riser en goed = [bestand, hoe lang het spel wacht].
  geluid: { vraag: ['vraag2', 36.9231], klik: 'klik1', riser: ['riser3', 3.4], goed: ['goed2', 1.6], fout: 'fout1', hulp_ff: 'jingle2', hulp_publiek: 'jingle1', hulp_dubbel: 'jingle5', hulp_pas: 'jingle3', intro: 'intro1', laatste: 'laatste1', gewonnen: 'gewonnen3', tijd: 'tijd2' },
  volume: { m: 16, e: 32 }     // hoe hard de muziek en de geluidjes zijn (0 tot 100)
};
