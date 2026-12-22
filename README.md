# bildumakWS
Web Sistemak irakasgaiko Proiektua 2026-27 — Taldea 3 (Filmen esploratzailea, TMDB katalogoa).

## Egitura

```
frontend/            1. zatiko front-enda (Expressek zerbitzatzen du, A aukera)
backend/
  Dockerfile
  public/images/     Katalogoaren irudiak (scraping-ak deskargatuak)
  src/
    server.js        Sarrera-puntua: MongoDBra konektatu eta zerbitzaria abiarazi
    app.js           Express aplikazioa (middleware-a, bideak, fitxategi estatikoak)
    config/          Konfigurazio zentralizatua (index.js) eta MongoDB konexioa (db.js)
    items/           Item eredua, bideak, kontrolatzailea eta balidatzaileak
    middleware/      Erregistroa, balidazioa eta errore-kudeaketa
    utils/           ApiErrorea eta erantzunen formatua
database/
  scraping.js        TMDB → data/items.json + backend/public/images
  seed.js            items.json → MongoDB (Item eredua berrerabiliz)
  init/              MongoDB-ren hasieratze-scriptak (Docker)
docker-compose.yml
```

## Lokalean abiarazi (Dockerrik gabe)

```bash
npm install
cp .env.example .env     # bete MONGODB_URI (Atlas)
npm run seed             # katalogoa MongoDBn kargatu (bi aldiz exekutatuta ere ez du bikoizten)
npm start                # http://localhost:3000   (npm run dev: berrabiarazte automatikoarekin)
```

## Dockerrekin abiarazi (2. milestonea)

```bash
docker compose up --build
```

Bi edukiontzi abiarazten dira (A aukera): `backend` (Express + front-enda, 3000 portua) eta
`database` (MongoDB 8, 27017 portua), `bilduma-sarea` sare komunean. Back-enda MongoDBra
zerbitzuaren izenarekin konektatzen da: `mongodb://database:27017/katalogoa`.

- **Hasierako datuak:** `mongo-data` bolumena lehen aldiz sortzen denean, MongoDBk
  `database/init/01-katalogoa.js` exekutatzen du, eta honek `database/data/items.json`
  kargatzen du (`apiId` gaineko indize bakarrarekin eta upsert-ekin). Hurrengo abiaraztean
  datuak bolumenean daude jada. Beste aukera bat: `MONGODB_URI=mongodb://localhost:27017/katalogoa npm run seed`.
- **Iraunkortasuna:** `mongo-data` (datu-basea) eta `images` (katalogoaren irudiak) bolumenek
  datuak gordetzen dituzte edukiontziak berrabiarazi edo ezabatzean. Dena hutsetik hasteko:
  `docker compose down -v`.

## APIa

| Metodoa | Endpointa | Deskribapena |
|---|---|---|
| GET | `/api/items` | Katalogoan bilatzen du. Parametroak: `q`, `eremua` (`izena`\|`generoa`\|`id`), `generoa`, `minPuntuazioa`, `ordena` (`izena`\|`data`\|`puntuazioa`), `dir` (`asc`\|`desc`), `limit` eta `orria` (aukerakoak; gabe, emaitza guztiak) |
| GET | `/api/items/:id` | Elementu bat, MongoDBko `_id`-arekin edo `apiId`-arekin (adib. `/api/items/603`) |
| GET | `/images/*` | Katalogoaren irudiak (publikoak) |

Erantzunak: `{ "success": true, "data": ..., "message": "..." }` edo
`{ "success": false, "error": { "code", "message", "details" } }` — 200, 400, 404, 500.
