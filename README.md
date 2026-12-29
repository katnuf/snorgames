# snorgames.nl

De site van Snorgames: snor je weg en speel samen.

- `index.html` – de intro met de snor en de tondeuze, de zes blokken en alle accountpagina's
- `js/account.js` – inloggen, account maken, mailadres bevestigen, profiel en account verwijderen
- `js/firebase-config.js` – koppeling met het Firebase-project `snorgames-nl` (niet geheim)
- `firestore.rules` – de regels van de database, zoals ze in Firebase staan
- `privacy.html` – wat we van spelers bewaren

De site staat op GitHub Pages. Elke wijziging op `main` staat een minuut later online.
Verander je `js/account.js` of `js/firebase-config.js`, hoog dan het nummer achter `?v=` op,
zodat bezoekers de nieuwe versie krijgen.
