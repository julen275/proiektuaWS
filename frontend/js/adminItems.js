// Katalogoaren kudeaketa (5. milestonea): erabiltzaileen panelaren hurbilketa bera (Bezeroa => API).
// Sortu/ordezkatu FormData-rekin (multipart/form-data), irudia eskaera berean bidaltzeko.
const $ = (id) => document.getElementById(id);
const editorea = $('editorea');
const IRUDI_MAX = 2 * 1024 * 1024;

async function api(bidea, method = 'GET', body) {
  // FormData bada, nabigatzaileak jartzen du Content-Type (boundary-arekin)
  const r = await fetch(`/api/items${bidea}`, { method, body });
  if (r.status === 401) location.href = '/login';
  const g = await r.json();
  if (!g.success) throw new Error(g.error.details?.map(d => d.mezua).join('. ') || g.error.message);
  return g;
}

// textContent beti: katalogoko datuak ez dira HTML gisa interpretatzen (XSS)
function elementua(etiketa, testua, klik) {
  const e = document.createElement(etiketa);
  e.textContent = testua;
  if (klik) e.onclick = () => exekutatu(klik);
  return e;
}

async function exekutatu(ekintza) {
  $('mezua').textContent = '';
  try { await ekintza(); } catch (e) { $('mezua').textContent = e.message; }
}

function editatu(item) {
  editorea.reset();
  editorea.elements.id.value = item._id;
  editorea.elements.izena.value = item.izena;
  editorea.elements.generoak.value = (item.generoak ?? []).join(', ');
  editorea.elements.data.value = /^\d{4}-\d{2}-\d{2}$/.test(item.data) ? item.data : '';
  editorea.elements.puntuazioa.value = item.puntuazioa ?? '';
  editorea.elements.sinopsia.value = item.sinopsia ?? '';
  $('aurrebista').hidden = !item.irudia;
  if (item.irudia) $('aurrebista').src = item.irudia;
  $('kendu-lerroa').hidden = !item.irudia;
  $('editore-izenburua').textContent = `Editatu: ${item.izena} (${item.apiId})`;
  editorea.scrollIntoView({ behavior: 'smooth' });
}

async function zerrendatu() {
  const f = new FormData($('bilaketa'));
  const parametroak = new URLSearchParams({ ordena: 'izena', limit: 100 });
  if (f.get('q').trim()) { parametroak.set('q', f.get('q').trim()); parametroak.set('eremua', f.get('eremua')); }
  const { data: itemak } = await api(`?${parametroak}`);
  $('kopurua').textContent = `${itemak.length} elementu${itemak.length === 100 ? ' (lehen 100ak)' : ''}`;
  $('zerrenda').replaceChildren(...itemak.map(item => {
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.src = item.irudia || '';
    img.alt = '';
    img.width = 40;
    img.loading = 'lazy';
    if (!item.irudia) img.hidden = true;
    li.append(img, elementua('span', ` ${item.izena} · ${item.data} · ${item.puntuazioa ?? '-'} · ${item.apiId} `),
      elementua('button', 'Editatu', () => editatu(item)),
      elementua('button', 'Ezabatu', async () => {
        if (!confirm(`Ziur "${item.izena}" ezabatu nahi duzula? Erabiltzaileen bildumetatik ere kenduko da.`)) return;
        const { message } = await api(`/${item._id}`, 'DELETE');
        editorea.reset();
        await zerrendatu();
        $('mezua').textContent = message;
      }));
    return li;
  }));
}

editorea.onreset = () => {
  editorea.elements.id.value = '';
  $('aurrebista').hidden = true;
  $('kendu-lerroa').hidden = true;
  $('editore-izenburua').textContent = 'Elementu berria';
};

editorea.onsubmit = (e) => {
  e.preventDefault();
  exekutatu(async () => {
    const datuak = new FormData(editorea);
    const id = datuak.get('id');
    datuak.delete('id');
    const fitxategia = datuak.get('irudia');
    // Fitxategirik aukeratu ez bada, eremua kendu (bestela fitxategi huts bat bidaltzen da)
    if (!fitxategia?.size) datuak.delete('irudia');
    else if (fitxategia.size > IRUDI_MAX) throw new Error('Irudiak gehienez 2 MB izan ditzake');
    // Editatzean PUT: formularioak elementuaren datu guztiak dauzka
    const { message } = await api(id ? `/${id}` : '', id ? 'PUT' : 'POST', datuak);
    editorea.reset();
    await zerrendatu();
    $('mezua').textContent = message;
  });
};

$('bilaketa').onsubmit = (e) => { e.preventDefault(); exekutatu(zerrendatu); };
exekutatu(zerrendatu);
