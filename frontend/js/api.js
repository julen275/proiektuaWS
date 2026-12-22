// Gure back-endeko APIa (A aukera: jatorri berean, beraz URL erlatiboa eta CORSik gabe).
// Ez dago TMDB-ren gakorik nabigatzailean: katalogoa MongoDBn dago.
const API_URL = '/api';

// GET eskaera gure APIra. 404 bada null itzultzen du; beste errore batean salbuespena.
async function eskatuApi(bidea, parametroak) {
  const url = parametroak ? `${API_URL}/${bidea}?${parametroak}` : `${API_URL}/${bidea}`;
  const erantzuna = await fetch(url);

  if (erantzuna.status === 404) {
    return null;
  }

  const gorputza = await erantzuna.json().catch(() => null);
  if (!erantzuna.ok || !gorputza?.success) {
    const mezua = gorputza?.error?.message ?? `HTTP errorea! egoera: ${erantzuna.status}`;
    throw new Error(mezua);
  }
  return gorputza.data;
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
