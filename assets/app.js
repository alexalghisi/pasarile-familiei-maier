(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CART_KEY = "pfm-cart";
  let data = null, activeCat = "all", query = "";
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch { cart = []; }

  const S = () => data.settings;
  const ttDate = p => { try { return /^\d{15,22}$/.test(String(p.tiktok || "")) ? new Date(Number(BigInt(p.tiktok) >> 32n) * 1000).toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" }) : ""; } catch { return ""; } };
  const postedHtml = p => { const d = ttDate(p); return d ? `<span class="posted">Postat pe TikTok: ${esc(d)}</span>` : ""; };
  const priceText = p => Number(p.price) > 0 ? `${money(p.price)} / ${p.unit || "buc"}` : "preț la cerere";
  const priceHtml = p => Number(p.price) > 0 ? `${money(p.price)} <small>/ ${esc(p.unit || "buc")}</small>` : `<small>Preț la cerere</small>`;
  const money = n => `${Number(n || 0).toLocaleString("ro-RO", { maximumFractionDigits: 2 })} ${S().currency || "lei"}`;
  const catName = id => (data.categories.find(c => c.id === id) || {}).name || "";
  const waNumber = () => String(S().whatsapp || S().phone || "").replace(/\D/g, "").replace(/^0/, "40");
  const telHref = () => "tel:" + String(S().phone || "").replace(/[^\d+]/g, "");
  const waLink = text => `https://wa.me/${waNumber()}?text=${encodeURIComponent(text)}`;
  const mailLink = (subject, body) => `mailto:${S().email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  function applyTheme() {
    const s = S(), r = document.documentElement.style;
    if (s.colorPrimary) r.setProperty("--primary", s.colorPrimary);
    if (s.colorAccent) r.setProperty("--accent", s.colorAccent);
    if (s.colorBg) r.setProperty("--bg", s.colorBg);
    const fh = s.fontHeading || "Fraunces", fb = s.fontBody || "Nunito Sans";
    r.setProperty("--fh", `"${fh}", Georgia, serif`);
    r.setProperty("--fb", `"${fb}", system-ui, sans-serif`);
    const fam = [...new Set([fh, fb])].map(f => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700`).join("&");
    $("#font-link").href = `https://fonts.googleapis.com/css2?${fam}&display=swap`;
    $('meta[name="theme-color"]').setAttribute("content", s.colorPrimary || "#2f5d3a");
  }

  function renderStatic() {
    const s = S();
    document.title = `${s.name} · ${s.tagline || ""}`.replace(/ · $/, "");
    $("#brand-name").textContent = s.name;
    $("#brand-tag").textContent = s.tagline || "";
    $("#brand-mark").innerHTML = `<img src="${esc(s.logo || "images/favicon.svg")}" alt="">`;
    const a = $("#announce"); a.hidden = !s.announcement; a.textContent = s.announcement || "";
    $("#hero-title").textContent = s.heroTitle || s.name;
    $("#hero-text").textContent = s.heroText || "";
    $("#hero-eyebrow").textContent = s.address || "";
    $("#hero-img").src = s.heroImage || "images/photos/hero.jpg";
    $("#hero-img").alt = s.name;
    $("#about-title").textContent = s.aboutTitle || "Despre noi";
    $("#about-text").innerHTML = String(s.aboutText || "").split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
    $("#about-img").src = s.aboutImage || "images/photos/despre.jpg";
    $("#about-img").alt = s.aboutTitle || "";
    $("#order-note").textContent = s.orderNote || "";
    $("#foot-name").textContent = s.name;
    $("#year").textContent = new Date().getFullYear();
    const hello = `Bună ziua, am văzut site-ul ${s.name} și aș dori informații despre `;
    $("#hero-wa").href = waLink(hello);
    $("#wa-float").href = waLink(hello);
    $("#order-call").href = telHref();
    $("#contact-mail").hidden = !s.email;
    $("#order-mail").hidden = !s.email;
    const items = [];
    if (s.phone) items.push(["☎", `<a href="${telHref()}">${esc(s.phone)}</a><small>Telefon</small>`]);
    if (waNumber()) items.push(["💬", `<a href="${waLink(hello)}" target="_blank" rel="noopener">WhatsApp</a><small>Răspundem rapid</small>`]);
    if (s.email) items.push(["✉", `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a><small>E-mail</small>`]);
    if (s.address) items.push(["📍", `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}" target="_blank" rel="noopener">${esc(s.address)}</a><small>Adresă</small>`]);
    if (s.hours) items.push(["🕘", `<span>${esc(s.hours)}</span><small>Program</small>`]);
    if (s.facebook) items.push(["f", `<a href="${esc(s.facebook)}" target="_blank" rel="noopener">Facebook</a><small>Urmăriți-ne</small>`]);
    $("#contact-list").innerHTML = items.map(([i, h]) => `<li><span class="ic">${i}</span><div>${h}</div></li>`).join("");
    const ld = { "@context": "https://schema.org", "@type": "LocalBusiness", name: s.name, description: s.heroText, telephone: s.phone, address: s.address, url: location.href.split("#")[0] };
    let ldEl = $("#ld"); if (!ldEl) { ldEl = document.createElement("script"); ldEl.type = "application/ld+json"; ldEl.id = "ld"; document.head.appendChild(ldEl); }
    ldEl.textContent = JSON.stringify(ld);
  }

  function renderCats() {
    $("#cat-grid").innerHTML = data.categories.map(c => `<button class="cat${activeCat === c.id ? " on" : ""}" data-cat="${esc(c.id)}"><img src="${esc(c.image || "images/eggs-table.svg")}" alt="" loading="lazy"><span><strong>${esc(c.name)}</strong><small>${esc(c.description || "")}</small></span></button>`).join("");
    $("#chips").innerHTML = [{ id: "all", name: "Toate" }, ...data.categories].map(c => `<button class="chip${activeCat === c.id ? " on" : ""}" data-cat="${esc(c.id)}" role="tab">${esc(c.name)}</button>`).join("");
  }

  const stockBadge = p => p.stock === "epuizat" ? `<span class="badge out">Epuizat</span>` : p.stock === "la comandă" ? `<span class="badge order">La comandă</span>` : `<span class="badge">Disponibil</span>`;

  function renderGrid() {
    const q = query.trim().toLowerCase();
    const list = data.products
      .filter(p => !p.hidden)
      .filter(p => activeCat === "all" || p.categoryId === activeCat)
      .filter(p => !q || [p.name, p.breed, p.description, catName(p.categoryId)].join(" ").toLowerCase().includes(q))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    $("#empty").hidden = list.length > 0;
    $("#grid").innerHTML = list.map(p => {
      const out = p.stock === "epuizat";
      const reserve = p.stock === "la comandă";
      return `<article class="card product">
        <button class="product-img" data-open="${esc(p.id)}" aria-label="${esc(p.name)}"><img src="${esc((p.images || [])[0] || "images/eggs-table.svg")}" alt="${esc(p.name)}" loading="lazy">${stockBadge(p)}${p.featured ? `<span class="badge feat">Recomandat</span>` : ""}</button>
        <div class="product-body">
          <span class="cat-name">${esc(catName(p.categoryId))}</span>${postedHtml(p)}
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.description || "")}</p>
          <div class="price">${priceHtml(p)}</div>
          <div class="product-actions">
            ${out ? `<a class="btn btn-ghost btn-sm" href="${waLink(`Bună ziua, mă interesează „${p.name}”. Când va fi din nou disponibil?`)}" target="_blank" rel="noopener">Întreabă</a>` :
              `<button class="btn ${reserve ? "btn-accent" : "btn-primary"} btn-sm" data-add="${esc(p.id)}">${reserve ? "Rezervă" : "Adaugă în coș"}</button>`}
          </div>
        </div>
      </article>`;
    }).join("");
  }

  function openModal(id) {
    const p = data.products.find(x => x.id === id); if (!p) return;
    const imgs = (p.images && p.images.length ? p.images : ["images/eggs-table.svg"]);
    const out = p.stock === "epuizat";
    $("#modal-body").innerHTML = `<div class="pd">
      <div class="pd-gallery"><img id="pd-main" src="${esc(imgs[0])}" alt="${esc(p.name)}">${imgs.length > 1 ? `<div class="pd-thumbs">${imgs.map((src, i) => `<img src="${esc(src)}" data-src="${esc(src)}" class="${i ? "" : "on"}" alt="">`).join("")}</div>` : ""}</div>
      <div class="pd-info">
        <span class="cat-name muted">${esc(catName(p.categoryId))}</span>${postedHtml(p)}
        <h2>${esc(p.name)}</h2>
        <div class="pd-meta">${p.breed ? `<span>Rasa: ${esc(p.breed)}</span>` : ""}<span>${esc(p.stock || "disponibil")}</span></div>
        <div class="price">${priceHtml(p)}</div>
        <p>${esc(p.description || "")}</p>
        ${/^\d{6,25}$/.test(String(p.video || "")) ? `<div class="pd-video"><iframe src="https://www.tiktok.com/player/v1/${esc(p.video)}?rel=0&music_info=0&description=0" title="${esc(p.name)}" loading="lazy" allow="fullscreen" allowfullscreen></iframe></div>` : ""}
        ${out ? "" : `<button class="btn ${p.stock === "la comandă" ? "btn-accent" : "btn-primary"}" data-add="${esc(p.id)}">${p.stock === "la comandă" ? "Rezervă" : "Adaugă în coș"}</button>`}
        <a class="btn btn-ghost" target="_blank" rel="noopener" href="${waLink(`Bună ziua, mă interesează „${p.name}” (${priceText(p)}). `)}">Întreabă pe WhatsApp</a>
        <a class="btn btn-ghost" href="${telHref()}">Sună</a>
      </div></div>`;
    open("#modal");
  }

  function open(sel) { const el = $(sel); el.classList.add("open"); el.setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden"; }
  function close(el) { el.classList.remove("open"); el.setAttribute("aria-hidden", "true"); if (!$(".drawer.open,.modal.open")) document.body.style.overflow = ""; }

  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {} renderCart(); }
  function addToCart(id) {
    const p = data.products.find(x => x.id === id); if (!p) return;
    const it = cart.find(c => c.id === id);
    if (it) it.qty++; else cart.push({ id, qty: 1 });
    saveCart(); toast(`„${p.name}” a fost adăugat`);
  }
  function cartLines() { return cart.map(c => ({ ...c, p: data.products.find(x => x.id === c.id) })).filter(c => c.p); }
  function renderCart() {
    if (!data) return;
    const lines = cartLines();
    cart = lines.map(({ id, qty }) => ({ id, qty }));
    $("#cart-count").textContent = lines.reduce((a, c) => a + c.qty, 0);
    $("#cart-empty").hidden = lines.length > 0;
    $("#order-form").hidden = lines.length === 0;
    $("#cart-items").innerHTML = lines.map(({ p, qty }) => `<div class="cart-item"><img src="${esc((p.images || [])[0] || "")}" alt=""><div><strong>${esc(p.name)}</strong><small>${esc(priceText(p))}</small></div><div class="qty"><button data-dec="${esc(p.id)}" aria-label="Minus">−</button><span>${qty}</span><button data-inc="${esc(p.id)}" aria-label="Plus">+</button></div></div>`).join("");
    $("#cart-total").textContent = money(lines.reduce((a, c) => a + c.qty * Number(c.p.price || 0), 0));
    if (lines.some(l => l.p.stock === "la comandă")) $("#order-form [name=type]").value = "Rezervare";
  }

  function orderText(f) {
    const lines = cartLines();
    const total = lines.reduce((a, c) => a + c.qty * Number(c.p.price || 0), 0);
    return [
      `Bună ziua! ${f.type.value} de pe site-ul ${S().name}:`, "",
      ...lines.map(l => `• ${l.p.name} × ${l.qty} (${l.p.unit || "buc"}) = ${Number(l.p.price) > 0 ? money(l.qty * Number(l.p.price)) : "preț la cerere"}`), "",
      `Total estimat: ${money(total)}`,
      `Nume: ${f.name.value}`, `Telefon: ${f.phone.value}`,
      f.date.value ? `Data dorită: ${new Date(f.date.value).toLocaleDateString("ro-RO")}` : "",
      `Ridicare/livrare: ${f.delivery.value}`,
      f.notes.value ? `Observații: ${f.notes.value}` : ""
    ].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
  }

  function bind() {
    document.addEventListener("click", e => {
      const t = e.target.closest("[data-cat],[data-add],[data-open],[data-inc],[data-dec],[data-close],[data-src]");
      if (!t) return;
      if (t.dataset.cat) { activeCat = activeCat === t.dataset.cat && t.classList.contains("cat") ? "all" : t.dataset.cat; renderCats(); renderGrid(); if (t.classList.contains("cat")) $("#produse").scrollIntoView(); }
      else if (t.dataset.add) addToCart(t.dataset.add);
      else if (t.dataset.open) openModal(t.dataset.open);
      else if (t.dataset.inc) { cart.find(c => c.id === t.dataset.inc).qty++; saveCart(); }
      else if (t.dataset.dec) { const c = cart.find(c => c.id === t.dataset.dec); c.qty--; if (c.qty <= 0) cart = cart.filter(x => x !== c); saveCart(); }
      else if (t.dataset.src) { $("#pd-main").src = t.dataset.src; $$(".pd-thumbs img").forEach(i => i.classList.toggle("on", i === t)); }
      else if (t.hasAttribute("data-close")) close(t.closest(".drawer,.modal"));
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".drawer.open,.modal.open").forEach(close); });
    $("#cart-open").addEventListener("click", () => { close($("#modal")); open("#drawer"); });
    $("#search").addEventListener("input", e => { query = e.target.value; renderGrid(); });
    const nav = $("#nav"), mb = $("#menu-btn");
    mb.addEventListener("click", () => { const o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); });
    $$("#nav a").forEach(a => a.addEventListener("click", () => { nav.classList.remove("open"); mb.setAttribute("aria-expanded", false); }));
    $("#order-form").addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target, via = (e.submitter || {}).dataset?.via || "wa", text = orderText(f);
      if (via === "mail") location.href = mailLink(`${f.type.value} – ${f.name.value}`, text);
      else window.open(waLink(text), "_blank");
      toast("Comanda a fost pregătită pentru trimitere");
    });
    $("#contact-form").addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target, via = (e.submitter || {}).dataset?.via || "wa";
      const text = `Bună ziua! Mesaj de pe site-ul ${S().name}:\n\n${f.message.value}\n\nNume: ${f.name.value}\nTelefon: ${f.phone.value}`;
      if (via === "mail") location.href = mailLink(`Mesaj de la ${f.name.value}`, text);
      else window.open(waLink(text), "_blank");
    });
  }

  async function load() {
    bind();
    try {
      const r = await fetch(`data/site.json?v=${Date.now()}`, { cache: "no-store" });
      data = await r.json();
    } catch (err) {
      $("#grid").innerHTML = `<p class="empty">Nu am putut încărca produsele. Reîncărcați pagina.</p>`;
      return;
    }
    data.categories ||= []; data.products ||= []; data.settings ||= {};
    applyTheme(); renderStatic(); renderCats(); renderGrid(); renderCart();
  }
  load();
})();
