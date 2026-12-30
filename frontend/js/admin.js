// Administrazio-panela: eragiketa guztiak REST APIaren bidez (Bezeroa => API)
const $ = (id) => document.getElementById(id);
const editorea = $('editorea');

async function api(bidea, method = 'GET', body) {
  const r = await fetch(`/api/users${bidea}`, {
    method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body)
  });
  if (r.status === 401) location.href = '/login';
  const g = await r.json();
  if (!g.success) throw new Error(g.error.details?.map(d => d.mezua).join('. ') || g.error.message);
  return g.data;
}

// textContent erabiltzen da beti: erabiltzaileen datuak ez dira HTML gisa interpretatzen (XSS)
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

async function zerrendatu() {
  const erabiltzaileak = await api(`?${new URLSearchParams(new FormData($('bilaketa')))}`);
  $('zerrenda').replaceChildren(...erabiltzaileak.map(u => {
    const li = elementua('li', `${u.name} ${u.lastName} · ${u.email} · ${u.role} `);
    li.append(
      elementua('button', 'Editatu', () => {
        editorea.reset();
        for (const k of ['name', 'lastName', 'email', 'role']) editorea.elements[k].value = u[k];
        editorea.elements.id.value = u._id;
        editorea.elements.password.required = false;
        editorea.elements.password.placeholder = 'Hutsik: aldatu gabe';
        $('editore-izenburua').textContent = `Editatu: ${u.email}`;
      }),
      elementua('button', 'Bilduma', async () => {
        const { bilduma } = await api(`/${u._id}`);
        $('bilduma').hidden = false;
        $('bilduma').replaceChildren(
          elementua('h3', `${u.name}: bilduma (${bilduma.length})`),
          ...bilduma.map(b => elementua('p', `${b.item?.izena} · ${b.rating ?? '-'}/5 · ${b.comment}`)));
      }),
      elementua('button', 'Ezabatu', async () => {
        if (!confirm(`Ziur ${u.email} eta bere bilduma ezabatu nahi dituzula?`)) return;
        await api(`/${u._id}`, 'DELETE');
        editorea.reset();
        $('bilduma').hidden = true;
        await zerrendatu();
      }));
    return li;
  }));
}

editorea.onreset = () => {
  editorea.elements.id.value = '';
  editorea.elements.password.required = true;
  editorea.elements.password.placeholder = '';
  $('editore-izenburua').textContent = 'Erabiltzaile berria';
};
editorea.onsubmit = (e) => {
  e.preventDefault();
  exekutatu(async () => {
    const { id, ...datuak } = Object.fromEntries(new FormData(editorea));
    await api(id ? `/${id}` : '', id ? 'PUT' : 'POST', datuak);
    editorea.reset();
    await zerrendatu();
  });
};
$('bilaketa').onsubmit = (e) => { e.preventDefault(); exekutatu(zerrendatu); };
exekutatu(zerrendatu);
