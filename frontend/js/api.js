// Gure back-endeko APIa (A aukera: jatorri berean, beraz URL erlatiboa eta CORSik gabe).
// Ez dago TMDB-ren gakorik nabigatzailean: katalogoa MongoDBn dago.
const API_URL = '/api';

// Eskaera guztien puntu bakarra. 401 bada, login orrira.
async function apiDeia(bidea, { method = 'GET', body } = {}) {
  const erantzuna = await fetch(`${API_URL}/${bidea}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (erantzuna.status === 401) {
    location.href = '/login';
  }
  const gorputza = await erantzuna.json().catch(() => null);
  if (!erantzuna.ok || !gorputza?.success) {
    const errorea = new Error(gorputza?.error?.message ?? `HTTP errorea! egoera: ${erantzuna.status}`);
    errorea.egoera = erantzuna.status;
    throw errorea;
  }
  return gorputza.data;
}

// GET eskaera: 404 bada null itzultzen du
async function eskatuApi(bidea, parametroak) {
  try {
    return await apiDeia(parametroak ? `${bidea}?${parametroak}` : bidea);
  } catch (errorea) {
    if (errorea.egoera === 404) return null;
    throw errorea;
  }
}

// Bilaketa gure katalogoan: izenaren, IDaren edo generoaren (motaren) arabera
async function bilatuApi(terminoa, mota = 'izena') {
  const bilaketa = terminoa.trim();
  if (bilaketa === '') return [];

  if (mota === 'id') {
    const filma = await eskatuApi(`items/${encodeURIComponent(bilaketa)}`);
    return filma ? [filma] : [];
  }

  const parametroak = new URLSearchParams({ ordena: 'puntuazioa', dir: 'desc' });
  if (mota === 'mota') {
    // Katalogoko generoak gazteleraz daude (TMDB es-ES); euskaraz idatzitakoa itzuli
    parametroak.set('q', Item.generoaKatalogora(bilaketa));
    parametroak.set('eremua', 'generoa');
  } else {
    parametroak.set('q', bilaketa);
    parametroak.set('eremua', 'izena');
  }

  return (await eskatuApi('items', parametroak)) ?? [];
}

// Film baten xehetasun osoak lortzeko ID bidez
async function lortuXehetasunakApi(id) {
  const filma = await eskatuApi(`items/${encodeURIComponent(id)}`);
  if (!filma) {
    throw new Error(`Ez da ${id} ID-a duen filma aurkitu`);
  }
  return filma;
}

// 6. milestonea: film baten komunitateko balorazioak eta iruzkinak
async function lortuKomunitateIruzkinakApi(id) {
  return eskatuApi(`items/${encodeURIComponent(id)}/iruzkinak`);
}

// 6. milestonea: plataformaren estatistika orokorrak eta rankingak
async function lortuEstatistikakOrokorrakApi() {
  return apiDeia('estatistikak');
}
