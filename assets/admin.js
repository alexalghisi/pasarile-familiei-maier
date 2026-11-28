(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const AUTH_KEY = "pfm-admin";
  const DATA_PATH = "data/site.json";
  const FONTS = ["Fraunces", "Playfair Display", "Lora", "Merriweather", "Bitter", "Roboto Slab", "Nunito Sans", "Nunito", "Open Sans", "Roboto", "Montserrat", "Poppins", "Lato", "Source Sans 3", "Inter", "Work Sans", "Raleway", "Comfortaa", "Caveat"];
  const PRESETS = [
    { name: "Fermă verde", colorPrimary: "#2f5d3a", colorAccent: "#d9822b", colorBg: "#fbf7ef" },
    { name: "Teracotă", colorPrimary: "#8c3b24", colorAccent: "#e0a33a", colorBg: "#fbf4ec" },
    { name: "Albastru", colorPrimary: "#24486b", colorAccent: "#e3893b", colorBg: "#f5f7f9" },
    { name: "Măsliniu", colorPrimary: "#55602c", colorAccent: "#c9612e", colorBg: "#f8f6ee" },
    { name: "Ciocolatiu", colorPrimary: "#4b3427", colorAccent: "#d39a3a", colorBg: "#f8f2ea" }
  ];
  const STOCK = ["disponibil", "la comandă", "epuizat"];

  let auth = null, data = null, sha = null, dirty = false;
  const pending = new Map();
  const previews = new Map();

  const b64 = str => { const bytes = new TextEncoder().encode(str); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
  const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, "")), c => c.charCodeAt(0)));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || uid("c");
  const src = p => previews.get(p) || p;

  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2600); }

  async function gh(path, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${auth.repo}${path ? "/" + path : ""}`, {
      ...opts,
      headers: { Authorization: `Bearer ${auth.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
      cache: "no-store"
    });
    if (!r.ok) { const e = new Error((await r.json().catch(() => ({}))).message || r.statusText); e.status = r.status; throw e; }
    return r.status === 204 ? null : r.json();
  }

  async function loadData() {
    const f = await gh(`contents/${DATA_PATH}?ref=main&t=${Date.now()}`);
    sha = f.sha;
    data = JSON.parse(unb64(f.content));
    data.settings ||= {}; data.categories ||= []; data.products ||= [];
  }

  function setDirty(v = true) {
    dirty = v;
    $("#savebar").classList.toggle("dirty", v);
    $("#save-state").textContent = v ? "Aveți modificări nepublicate" : "Toate modificările sunt publicate";
  }
  window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  async function resizeImage(file, max = 1600, quality = .85) {
    if (file.type === "image/svg+xml") return { blob: file, ext: "svg" };
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", quality));
    return { blob, ext: "jpg" };
  }

  async function addImageFile(file) {
    const { blob, ext } = await resizeImage(file);
    const path = `images/uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    pending.set(path, blob);
    previews.set(path, URL.createObjectURL(blob));
    return path;
  }

  const blobB64 = blob => new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });

  async function publish() {
    const btn = $("#save"); btn.disabled = true; const old = btn.textContent;
    try {
      const used = JSON.stringify(data);
      let n = 0;
      for (const [path, blob] of pending) {
        if (!used.includes(path)) { pending.delete(path); continue; }
        btn.textContent = `Se încarcă imaginile… ${++n}`;
        await gh(`contents/${path}`, { method: "PUT", body: JSON.stringify({ message: `Add image ${path.split("/").pop()}`, content: await blobB64(blob), branch: "main" }) });
        pending.delete(path);
      }
      btn.textContent = "Se publică…";
      const latest = await gh(`contents/${DATA_PATH}?ref=main&t=${Date.now()}`);
      if (latest.sha !== sha && !confirm("Site-ul a fost modificat între timp de pe alt dispozitiv. Suprascrieți cu versiunea de aici?")) { btn.textContent = old; btn.disabled = false; return; }
      const res = await gh(`contents/${DATA_PATH}`, { method: "PUT", body: JSON.stringify({ message: "Update site content", content: b64(JSON.stringify(data, null, 2) + "\n"), sha: latest.sha, branch: "main" }) });
      sha = res.content.sha;
      setDirty(false);
      toast("Publicat! Modificările apar pe site în aproximativ 1 minut.");
    } catch (e) {
      toast(e.status === 401 || e.status === 403 ? "Cheia de acces nu are drept de scriere sau a expirat." : `Eroare: ${e.message}`);
    } finally { btn.textContent = old; btn.disabled = false; }
  }

  const ttDate = p => { try { return /^\d{15,22}$/.test(String(p.tiktok || "")) ? new Date(Number(BigInt(p.tiktok) >> 32n) * 1000).toLocaleDateString("ro-RO", { day: "numeric", month: "short", year: "numeric" }) : ""; } catch { return ""; } };

  async function loadSync() {
    const box = $("#tt-sync"); if (!box) return;
    try {
      const r = await fetch(`data/tiktok-sync.json?t=${Date.now()}`, { cache: "no-store" }); if (!r.ok) throw 0;
      const s = await r.json(), total = Number(s.total) || 0, checked = Math.min(Number(s.checked) || 0, total);
      const pct = total ? Math.round(checked / total * 100) : 0, running = s.status === "running", failed = s.status === "error";
      const when = s.updatedAt ? new Date(s.updatedAt).toLocaleString("ro-RO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
      box.className = `tt-sync${running ? " run" : ""}${failed ? " err" : ""}`;
      box.innerHTML = `<div class="tt-head"><strong>Conținut TikTok @${esc(s.account || "")}</strong><span class="tt-pct">${pct}%</span></div>
        <div class="tt-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        <small>${running ? "Se încarcă acum · " : failed ? "Ultima încărcare a eșuat · " : ""}${checked} din ${total} postări verificate · ${Number(s.imported) || 0} produse preluate · ${Number(s.skipped) || 0} sărite (nu sunt de vânzare)${when ? ` · actualizat ${esc(when)}` : ""}${s.message ? `<br>${esc(s.message)}` : ""}</small>`;
      box.hidden = false;
    } catch { box.hidden = true; }
  }

  function renderProducts() {
    const q = $("#p-search").value.trim().toLowerCase(), cat = $("#p-filter").value;
    const catName = id => (data.categories.find(c => c.id === id) || {}).name || "Fără categorie";
    const list = data.products.map((p, i) => ({ p, i })).filter(({ p }) => (!cat || p.categoryId === cat) && (!q || `${p.name} ${p.breed}`.toLowerCase().includes(q)));
    $("#p-list").innerHTML = list.length ? list.map(({ p, i }) => `<div class="a-item">
      <img src="${esc(src((p.images || [])[0] || "images/eggs-table.svg"))}" alt="">
      <div><strong>${esc(p.name)}</strong>${ttDate(p) ? `<small class="tt-posted">Postat pe TikTok: ${esc(ttDate(p))}</small>` : ""}<small>${esc(catName(p.categoryId))} · ${Number(p.price) > 0 ? `${esc(p.price)} ${esc(data.settings.currency || "lei")} / ${esc(p.unit || "buc")}` : "preț la cerere"}</small>
        <span class="tag ${p.stock === "epuizat" ? "x" : p.stock === "la comandă" ? "o" : ""}">${esc(p.stock || "disponibil")}</span>${p.featured ? `<span class="tag">recomandat</span>` : ""}${p.hidden ? `<span class="tag h">ascuns</span>` : ""}</div>
      <div class="a-acts">
        <button class="ib" data-pmove="${i}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Mută sus">↑</button>
        <button class="ib" data-pmove="${i}" data-d="1" ${i === data.products.length - 1 ? "disabled" : ""} aria-label="Mută jos">↓</button>
        <button class="ib" data-pdup="${i}" aria-label="Duplică">⧉</button>
        <button class="btn btn-primary btn-sm" data-pedit="${i}">Editează</button>
        <button class="ib danger" data-pdel="${i}" aria-label="Șterge">🗑</button>
      </div></div>`).join("") : `<p class="empty">Niciun produs.</p>`;
  }

  function renderFilter() {
    const v = $("#p-filter").value;
    $("#p-filter").innerHTML = `<option value="">Toate categoriile</option>` + data.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
    $("#p-filter").value = v;
  }

  function renderCategories() {
    $("#c-list").innerHTML = data.categories.map((c, i) => `<div class="a-item">
      <img src="${esc(src(c.image || "images/eggs-table.svg"))}" alt="">
      <div><strong>${esc(c.name)}</strong><small>${esc(c.description || "")} · ${data.products.filter(p => p.categoryId === c.id).length} produse</small></div>
      <div class="a-acts">
        <button class="ib" data-cmove="${i}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Mută sus">↑</button>
        <button class="ib" data-cmove="${i}" data-d="1" ${i === data.categories.length - 1 ? "disabled" : ""} aria-label="Mută jos">↓</button>
        <button class="btn btn-primary btn-sm" data-cedit="${i}">Editează</button>
        <button class="ib danger" data-cdel="${i}" aria-label="Șterge">🗑</button>
      </div></div>`).join("");
  }

  const field = (label, name, value, type = "text", extra = "") => type === "textarea"
    ? `<label>${label}<textarea name="${name}" rows="${extra || 4}">${esc(value)}</textarea></label>`
    : `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  const imgField = (label, name, value) => `<label>${label}</label><div class="single-img"><img src="${esc(src(value || "images/favicon.svg"))}" data-prev="${name}" alt=""><label class="upl">Schimbă imaginea<input type="file" accept="image/*" data-single="${name}"></label>${value ? `<button type="button" class="ib danger" data-clear="${name}" aria-label="Elimină">✕</button>` : ""}</div><input type="hidden" name="${name}" value="${esc(value)}">`;

  function renderTexts() {
    const s = data.settings;
    $("#s-texts").innerHTML = `<h2>Texte și date de contact</h2>
      ${field("Numele site-ului", "name", s.name)}
      ${field("Slogan (sub nume)", "tagline", s.tagline)}
      ${field("Anunț în partea de sus <span class='hint'>(lăsați gol ca să dispară)</span>", "announcement", s.announcement)}
      <h3>Prima secțiune</h3>
      ${field("Titlu mare", "heroTitle", s.heroTitle)}
      ${field("Text de prezentare", "heroText", s.heroText, "textarea", 3)}
      <h3>Despre noi</h3>
      ${field("Titlu", "aboutTitle", s.aboutTitle)}
      ${field("Text <span class='hint'>(un rând gol = paragraf nou)</span>", "aboutText", s.aboutText, "textarea", 6)}
      ${field("Notă la comenzi", "orderNote", s.orderNote, "textarea", 2)}
      <h3>Contact</h3>
      <div class="grid2">${field("Telefon", "phone", s.phone, "tel")}${field("WhatsApp <span class='hint'>(ex. 40758639799)</span>", "whatsapp", s.whatsapp, "tel")}</div>
      <div class="grid2">${field("E-mail", "email", s.email, "email")}${field("Pagina de Facebook", "facebook", s.facebook, "url")}</div>
      ${field("Adresă", "address", s.address)}
      ${field("Program", "hours", s.hours)}
      ${field("Moneda", "currency", s.currency)}`;
  }

  function renderLook() {
    const s = data.settings;
    const fontOpts = v => FONTS.map(f => `<option ${f === v ? "selected" : ""}>${f}</option>`).join("");
    $("#s-look").innerHTML = `<h2>Aspect</h2>
      <h3>Culori</h3>
      <div class="presets">${PRESETS.map((p, i) => `<button type="button" data-preset="${i}"><i style="background:${p.colorPrimary}"></i><i style="background:${p.colorAccent}"></i>${p.name}</button>`).join("")}</div>
      <div class="grid2">${field("Culoare principală", "colorPrimary", s.colorPrimary || "#2f5d3a", "color")}${field("Culoare accent (butoane rezervare)", "colorAccent", s.colorAccent || "#d9822b", "color")}</div>
      ${field("Culoare fundal", "colorBg", s.colorBg || "#fbf7ef", "color")}
      <h3>Fonturi</h3>
      <div class="grid2"><label>Font titluri<select name="fontHeading">${fontOpts(s.fontHeading || "Fraunces")}</select></label><label>Font text<select name="fontBody">${fontOpts(s.fontBody || "Nunito Sans")}</select></label></div>
      <div class="font-prev" id="font-prev"><b>Păsările Familiei Maier</b><span>Ouă de incubat, pui și găini de rasă — șțăîâ ȘȚĂÎÂ</span></div>
      <h3>Imagini</h3>
      ${imgField("Imaginea principală (sus)", "heroImage", s.heroImage)}
      ${imgField("Imaginea de la „Despre noi”", "aboutImage", s.aboutImage)}
      ${imgField("Logo (pătrat)", "logo", s.logo)}`;
    loadFontPreview();
  }

  function loadFontPreview() {
    const f = $("#s-look"); if (!f.fontHeading) return;
    const fh = f.fontHeading.value, fb = f.fontBody.value;
    let l = $("#font-prev-link"); if (!l) { l = document.createElement("link"); l.rel = "stylesheet"; l.id = "font-prev-link"; document.head.appendChild(l); }
    l.href = `https://fonts.googleapis.com/css2?${[...new Set([fh, fb])].map(x => `family=${x.replace(/ /g, "+")}:wght@400;700`).join("&")}&display=swap`;
    $("#font-prev b").style.fontFamily = `"${fh}"`; $("#font-prev span").style.fontFamily = `"${fb}"`;
  }

  function bindSettingsForm(form) {
    form.addEventListener("input", e => {
      const t = e.target; if (!t.name || t.type === "file") return;
      data.settings[t.name] = t.value; setDirty();
      if (t.name.startsWith("font")) loadFontPreview();
    });
    form.addEventListener("change", async e => {
      const t = e.target;
      if (t.dataset.single && t.files[0]) {
        const path = await addImageFile(t.files[0]);
        data.settings[t.dataset.single] = path; setDirty(); renderLook();
      } else if (t.tagName === "SELECT") { data.settings[t.name] = t.value; setDirty(); loadFontPreview(); }
    });
    form.addEventListener("click", e => {
      const p = e.target.closest("[data-preset]"), c = e.target.closest("[data-clear]");
      if (p) { const { name, ...rest } = PRESETS[p.dataset.preset]; Object.assign(data.settings, rest); setDirty(); renderLook(); }
      if (c) { data.settings[c.dataset.clear] = ""; setDirty(); renderLook(); }
    });
  }

  let editing = null;
  function openEdit(kind, index) {
    const isNew = index === -1;
    const item = isNew
      ? (kind === "p" ? { id: uid("p"), name: "", categoryId: $("#p-filter").value || (data.categories[0] || {}).id || "", breed: "", price: 0, unit: "buc", description: "", images: [], stock: "disponibil", featured: false, hidden: false } : { id: "", name: "", description: "", image: "" })
      : structuredClone(kind === "p" ? data.products[index] : data.categories[index]);
    editing = { kind, index, item };
    renderEdit();
    $("#edit").classList.add("open"); $("#edit").setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden";
    setTimeout(() => $("#edit-form [name=name]")?.focus(), 250);
  }
  function closeEdit() { $("#edit").classList.remove("open"); $("#edit").setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; editing = null; }

  function renderEdit() {
    const { kind, index, item } = editing, f = $("#edit-form");
    if (kind === "p") {
      f.innerHTML = `<h2>${index === -1 ? "Produs nou" : "Editează produsul"}</h2>
        ${field("Denumire", "name", item.name, "text", "required")}
        <div class="grid2"><label>Categorie<select name="categoryId">${data.categories.map(c => `<option value="${esc(c.id)}" ${c.id === item.categoryId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>${field("Rasa", "breed", item.breed)}</div>
        <div class="grid2">${field(`Preț (${esc(data.settings.currency || "lei")})`, "price", item.price, "number", 'min="0" step="0.01" inputmode="decimal"')}${field("Unitate <span class='hint'>(buc, 10 buc, cofraj, kg…)</span>", "unit", item.unit)}</div>
        <label>Disponibilitate<select name="stock">${STOCK.map(s => `<option ${s === item.stock ? "selected" : ""}>${s}</option>`).join("")}</select><span class="hint">„la comandă” afișează butonul Rezervă</span></label>
        ${field("Descriere", "description", item.description, "textarea", 4)}
        <label>Imagini <span class="hint">(prima imagine apare pe site; puteți face poze direct cu telefonul)</span></label>
        <div class="imgs">${(item.images || []).map((p, i) => `<div class="im ${i ? "" : "first"}"><img src="${esc(src(p))}" alt=""><button type="button" class="rm" data-irm="${i}" aria-label="Elimină">✕</button>${i ? `<button type="button" class="mk" data-ifirst="${i}">Principală</button>` : ""}</div>`).join("")}
          <label class="upl">+ Adaugă poze<input type="file" accept="image/*" multiple data-imgs></label></div>
        <label class="check"><input type="checkbox" name="featured" ${item.featured ? "checked" : ""}> Recomandat (apare primul)</label>
        <label class="check"><input type="checkbox" name="hidden" ${item.hidden ? "checked" : ""}> Ascuns de pe site</label>
        <div class="edit-acts"><button type="button" class="btn btn-ghost" data-close>Renunță</button><button class="btn btn-primary" type="submit">Gata</button></div>`;
    } else {
      f.innerHTML = `<h2>${index === -1 ? "Categorie nouă" : "Editează categoria"}</h2>
        ${field("Denumire", "name", item.name, "text", "required")}
        ${field("Descriere scurtă", "description", item.description)}
        <label>Imagine</label>
        <div class="imgs">${item.image ? `<div class="im first"><img src="${esc(src(item.image))}" alt=""></div>` : ""}<label class="upl">${item.image ? "Schimbă" : "+ Adaugă"} imaginea<input type="file" accept="image/*" data-cimg></label></div>
        <div class="edit-acts"><button type="button" class="btn btn-ghost" data-close>Renunță</button><button class="btn btn-primary" type="submit">Gata</button></div>`;
    }
  }

  function readEdit() {
    const f = $("#edit-form"), it = editing.item;
    for (const el of f.elements) {
      if (!el.name) continue;
      if (el.type === "checkbox") it[el.name] = el.checked;
      else if (el.type === "number") it[el.name] = el.value === "" ? 0 : Number(el.value);
      else it[el.name] = el.value;
    }
  }

  function bind() {
    $("#login-form").addEventListener("submit", async e => {
      e.preventDefault();
      const f = e.target, err = $("#login-err"); err.hidden = true;
      auth = { token: f.token.value.trim(), repo: f.repo.value.trim() };
      const btn = f.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Se verifică…";
      try {
        const repo = await gh("");
        if (!repo.permissions?.push) throw Object.assign(new Error("Cheia nu are drept de scriere."), { status: 403 });
        await loadData();
        if (f.remember.checked) localStorage.setItem(AUTH_KEY, JSON.stringify(auth)); else sessionStorage.setItem(AUTH_KEY, JSON.stringify(auth));
        start();
      } catch (ex) {
        err.textContent = ex.status === 401 ? "Cheie de acces invalidă sau expirată." : ex.status === 404 ? "Depozitul nu a fost găsit sau cheia nu are acces la el." : ex.message;
        err.hidden = false; auth = null;
      } finally { btn.disabled = false; btn.textContent = "Intră"; }
    });
    $("#logout").addEventListener("click", () => { if (dirty && !confirm("Aveți modificări nepublicate. Ieșiți oricum?")) return; localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY); dirty = false; location.reload(); });
    $("#tabs").addEventListener("click", e => {
      const b = e.target.closest("[data-tab]"); if (!b) return;
      $$("#tabs button").forEach(x => x.classList.toggle("on", x === b));
      $$("[data-pane]").forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
      window.scrollTo(0, 0);
    });
    $("#p-search").addEventListener("input", renderProducts);
    $("#p-filter").addEventListener("change", renderProducts);
    $("#p-add").addEventListener("click", () => { if (!data.categories.length) return toast("Adăugați întâi o categorie."); openEdit("p", -1); });
    $("#c-add").addEventListener("click", () => openEdit("c", -1));
    $("#save").addEventListener("click", publish);
    bindSettingsForm($("#s-texts")); bindSettingsForm($("#s-look"));

    document.addEventListener("click", e => {
      const t = e.target.closest("[data-pedit],[data-pdel],[data-pmove],[data-pdup],[data-cedit],[data-cdel],[data-cmove],[data-close],[data-irm],[data-ifirst]");
      if (!t) return;
      const d = t.dataset;
      if (d.pedit) openEdit("p", +d.pedit);
      else if (d.cedit) openEdit("c", +d.cedit);
      else if (d.pdel && confirm(`Ștergeți „${data.products[+d.pdel].name}”?`)) { data.products.splice(+d.pdel, 1); setDirty(); renderProducts(); renderCategories(); }
      else if (d.pdup) { const c = structuredClone(data.products[+d.pdup]); c.id = uid("p"); c.name += " (copie)"; data.products.splice(+d.pdup + 1, 0, c); setDirty(); renderProducts(); }
      else if (d.cdel) {
        const c = data.categories[+d.cdel], n = data.products.filter(p => p.categoryId === c.id).length;
        if (n) return toast(`Categoria are ${n} produse. Mutați-le sau ștergeți-le întâi.`);
        if (confirm(`Ștergeți categoria „${c.name}”?`)) { data.categories.splice(+d.cdel, 1); setDirty(); renderCategories(); renderFilter(); }
      }
      else if (d.pmove || d.cmove) {
        const arr = d.pmove ? data.products : data.categories, i = +(d.pmove || d.cmove), j = i + +d.d;
        [arr[i], arr[j]] = [arr[j], arr[i]]; setDirty(); d.pmove ? renderProducts() : renderCategories();
      }
      else if (d.irm) { readEdit(); editing.item.images.splice(+d.irm, 1); renderEdit(); }
      else if (d.ifirst) { readEdit(); const im = editing.item.images; im.unshift(im.splice(+d.ifirst, 1)[0]); renderEdit(); }
      else if (t.hasAttribute("data-close")) closeEdit();
    });
    $("#edit-form").addEventListener("change", async e => {
      const t = e.target;
      if (t.matches("[data-imgs]") && t.files.length) {
        readEdit(); toast("Se pregătesc pozele…");
        for (const file of t.files) editing.item.images.push(await addImageFile(file));
        renderEdit();
      } else if (t.matches("[data-cimg]") && t.files[0]) {
        readEdit(); editing.item.image = await addImageFile(t.files[0]); renderEdit();
      }
    });
    $("#edit-form").addEventListener("submit", e => {
      e.preventDefault(); readEdit();
      const { kind, index, item } = editing;
      if (kind === "p") { if (index === -1) data.products.unshift(item); else data.products[index] = item; }
      else {
        if (index === -1) { let id = slug(item.name); while (data.categories.some(c => c.id === id)) id += "-2"; item.id = id; data.categories.push(item); }
        else data.categories[index] = item;
      }
      setDirty(); closeEdit(); renderProducts(); renderCategories(); renderFilter();
      toast("Salvat. Apăsați „Publică modificările” ca să apară pe site.");
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && editing) closeEdit(); });
  }

  function start() {
    $("#login").hidden = true; $("#app").hidden = false;
    renderFilter(); renderProducts(); renderCategories(); renderTexts(); renderLook(); setDirty(false);
    loadSync(); clearInterval(start.t); start.t = setInterval(loadSync, 20000);
  }

  async function init() {
    bind();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY) || "null"); } catch {}
    if (saved?.token) {
      auth = saved;
      try { await loadData(); start(); return; } catch { auth = null; localStorage.removeItem(AUTH_KEY); }
    }
    $("#login").hidden = false;
  }
  init();
})();
