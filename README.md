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
    auth/            Erregistroa, saioa (login/logout) eta profila
    bilduma/         Erabiltzaileen bilduma pertsonala (UserItem eredua eta bideak)
    config/          Konfigurazio zentralizatua (index.js) eta MongoDB konexioa (db.js)
    docs/            OpenAPI 3.0.3 espezifikazioa (openapi.js, Swagger UI /api-docs-en)
    estatistikak/    Plataformaren estatistika orokorrak eta rankingak (MongoDB Aggregation)
    items/           Item eredua, bideak, kontrolatzailea, balidatzaileak eta irudien igoera (irudiak.js)
    middleware/      Autentifikazioa, segurtasuna (Helmet + rate limit), erregistroa, balidazioa eta erroreak
    users/           User eredua, hasierako admina eta erabiltzaileen administrazio-APIa
    utils/           ApiErrorea eta erantzunen formatua
    views/           EJS txantiloiak (login, erregistroa, profila eta administrazio-panelak)
  test/
    api.test.js      REST APIaren integrazio-test automatizatuak (node:test)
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

## Erabiltzaileak (3. milestonea)

`.env`-n `SESSION_SECRET` behar da. `/api/*` osoak saioa eskatzen du (401); `/images/*` publikoa da.
`npm run seed`-ek `ane@adibidea.eus` eta `jon@adibidea.eus` sortzen ditu (pasahitza: `Pasahitza123`).
Bildumaren APIa: `GET|POST|DELETE /api/bilduma`, `PATCH|DELETE /api/bilduma/:id`.

## Administrazioa (4. milestonea)

`.env`-ko `ADMIN_EMAIL` eta `ADMIN_PASSWORD`-ekin sortzen da hasierako administratzailea.
Panela: `/admin/users`. APIa (admin soilik, bestela 403): `GET|POST /api/users`, `GET|PUT|DELETE /api/users/:id`.

## Katalogoaren kudeaketa (5. milestonea)

Panela: `/admin/items` (bilaketa, sortu, editatu irudiarekin, ezabatu berrespenarekin).
Idazketa-bideak administratzaileentzat soilik dira (saiorik gabe 401, erabiltzaile arrunta 403):

| Metodoa | Endpointa | Deskribapena |
|---|---|---|
| POST | `/api/items` | Elementua sortu (`multipart/form-data` edo JSON). `izena` derrigorrezkoa; `generoak` (komaz bereizita), `data`, `puntuazioa`, `sinopsia` eta `irudia` (fitxategia) aukerakoak. `apiId`: `admin-<ObjectId>` |
| PUT | `/api/items/:id` | Ordezkapen osoa: bidali ez diren eremuak balio lehenetsira. Irudi berria badator, zaharra ezabatzen da |
| PATCH | `/api/items/:id` | Bidalitako eremuak soilik aldatzen ditu (irudia barne) |
| DELETE | `/api/items/:id` | Kaskadako ezabaketa: elementua, erabiltzaileen bildumetako `UserItem`-ak eta irudia |

- **Irudiak:** JPG, PNG edo WEBP, gehienez 2 MB (`multer`). MIME mota eta fitxategiaren lehen byteak
  egiaztatzen dira. Izena zerbitzariak sortzen du (`admin-<denbora>-<ausazkoa>.<luzapena>`) eta
  `backend/public/images`-en gordetzen da. Eskaerak huts egiten badu, igotako fitxategia ezabatzen da.
- PUT/PATCH-en irudia kendu (ordezkatu gabe): `irudiaKendu=true`.
- **Dockerren**, igotako irudiak `images` bolumenean gordetzen dira eta edukiontzia berreraiki edo
  berrabiarazi ondoren ere badaude (`docker compose down -v`-k soilik ezabatzen ditu).

## Aukerako ariketak (6. milestonea)

1. **Bilduma partekatzea (esteka publikoa, irakurtzeko soilik):**
   - Erabiltzaileak `/profila` orritik (edo `POST|DELETE /api/bilduma/partekatu` API bidez) ausazko token bat sortu, berritu eta desaktibatu dezake.
   - `GET /bilduma/:token` EJS ikuspegi publikoak saiorik gabe erakusten du bilduma (irakurtzeko soilik, posta elektronikorik erakutsi gabe); desaktibatzean `404` itzultzen du.
2. **Komunitatearen iruzkinak eta estatistika orokorrak (MongoDB Aggregation + Front-end):**
   - `GET /api/items/:id/iruzkinak`: film baten batez besteko balorazioa, gordetze-kopurua eta erabiltzaileen azken iruzkinak (izena soilik erakutsiz, posta ezkutatuta). Film baten fitxa irekitzean ikusten da.
   - `GET /api/estatistikak`: MongoDB-ren Aggregation Pipeline (`$group`, `$lookup`, `$unwind`, `$sort`) bidez kalkulatutako datu orokorrak, gehien gordetako Top 5 filmak, balorazio onenekoak eta genero nagusiak (*Hasiera* atalean ikusgai).
3. **APIaren dokumentazio interaktiboa (OpenAPI 3.0 / Swagger UI):**
   - `/api-docs` (interfaze interaktiboa, saio-cookiearekin zuzenean probatzeko) eta `/api-docs.json` (OpenAPI 3.0.3 espezifikazioa).
4. **Segurtasun aurreratua eta osasun-kontrola:**
   - HTTP segurtasun-goiburuak (`helmet` eta Content-Security-Policy egokitua).
   - Eskaera-mugak (`express-rate-limit`): indar gordinaren aurkako babesa `/login` eta `/register`-en (`429 TOO_MANY_REQUESTS`, `skipSuccessfulRequests: true`), eta muga orokorra `/api/*` osoan.
   - `GET /api/health` publikoa (MongoDBren `ping` egiaztapenarekin), `docker-compose.yml`-ko `backend` zerbitzuaren `healthcheck`-arekin lotuta.
5. **Integrazio-test automatizatuak (`node:test`):**
   - Datu-base isolatu baten aurka (`*_test`), benetako datuak ukitu gabe:
   ```bash
   npm test
   # edo Docker barruan:
   docker compose exec backend npm test
   ```

## APIa

| Metodoa | Endpointa | Deskribapena |
|---|---|---|
| GET | `/api/items` | Katalogoan bilatzen du. Parametroak: `q`, `eremua` (`izena`\|`generoa`\|`id`), `generoa`, `minPuntuazioa`, `ordena` (`izena`\|`data`\|`puntuazioa`), `dir` (`asc`\|`desc`), `limit` eta `orria` (aukerakoak; gabe, emaitza guztiak) |
| GET | `/api/items/:id` | Elementu bat, MongoDBko `_id`-arekin edo `apiId`-arekin (adib. `/api/items/603`) |
| GET | `/images/*` | Katalogoaren irudiak (publikoak) |

Erantzunak: `{ "success": true, "data": ..., "message": "..." }` edo
`{ "success": false, "error": { "code", "message", "details" } }` — 200, 400, 404, 500.
