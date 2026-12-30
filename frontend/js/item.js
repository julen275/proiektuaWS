class Item {
  static IRUDI_LEHENETSIA = 'img/placeholder.svg';

  // Datuak: gure APIak itzultzen duen elementu normalizatua (MongoDBko Item eredua):
  //  { _id, apiId, izena, irudia: '/images/tmdb-603.jpg', generoak: [...], data, puntuazioa, sinopsia }
  static GENERO_ITZULPENAK = {
    'Acción': 'Akzioa',
    'Aventura': 'Abentura',
    'Ciencia ficción': 'Zientzia fikzioa',
    'Comedia': 'Komedia',
    'Drama': 'Drama',
    'Terror': 'Beldurra',
    'Animación': 'Animazioa',
    'Familia': 'Familia',
    'Misterio': 'Misterioa',
    'Suspense': 'Suspensea',
    'Fantasía': 'Fantasia'
  };

  static itzuliGeneroa(generoa) {
    return Item.GENERO_ITZULPENAK[generoa] || generoa;
  }

  // Alderantzizko itzulpena bilaketarako: 'Komedia' → 'Comedia' (ezezaguna bada, bere horretan)
  static generoaKatalogora(generoa) {
    const bilatua = generoa.trim().toLowerCase();
    const aurkitua = Object.entries(Item.GENERO_ITZULPENAK)
      .find(([, euskaraz]) => euskaraz.toLowerCase() === bilatua);
    return aurkitua ? aurkitua[0] : generoa.trim();
  }

  constructor(datuak) {
    // apiId testua da APIan ("603"); front-endak zenbaki gisa erabiltzen du TMDBko IDa
    const id = datuak.apiId ?? datuak.id;
    this.id = /^\d+$/.test(String(id)) ? Number(id) : id;
    this._id = datuak._id ?? null; // MongoDBko identifikatzailea (3. milestonean bildumarako)
    this.izena = datuak.izena ?? '';

    // Irudiak gure zerbitzaritik datoz (/images/...)
    this.irudia = datuak.irudia || Item.IRUDI_LEHENETSIA;

    this.generoak = Array.isArray(datuak.generoak) ? datuak.generoak : [];
    this.data = datuak.data ?? '-';
    this.puntuazioa = datuak.puntuazioa ?? null;
    this.sinopsia = datuak.sinopsia ?? '';

    this.balorazioa = null;
    this.iruzkina = '';
    this.gordetakoData = null;
  }

  static ihes(testua) {
    const ordezkoak = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(testua ?? '').replace(/[&<>"']/g, c => ordezkoak[c]);
  }

  // Txartel laburra (emaitzen zerrendan eta bildumaren zerrendan erabiltzeko)
 // Txartel laburra (emaitzen zerrendan eta bildumaren zerrendan erabiltzeko)
  toHTML() {
    const balorazioa = this.balorazioa !== null
      ? `<p class="item-balorazioa">${'★'.repeat(this.balorazioa)}${'☆'.repeat(5 - this.balorazioa)}</p>`
      : '';

    return `
      <div class="item-card" data-id="${this.id}">
        <img src="${Item.ihes(this.irudia)}" alt="${Item.ihes(this.izena)}" loading="lazy">
        <h3>${Item.ihes(this.izena)}</h3>
        <p class="item-data">${Item.ihes(this.data)}</p>
        ${balorazioa}
      </div>
    `;
  }

  // Propietate guztiak. formularioa = true bada, balorazioa eta iruzkina sartzeko formularioa gehitzen da.
 toXehetasunHTML(formularioa = false) {
    const generoak = this.generoak.length
      ? this.generoak
          .map(g => `<span class="etiketa">${Item.ihes(Item.itzuliGeneroa(g))}</span>`)
          .join(' ')
      : '-';
    const puntuazioaTestua = this.puntuazioa !== null ? `${this.puntuazioa} / 10` : '-';

    let erabiltzailearenDatuak = '';
    if (this.balorazioa !== null) {
      const data = this.gordetakoData
        ? new Date(this.gordetakoData).toLocaleString('eu')
        : '-';
      erabiltzailearenDatuak = `
        <p><strong>Nire balorazioa:</strong> ${this.balorazioa}/5</p>
        <p><strong>Iruzkina:</strong> ${Item.ihes(this.iruzkina) || '-'}</p>
        <p><strong>Gordetako data:</strong> ${data}</p>
      `;
    }

    const form = formularioa ? `
      <form class="form-gehitu">
        <p>
          <label>Balorazioa (1-5)
            <select name="balorazioa" required>
              <option value="" disabled selected>Aukeratu...</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
            </select>
          </label>
        </p>
        <p>
          <label>Iruzkina<br>
            <textarea name="iruzkina" rows="3" maxlength="300"></textarea>
          </label>
        </p>
        <button type="submit">Gehitu bildumara</button>
        <p class="mezua" role="status"></p>
      </form>
    ` : '';

    return `
      <div class="item-xehetasunak" data-id="${Item.ihes(this.id)}">
        <img src="${Item.ihes(this.irudia)}" alt="${Item.ihes(this.izena)}">
        <h4>${Item.ihes(this.izena)}</h4>
        <p><strong>ID:</strong> ${Item.ihes(this.id)}</p>
        <p><strong>Estreinaldia:</strong> ${Item.ihes(this.data)}</p>
        <p><strong>Puntuazioa (TMDB):</strong> ${puntuazioaTestua}</p>
        <p><strong>Generoak:</strong> ${generoak}</p>
        ${this.sinopsia ? `<p><strong>Sinopsia:</strong> ${Item.ihes(this.sinopsia)}</p>` : ''}
        ${erabiltzailearenDatuak}
        ${form}
        <div class="komunitate-iruzkinak" data-komunitatea="${Item.ihes(this.id)}">
          <p class="komunitate-kargatzen">Komunitatearen balorazioak kargatzen...</p>
        </div>
      </div>
    `;
  }

  // 6. milestonea: beste erabiltzaileen balorazioak eta iruzkinak (XSS ihesekin)
  static komunitateaHTML(datuak) {
    if (!datuak || datuak.gordetzeak === 0) {
      return '<h5>Komunitatearen iritziak</h5><p>Oraindik inork ez du film hau bere bilduman gorde.</p>';
    }
    const bb = datuak.batezbestekoa !== null ? `${datuak.batezbestekoa} / 5 ★` : 'Baloraziorik gabe';
    const iruzkinZerrenda = (datuak.iruzkinak || [])
      .filter(i => i.rating !== null || i.comment)
      .map(i => {
        const izarrak = i.rating ? `${'★'.repeat(i.rating)}${'☆'.repeat(5 - i.rating)}` : '';
        const data = i.dateSaved ? new Date(i.dateSaved).toLocaleDateString('eu') : '';
        const iruzkina = i.comment ? `<p class="iruzkin-testua">${Item.ihes(i.comment)}</p>` : '';
        return `<li class="iruzkin-txartela">
          <div class="iruzkin-goiburua"><strong>${Item.ihes(i.erabiltzailea)}</strong> <span>${izarrak}</span> <small>${Item.ihes(data)}</small></div>
          ${iruzkina}
        </li>`;
      })
      .join('');

    return `
      <h5>Komunitatearen iritziak</h5>
      <p><strong>Batez bestekoa:</strong> ${Item.ihes(bb)} (${datuak.gordetzeak} bildumatan)</p>
      ${iruzkinZerrenda ? `<ul class="iruzkin-zerrenda">${iruzkinZerrenda}</ul>` : '<p>Ez dago iruzkin idatzirik.</p>'}
    `;
  }

  toStorageObject() {
    return {
      id: this.id,
      izena: this.izena,
      irudia: this.irudia,
      generoak: this.generoak,
      data: this.data,
      puntuazioa: this.puntuazioa,
      balorazioa: this.balorazioa,
      iruzkina: this.iruzkina,
      gordetakoData: this.gordetakoData
    };
  }

  static fromStorageObject(obj) {
    const item = new Item({
      id: obj.id,
      izena: obj.izena,
      irudia: obj.irudia,
      generoak: obj.generoak,
      data: obj.data,
      puntuazioa: obj.puntuazioa
    });
    item.balorazioa = obj.balorazioa ?? null;
    item.iruzkina = obj.iruzkina ?? '';
    item.gordetakoData = obj.gordetakoData ?? null;
    return item;
  }

  toKudeatuHTML() {
    return `
      <div class="item-kudeatu" data-id="${this.id}">
        <img src="${Item.ihes(this.irudia)}" alt="${Item.ihes(this.izena)}" width="70">
        <h3>${Item.ihes(this.izena)}</h3>
        
        <label>Balorazioa:</label>
        <input type="number" class="input-balorazioa" min="1" max="5" value="${this.balorazioa || 1}">
        
        <label>Iruzkina:</label>
        <textarea class="input-iruzkina">${Item.ihes(this.iruzkina)}</textarea>
        
        <button class="btn-gorde" data-id="${this.id}">Gorde</button>
        <button class="btn-ezabatu" data-id="${this.id}">Ezabatu</button>
      </div>
    `;
  }
}