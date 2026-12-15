import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const fitxategiBidea = fileURLToPath(import.meta.url);
const karpetaBidea = path.dirname(fitxategiBidea);

// Karpeta eta fitxategi nagusien bideak
const proiektuErroa = path.resolve(karpetaBidea, '..');
const irteeraJsonBidea = path.join(karpetaBidea, 'data', 'items.json');
const irudiakKarpeta = path.join(proiektuErroa, 'backend', 'public', 'images');

// TMDB APIaren konfigurazioa
const tmdbGakoa = process.env.TMDB_API_KEY || '60cd32703941e18f6b57177e188f993b';
const tmdbOinarriUrl = 'https://api.themoviedb.org/3';
const tmdbIrudiUrl = 'https://image.tmdb.org/t/p/w500';

// Azpimultzoaren eta eskaera-kontrolaren parametroak
const helburuKopurua = 240;
const eskaeraTarteaMs = 120; // Eskaeren arteko itxaronaldia (429 saihesteko)
const generoNagusienIdak = [28, 18, 35, 878, 16, 53, 27];

const itxaron = (milisegundoak) =>
  new Promise((ebatzi) => setTimeout(ebatzi, milisegundoak));

async function eskatuTmdbJsona(bidea, parametroak = {}, saiakera = 1) {
  const helbidea = new URL(`${tmdbOinarriUrl}/${bidea.replace(/^\/+/, '')}`);
  helbidea.searchParams.set('api_key', tmdbGakoa);
  helbidea.searchParams.set('language', 'es-ES');

  for (const [gakoa, balioa] of Object.entries(parametroak)) {
    if (balioa !== undefined && balioa !== null && balioa !== '') {
      helbidea.searchParams.set(gakoa, String(balioa));
    }
  }

  await itxaron(eskaeraTarteaMs);
  const erantzuna = await fetch(helbidea.toString());

  if (erantzuna.status === 429) {
    const itxaronSeg = Number(erantzuna.headers.get('retry-after') || '2');
    const itxaronMs = Math.max(itxaronSeg * 1000, 1500) * saiakera;
    console.warn(`429 eskaera gehiegi (${helbidea.pathname}). ${itxaronMs} ms itxaroten...`);
    await itxaron(itxaronMs);
    if (saiakera <= 4) {
      return eskatuTmdbJsona(bidea, parametroak, saiakera + 1);
    }
  }

  if (erantzuna.status === 404) {
    return null;
  }

  if (!erantzuna.ok) {
    throw new Error(`Errorea TMDB APIan (${erantzuna.status}) ${helbidea.pathname} bidean`);
  }

  return erantzuna.json();
}

async function lortuGeneroMapa() {
  const datuak = await eskatuTmdbJsona('genre/movie/list');
  const generoMapa = new Map();
  for (const generoa of datuak?.genres ?? []) {
    generoMapa.set(Number(generoa.id), generoa.name);
  }
  return generoMapa;
}

function normalizatuFilma(filma, generoMapa) {
  const generoZerrenda = Array.isArray(filma.genres)
    ? filma.genres.map((g) => g.name).filter(Boolean)
    : (filma.genre_ids ?? []).map((id) => generoMapa.get(Number(id))).filter(Boolean);

  return {
    apiId: String(filma.id),
    izena: (filma.title || filma.name || '').trim(),
    irudia: filma.poster_path
      ? `/images/tmdb-${filma.id}${path.extname(filma.poster_path) || '.jpg'}`
      : null,
    generoak: [...new Set(generoZerrenda)],
    data: filma.release_date && filma.release_date.trim() !== '' ? filma.release_date : '-',
    puntuazioa: typeof filma.vote_average === 'number' ? Number(filma.vote_average.toFixed(1)) : null,
    sinopsia: (filma.overview || '').trim()
  };
}

async function deskargatuIrudiaStreamBidez(posterBidea, tokikoFitxategiBidea) {
  if (!posterBidea) return false;

  try {
    const egoera = await fsp.stat(tokikoFitxategiBidea);
    if (egoera.size > 0) return true;
  } catch {
    // Irudia ez dago oraindik tokian gordeta
  }

  const kodetutakoBidea = posterBidea
    .split('/')
    .filter(Boolean)
    .map((zatia) => encodeURIComponent(zatia))
    .join('/');

  const irudiUrl = `${tmdbIrudiUrl}/${kodetutakoBidea}`;

  await itxaron(eskaeraTarteaMs);
  const erantzuna = await fetch(irudiUrl);

  if (!erantzuna.ok || !erantzuna.body) {
    console.warn(`Ezin izan da irudia deskargatu (${erantzuna.status}): ${irudiUrl}`);
    return false;
  }

  const sarreraKorrontea = Readable.fromWeb(erantzuna.body);
  const irteeraKorrontea = fs.createWriteStream(tokikoFitxategiBidea);

  await pipeline(sarreraKorrontea, irteeraKorrontea);
  return true;
}

async function bilduAzpimultzoa(generoMapa) {
  const filmMapak = new Map();

  // 1) Film ezagunenak eta baloratuenak
  for (const zerrendaBidea of ['movie/popular', 'movie/top_rated']) {
    for (let orrialdea = 1; orrialdea <= 4; orrialdea++) {
      if (filmMapak.size >= helburuKopurua) break;
      const datuak = await eskatuTmdbJsona(zerrendaBidea, { page: orrialdea });
      for (const filma of datuak?.results ?? []) {
        if (!filma?.id || !filma?.title) continue;
        if (!filmMapak.has(filma.id)) {
          filmMapak.set(filma.id, filma);
        }
        if (filmMapak.size >= helburuKopurua) break;
      }
    }
  }

  // 2) Genero nagusiak orekatzeko film gehigarriak
  for (const generoId of generoNagusienIdak) {
    if (filmMapak.size >= helburuKopurua + 40) break;
    const datuak = await eskatuTmdbJsona('discover/movie', {
      with_genres: generoId,
      sort_by: 'popularity.desc',
      page: 1
    });

    let gehitutakoKopurua = 0;
    for (const filma of datuak?.results ?? []) {
      if (!filma?.id || !filma?.title) continue;
      if (!filmMapak.has(filma.id)) {
        filmMapak.set(filma.id, filma);
        gehitutakoKopurua++;
      }
      if (gehitutakoKopurua >= 12 || filmMapak.size >= helburuKopurua + 40) break;
    }
  }

  return [...filmMapak.values()]
    .slice(0, helburuKopurua)
    .map((filma) => normalizatuFilma(filma, generoMapa));
}

async function abiarazi() {
  console.log('1. urratsa martxan: TMDB datuak deskargatzen eta normalizatzen...');
  await fsp.mkdir(irudiakKarpeta, { recursive: true });
  await fsp.mkdir(path.dirname(irteeraJsonBidea), { recursive: true });

  const generoMapa = await lortuGeneroMapa();
  const elementuak = await bilduAzpimultzoa(generoMapa);

  let deskargatutakoIrudiak = 0;
  for (const elementua of elementuak) {
    if (!elementua.irudia) continue;
    const fitxategiIzena = path.basename(elementua.irudia);
    const tokikoBidea = path.join(irudiakKarpeta, fitxategiIzena);

    const xehetasunak = await eskatuTmdbJsona(`movie/${encodeURIComponent(elementua.apiId)}`);
    if (xehetasunak?.poster_path) {
      const ondo = await deskargatuIrudiaStreamBidez(xehetasunak.poster_path, tokikoBidea);
      if (ondo) {
        deskargatutakoIrudiak++;
      } else {
        elementua.irudia = null;
      }
    } else {
      elementua.irudia = null;
    }
  }

  await fsp.writeFile(irteeraJsonBidea, JSON.stringify(elementuak, null, 2), 'utf-8');

  console.log(`Lan amaituta! ${elementuak.length} film gorde dira ${irteeraJsonBidea} fitxategian.`);
  console.log(`Tokian deskargatutako irudiak: ${deskargatutakoIrudiak} (${irudiakKarpeta}).`);
}

abiarazi().catch((errorea) => {
  console.error('Errorea scraping-ean:', errorea);
  process.exit(1);
});