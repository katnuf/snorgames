/* ALLE SPELLEN op snorgames.nl: logo, korte uitleg en spelregels. index.html en js/account.js lezen allebei deze lijst.
   Nieuw spel? Zet het logo in img/spellen/<naam>.webp, voeg hieronder een blok toe en zet een vakje in index.html.
   speel = het spel is te spelen. Zonder speel staat er "Binnenkort beschikbaar" met de knop "Hou me op de hoogte". */
window.SPELLEN = {
  'wie-wil-een-millie': {
    titel: 'Wie wil een Millie?', spelers: 'Alleen of met vrienden', speel: 'spellen/wie-wil-een-millie/',
    kort: '11 vragen, van 1.000 tot een millie snorren. Hoe ver durf jij te gaan?',
    regels: [
      'Je krijgt 11 vragen met 4 antwoorden. Elke vraag is meer snorren waard.',
      'Je hebt 45 seconden per vraag.',
      'Je hebt 4 hulplijnen: 50-50, Vraag het publiek, Dubbele kans en Pas. Elke hulplijn werkt één keer.',
      'Je mag stoppen en je snorren houden. Fout of te laat? Dan ben je alles kwijt.'
    ]
  },
  'de-slimste-drerrie': {
    titel: 'De Slimste Drerrie', spelers: '3 spelers',
    kort: 'Een quiz waarin je speelt met je eigen tijd. Zijn je seconden op, dan lig je eruit.',
    regels: [
      'Iedereen begint met 60 seconden. Ben je aan de beurt, dan loopt jouw klok.',
      'Ronde 1, vragen: een goed antwoord is 10 seconden erbij. Weet je het niet, dan pas je.',
      'Ronde 2, de puzzel: zoek 4 woorden die bij elkaar horen. Elk verband is 30 seconden erbij. Daarna valt de speler met de minste seconden af.',
      'Finale: elk goed antwoord kost je tegenstander 20 seconden. Wie op 0 staat, verliest.'
    ]
  },
  'wie-is-de-snor': {
    titel: 'Wie is de Snor?', spelers: '5 tot 10 spelers',
    kort: 'Jullie spelen samen voor de pot, maar één van jullie is de snor en werkt stiekem tegen.',
    regels: [
      'Eén speler is de snor. Alleen hij weet dat zelf.',
      'Elke ronde verdienen jullie met een opdracht geld voor de pot. Wat jullie laten liggen, gaat naar de snor.',
      'Daarna overleggen jullie, en zet iedereen op volgorde wie hij het meest verdenkt.',
      'Wie de snor het minst verdenkt, valt af. Bij gelijkspel valt de langzaamste af.',
      'Zijn er nog twee spelers over, dan wordt de snor onthuld en wint de ander de pot.'
    ]
  },
  'de-snitch': {
    titel: 'De Snitch', spelers: '6 tot 12 spelers',
    kort: 'Jullie hebben samen een bank overvallen, maar een paar boeven verlinken de rest bij de politie.',
    regels: [
      'Iedereen krijgt een geheime rol: boef, snitch, advocaat of undercover rechercheur.',
      '’s Nachts kiezen de snitches wie ze verlinken. De rechercheur zoekt uit of iemand een snitch is, en de advocaat kan één speler redden.',
      'Overdag is het verhoor. Praat, bluf en stem samen iemand weg.',
      'De boeven winnen als alle snitches weg zijn. De snitches winnen zodra ze met evenveel zijn als de rest.',
      'Alleen de winnaars die nog vrij zijn, delen de buit.'
    ]
  },
  'piratenruzie': {
    titel: 'Piratenruzie', spelers: '4 spelers, 2 tegen 2',
    kort: 'Vijf korte rondes met je maatje, en daarna een zeeslag met kokosnoten.',
    regels: [
      'Telepathie: typ zonder overleg hetzelfde antwoord als je maatje.',
      'Tong Verloren: je microfoon gaat uit en je beeldt woorden uit.',
      'Ooglapjes: de één stuurt de boot maar ziet niets, de ander roept waar je heen moet.',
      'Het verboden woord: leg 5 woorden uit in 30 seconden, zonder het woord zelf te zeggen.',
      'Aura farm: bied tegen elkaar op en maak het daarna waar.',
      'De zeeslag: in elke ronde verdien je kokosnoten. Daarmee schieten jullie in de finale de andere boot kapot.'
    ]
  },
  'de-letterkapper': {
    titel: 'De Letterkapper', spelers: '4 spelers, 2 tegen 2',
    kort: 'Raad het woord, open een laatje en hoop dat de tondeuze er niet in zit.',
    regels: [
      'Je ziet de eerste letter. Raad het woord om de beurt met je maatje: 5 letters in ronde 1, 6 letters in ronde 2.',
      'Na elke poging zie je welke letters goed staan en welke op een andere plek horen.',
      'Vijf keer mis of te laat? Dan mag het andere team het proberen.',
      'Een goed woord is 100 punten en je mag een laatje openen. Daar zitten extra punten in, of iets bijzonders: de gouden snor is 500 punten, de tondeuze kost je er 100.',
      'Het beste team speelt de finale: 5 woorden in 2 minuten.'
    ]
  },
  'omas-koffer': {
    titel: 'Oma’s Koffer', spelers: '1 of 2 spelers',
    kort: '26 koffers, en oma belt met een bod. Zeg jij ja of nee?',
    regels: [
      'Kies één koffer. Die is van jou en blijft dicht.',
      'Open daarna de andere koffers. In elke koffer zit speelgeld, van 1 cent tot 5 miljoen euro.',
      'Na elke ronde belt oma met een bod. Zeg je ja, dan is dat je prijs. Zeg je nee, dan speel je door.',
      'Blijf je nee zeggen, dan zijn er aan het eind twee koffers over. Hou je die van jezelf, of ruil je?',
      'Met z’n tweeën krijgt wie het eerst ja zegt het bod. De ander speelt door.'
    ]
  },
  'truth-or-bluf': {
    titel: 'Truth or Bluf', spelers: '2, 4, 8 of 16 spelers',
    kort: 'Twee koffers, en in één zit het geld. Kijk je tegenstander aan en bluf.',
    regels: [
      'Je speelt een toernooi, steeds 1 tegen 1. Wie verliest, ligt eruit.',
      'Jullie krijgen allebei een koffer. In één van de twee zit het geld.',
      'Eén speler kijkt stiekem in zijn eigen koffer. Hij mag de waarheid vertellen of bluffen.',
      'De ander kiest: zijn eigen koffer houden of ruilen.',
      'Wie daarna het geld heeft, gaat door. De finale speel je in de kluis van het casino.'
    ]
  }
};
