import 'dotenv/config';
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

// TMDB APIaren eta katalogoaren konfigurazioa
const tmdbGakoa = process.env.TMDB_API_KEY;
const tmdbOinarriUrl = 'https://api.themoviedb.org/3';
const tmdbIrudiUrl = 'https://image.tmdb.org/t/p/w500';

const helburuKopurua = 240;
const eskaeraTarteaMs = 120; // Gutxieneko tartea eskaeren artean (429 saihesteko)
const generoNagusienIdak = [28, 18, 35, 878, 16, 53, 27];

if (!tmdbGakoa) {
  throw new Error('Ez da TMDB_API_KEY ingurune-aldagaia aurkitu (.env fitxategian ezarri behar da).');
}

/**
 * Eskaera-kopurua mugatzeko eta 429 erroreak kudeatzeko klase independentea.
 */
class EskaeraIlara {
  constructor(gutxienekoTarteaMs = 120, gehienezkoSaiakerak = 4) {
    this.gutxienekoTarteaMs = gutxienekoTarteaMs;
    this.gehienezkoSaiakerak = gehienezkoSaiakerak;
    this.ilara = [];
    this.exekutatzen = false;
    this.azkenEskaeraUne = 0;
  }

  #itxaron(ms) {
    return new Promise((ebatzi) => setTimeout(ebatzi, ms));
  }

  enkolatu(zeregina) {
    return new Promise((ebatzi, baztertu) => {
      this.ilara.push({ zeregina, ebatzi, baztertu });
      this.#prozesatuHurrengoa();
    });
  }

  async #prozesatuHurrengoa() {
    if (this.exekutatzen) return;
    this.exekutatzen = true;

    while (this.ilara.length > 0) {
      const { zeregina, ebatzi, baztertu } = this.ilara.shift();

      try {
        const emaitza = await this.#exekutatuSaiakerekin(zeregina);
        ebatzi(emaitza);
      } catch (errorea) {
        baztertu(errorea);
      }
    }

    this.exekutatzen = false;
  }

  async #exekutatuSaiakerekin(zeregina, saiakera = 1) {
    const orain = Date.now();
    const igarotakoa = orain - this.azkenEskaeraUne;
    if (igarotakoa < this.gutxienekoTarteaMs) {
      await this.#itxaron(this.gutxienekoTarteaMs - igarotakoa);
    }

    this.azkenEskaeraUne = Date.now();
    const erantzuna = await zeregina();

    if (erantzuna.status === 429 && saiakera <= this.gehienezkoSaiakerak) {
      const retryAfterSeg = Number(erantzuna.headers.get('retry-after') || '2');
      const itxaronMs = Math.max(retryAfterSeg * 1000, 1500) * saiakera;
      console.warn(`429 eskaera gehiegi. ${itxaronMs} ms itxaroten (${saiakera}. saiakera)...`);
      await this.#itxaron(itxaronMs);
      return this.#exekutatuSaiakerekin(zeregina, saiakera + 1);
    }

    return erantzuna;
  }
}

const eskaeraIlara = new EskaeraIlara(eskaeraTarteaMs);

function eraikiTmdbUrl(bidea, parametroak = {}) {
  const helbidea = new URL(`${tmdbOinarriUrl}/${bidea.replace(/^\/+/, '')}`);
  helbidea.searchParams.set('api_key', tmdbGakoa);
  helbidea.searchParams.set('language', 'es-ES');

  for (const [gakoa, balioa] of Object.entries(parametroak)) {
    if (balioa !== undefined && balioa !== null && balioa !== '') {
      helbidea.searchParams.set(gakoa, String(balioa));
    }
  }

  return helbidea.toString();
}

function eraikiIrudiUrl(posterBidea) {
  const kodetutakoBidea = posterBidea
    .split('/')
    .filter(Boolean)
    .map((zatia) => encodeURIComponent(zatia))
    .join('/');

  return `${tmdbIrudiUrl}/${kodetutakoBidea}`;
}

/**
 * Deskarga-metodo bakar eta parametrizagarria (JSON zein stream bidezko fitxategietarako).
 */
async function deskargatuBaliabidea(url, { mota = 'json', helmugaFitxategia = null, onartu404 = false } = {}) {
  const erantzuna = await eskaeraIlara.enkolatu(() => fetch(url));

  if (onartu404 && erantzuna.status === 404) {
    return null;
  }

  if (!erantzuna.ok) {
    throw new Error(`Errorea deskargan (${erantzuna.status}) ${url} helbidean`);
  }

  if (mota === 'json') {
    return erantzuna.json();
  }

  if (mota === 'stream') {
    if (!helmugaFitxategia) {
      throw new Error('helmugaFitxategia beharrezkoa da mota="stream" erabiltzean.');
    }
    if (!erantzuna.body) {
      throw new Error(`Erantzunak ez du body stream-ik: ${url}`);
    }

    const sarreraKorrontea = Readable.fromWeb(erantzuna.body);
    const irteeraKorrontea = fs.createWriteStream(helmugaFitxategia);
    await pipeline(sarreraKorrontea, irteeraKorrontea);
    return true;
  }

  throw new Error(`Deskarga-mota ezezaguna: ${mota}`);
}

async function lortuGeneroMapa() {
  const url = eraikiTmdbUrl('genre/movie/list');
  const datuak = await deskargatuBaliabidea(url, { mota: 'json' });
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

async function bilduAzpimultzoa(generoMapa) {
  const filmMapak = new Map();

  // 1) Film ezagunenak eta baloratuenak
  for (const zerrendaBidea of ['movie/popular', 'movie/top_rated']) {
    for (let orrialdea = 1; orrialdea <= 4; orrialdea++) {
      if (filmMapak.size >= helburuKopurua) break;
      const url = eraikiTmdbUrl(zerrendaBidea, { page: orrialdea });
      const datuak = await deskargatuBaliabidea(url, { mota: 'json' });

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
    const url = eraikiTmdbUrl('discover/movie', {
      with_genres: generoId,
      sort_by: 'popularity.desc',
      page: 1
    });
    const datuak = await deskargatuBaliabidea(url, { mota: 'json' });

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

async function baduFitxategiBaliozkoa(fitxategiBidea) {
  try {
    const egoera = await fsp.stat(fitxategiBidea);
    return egoera.size > 0;
  } catch {
    return false;
  }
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

    if (await baduFitxategiBaliozkoa(tokikoBidea)) {
      deskargatutakoIrudiak++;
      continue;
    }

    const xehetasunUrl = eraikiTmdbUrl(`movie/${encodeURIComponent(elementua.apiId)}`);
    const xehetasunak = await deskargatuBaliabidea(xehetasunUrl, {
      mota: 'json',
      onartu404: true
    });

    if (xehetasunak?.poster_path) {
      const irudiUrl = eraikiIrudiUrl(xehetasunak.poster_path);
      try {
        await deskargatuBaliabidea(irudiUrl, {
          mota: 'stream',
          helmugaFitxategia: tokikoBidea
        });
        deskargatutakoIrudiak++;
      } catch (errorea) {
        console.warn(`Ezin izan da irudia deskargatu (${irudiUrl}):`, errorea.message);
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