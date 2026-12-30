const MAX_EMAITZAK = 30;

const BILAKETA_MOTAK = {
  izena: { placeholder: 'Filma/Telesailaren izena (adib. Matrix)', inputmode: 'text' },
  id: { placeholder: 'Filmaren IDa (adib. 603 edo admin-...)', inputmode: 'text' },
  mota: { placeholder: 'Generoa (adib. Komedia, Drama)', inputmode: 'text', zerrenda: 'motak-zerrenda' }
};

let bilaketaZenbakia = 0;   // bilaketa zaharren erantzunak baztertzeko
let xehetasunZenbakia = 0;  // hautaketa zaharren erantzunak baztertzeko
let emaitzaItemak = [];
let hautatutakoItem = null;

function hasieratuBilatzailea() {
  const form = document.getElementById('form-bilatzaile');
  const aukeratzailea = document.getElementById('select-bilaketa-mota');

  aukeratzailea.addEventListener('change', egokituBilaketaInputa);
  egokituBilaketaInputa();

  // submit gertaera: botoia sakatzean eta Enter tekla erabiltzean
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    bilatuEtaErakutsi();
  });

  document.getElementById('emaitzak-bilaketa').addEventListener('click', hautatuEmaitza);
  document.getElementById('xehetasunak-item').addEventListener('submit', gehituBildumara);
}

function egokituBilaketaInputa() {
  const mota = document.getElementById('select-bilaketa-mota').value;
  const input = document.getElementById('input-bilaketa');

  input.placeholder = BILAKETA_MOTAK[mota].placeholder;
  input.inputMode = BILAKETA_MOTAK[mota].inputmode;

  if (BILAKETA_MOTAK[mota].zerrenda) {
    beteMotenZerrenda();
    input.setAttribute('list', BILAKETA_MOTAK[mota].zerrenda);
  } else {
    input.removeAttribute('list');
  }
}

// Generoen iradokizunak (euskaraz) datalist-ean
function beteMotenZerrenda() {
  const zerrenda = document.getElementById('motak-zerrenda');
  if (!zerrenda || zerrenda.children.length > 0) return;
  zerrenda.innerHTML = Object.values(Item.GENERO_ITZULPENAK)
    .map(g => `<option value="${Item.ihes(g)}"></option>`)
    .join('');
}

async function bilatuEtaErakutsi() {
  const mota = document.getElementById('select-bilaketa-mota').value;
  const terminoa = document.getElementById('input-bilaketa').value.trim();
  const egoera = document.getElementById('egoera-bilatzen');
  const emaitzak = document.getElementById('emaitzak-bilaketa');

  if (terminoa === '') {
    egoera.textContent = 'Idatzi bilaketa-termino bat.';
    return;
  }
  if (mota === 'id' && !/^[\w-]+$/.test(terminoa)) {
    egoera.textContent = 'ID-ak letrak, zenbakiak, _ edo - soilik izan ditzake.';
    return;
  }

  const zenbakia = ++bilaketaZenbakia;
  egoera.textContent = 'Kargatzen...';

  try {
    const datuak = await bilatuApi(terminoa, mota);
    if (zenbakia !== bilaketaZenbakia) return;

    emaitzaItemak = datuak.map(d => new Item(d));
    hautatutakoItem = null;
    xehetasunZenbakia++;
    document.getElementById('xehetasunak-item').innerHTML =
      '<p>Emaitzetako bat aukeratu, bere xehetasunak bistaratzeko.</p>';

    egoera.textContent = '';
    erakutsiEmaitzak();
  } catch (error) {
    if (zenbakia !== bilaketaZenbakia) return;
    console.error(error);
    egoera.textContent = 'Errorea gertatu da APIarekin konektatzean. Saiatu berriro.';
    emaitzak.innerHTML = '';
  }
}

function erakutsiEmaitzak() {
  const emaitzak = document.getElementById('emaitzak-bilaketa');

  if (emaitzaItemak.length === 0) {
    emaitzak.innerHTML = '<p>Ez da emaitzarik aurkitu.</p>'; // <-- HEMEN ZEEGOEN AKATSA: 'emaitzaItemak' zegoen 'emaitzak' egon beharrean
    return;
  }

  let html = emaitzaItemak
    .slice(0, MAX_EMAITZAK)
    .map(item => item.toHTML())
    .join('');

  if (emaitzaItemak.length > MAX_EMAITZAK) {
    html += `<p>${emaitzaItemak.length} emaitzatik ${MAX_EMAITZAK} lehenak erakusten dira. Zehaztu bilaketa.</p>`;
  }

  emaitzak.innerHTML = html;
}

async function hautatuEmaitza(event) {
  const txartela = event.target.closest('.item-card');
  if (!txartela) return;

  const id = txartela.dataset.id;
  const indizea = emaitzaItemak.findIndex(i => String(i.id) === id);
  if (indizea < 0) return;

  document.querySelectorAll('#emaitzak-bilaketa .item-card.hautatua')
    .forEach(t => t.classList.remove('hautatua'));
  txartela.classList.add('hautatua');

  const panela = document.getElementById('xehetasunak-item');
  const zenbakia = ++xehetasunZenbakia;
  panela.innerHTML = '<p>Kargatzen...</p>';

  try {
    let item = emaitzaItemak[indizea];

    // Zerrendako sarrera laburrek generorik ez badute: xehetasun osoak eskatu
    if (item.generoak.length === 0) {
      item = new Item(await lortuXehetasunakApi(id));
      emaitzaItemak[indizea] = item;
    }
    if (zenbakia !== xehetasunZenbakia) return;

    hautatutakoItem = item;
    panela.innerHTML = item.toXehetasunHTML(true);
    kargatuKomunitateIruzkinak(panela, item.id);
  } catch (error) {
    if (zenbakia !== xehetasunZenbakia) return;
    console.error(error);
    panela.innerHTML = '<p>Ezin izan dira xehetasunak kargatu. Saiatu berriro.</p>';
  }
}

async function gehituBildumara(event) {
  event.preventDefault();
  if (!hautatutakoItem || !event.target.matches('.form-gehitu')) return;

  const datuak = new FormData(event.target);
  hautatutakoItem.balorazioa = Number(datuak.get('balorazioa'));
  hautatutakoItem.iruzkina = String(datuak.get('iruzkina')).trim();
  hautatutakoItem.gordetakoData = new Date().toISOString();

  try {
    await bildumaStorage.gorde(hautatutakoItem);
    event.target.querySelector('.mezua').textContent = 'Bildumara gehitu da!';
    kargatuKomunitateIruzkinak(document.getElementById('xehetasunak-item'), hautatutakoItem.id);
  } catch (error) {
    console.error(error);
    event.target.querySelector('.mezua').textContent = error.egoera === 409 ? 'Bilduman dago jada.' : 'Ezin izan da bildumara gorde.';
  }
}

async function kargatuKomunitateIruzkinak(edukiontzia, itemId) {
  if (!edukiontzia) return;
  try {
    const datuak = await lortuKomunitateIruzkinakApi(itemId);
    const atala = edukiontzia.querySelector(`.komunitate-iruzkinak[data-komunitatea="${CSS.escape(String(itemId))}"]`);
    if (atala) atala.innerHTML = Item.komunitateaHTML(datuak);
  } catch {
    const atala = edukiontzia.querySelector('.komunitate-iruzkinak');
    if (atala) atala.innerHTML = '';
  }
}