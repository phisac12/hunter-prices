// JavaScript leve: o conteúdo e os links já vêm no HTML (bom para SEO); isto só acrescenta interação.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const eur = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
  const eur0 = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const store = (k, v, area = "localStorage") => {
    try { if (v === undefined) return JSON.parse(window[area].getItem(k)); window[area].setItem(k, JSON.stringify(v)); } catch (e) {}
  };
  let tt;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2200);
  }
  const mk = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); kids.flat().forEach(k => k != null && k !== false && e.append(k)); return e; };

  // ---- tema e faixa do topo ----
  $("#themeBtn")?.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t; store("theme", t);
  });
  $("#stripX")?.addEventListener("click", () => $("#strip").remove());

  // ---- anúncios (placeholders; aqui entra a tag da rede) ----
  const AD = { skin: [160, 600], inline: [728, 90] };
  function adSlot(kind) {
    const [w, h] = AD[kind];
    const a = mk("aside", { className: `ad ad-${kind}`, ariaLabel: "Publicidade" },
      mk("span", { className: "ad-label", textContent: "Publicidade" }),
      mk("div", { className: "ad-box" }, mk("div", {}, `${w} × ${h}`, mk("small", { textContent: "espaço de anúncio" }))));
    a.dataset.slot = kind; return a;
  }
  ["l", "r"].forEach(s => { const a = adSlot("skin"); a.classList.add(s); document.body.append(a); });

  // ---- favoritos ----
  const favs = new Set(store("fav") || []);
  const syncFav = () => { $$("[data-fav]").forEach(b => b.classList.toggle("on", favs.has(b.dataset.fav))); const c = $("#favCount"); if (c) c.textContent = favs.size; };
  document.addEventListener("click", e => {
    const b = e.target.closest("button[data-fav]"); if (!b) return;
    const k = b.dataset.fav, on = !favs.has(k);
    on ? favs.add(k) : favs.delete(k); store("fav", [...favs]); syncFav();
    toast(on ? `${b.dataset.name} guardado nos favoritos` : "Removido dos favoritos");
    window.__apply?.();
  });
  syncFav();

  // ---- comparar (máx. 2; leva à página /comparar/a-vs-b/) ----
  let cmp = store("cmp", undefined, "sessionStorage") || [];
  const bar = mk("div", { id: "cmpbar", hidden: true }); document.body.append(bar);
  const pairHref = () => { const [a, b] = cmp.map(x => x.slug).sort(); return `/comparar/${a}-vs-${b}/`; };
  function renderBar() {
    store("cmp", cmp, "sessionStorage");
    $$("[data-cmp], .cmp-toggle").forEach(b => {
      const slug = b.dataset.cmp || b.closest(".cardwrap")?.dataset.slug, on = cmp.some(x => x.slug === slug);
      b.classList.toggle("on", on);
      const t = b.querySelector("span"); if (t) t.textContent = b.classList.contains("cmp-toggle") ? (on ? "✓ A comparar" : "+ Comparar") : (on ? "A comparar" : "Comparar");
    });
    bar.hidden = !cmp.length;
    if (!cmp.length) return;
    bar.replaceChildren(
      mk("span", { className: "bar-msg", textContent: cmp.length < 2 ? "Escolhe mais um telemóvel" : "Pronto para comparar" }),
      mk("div", { className: "bar-items" }, cmp.map(x => mk("span", { className: "bar-item" }, x.label,
        mk("button", { textContent: "×", ariaLabel: `Remover ${x.label}`, onclick: () => { cmp = cmp.filter(y => y.slug !== x.slug); renderBar(); } })))),
      cmp.length === 2 ? mk("a", { className: "go", href: pairHref(), textContent: "Comparar" }) : mk("button", { className: "go", disabled: true, textContent: "Comparar" }),
      mk("button", { className: "bar-clear", textContent: "Limpar", onclick: () => { cmp = []; renderBar(); } }));
  }
  function toggleCmp(slug, label) {
    if (cmp.some(x => x.slug === slug)) cmp = cmp.filter(x => x.slug !== slug);
    else if (cmp.length >= 2) { toast("Podes comparar 2 telemóveis de cada vez"); return; }
    else cmp.push({ slug, label });
    renderBar();
  }
  $$(".cardwrap").forEach(w => w.append(mk("button", { className: "cmp-toggle", title: "Adicionar à comparação",
    onclick: () => toggleCmp(w.dataset.slug, w.dataset.label) }, mk("span", { textContent: "+ Comparar" }))));
  $$("button[data-cmp]").forEach(b => b.addEventListener("click", () => toggleCmp(b.dataset.cmp, b.dataset.label)));
  renderBar();

  // ---- página inicial: filtros, pesquisa e ordenação sobre os cartões que já estão no HTML ----
  const grid = $("#grid[data-filter]");
  if (grid) {
    const cards = $$(".cardwrap", grid);
    const prices = cards.map(c => +c.dataset.price);
    const lo = Math.floor(Math.min(...prices) / 10) * 10, hi = Math.ceil(Math.max(...prices) / 10) * 10;
    const st = { q: "", brand: "Todas", max: hi, sort: "price-asc", fav: location.search.includes("favoritos") };
    const range = $("#max");
    const setRange = v => { st.max = +v; range.value = v; range.style.setProperty("--pct", ((v - lo) / (hi - lo) * 100) + "%"); $("#maxLabel").textContent = eur0.format(v); };
    const ad = adSlot("inline");
    const sorters = {
      "price-asc": (a, b) => a.dataset.price - b.dataset.price, "price-desc": (a, b) => b.dataset.price - a.dataset.price,
      "deal": (a, b) => a.dataset.deal - b.dataset.deal, "name": (a, b) => a.dataset.name.localeCompare(b.dataset.name, "pt"),
      "offers": (a, b) => b.dataset.stores - a.dataset.stores,
    };
    function apply() {
      const q = st.q.trim().toLowerCase();
      const vis = cards.filter(c => (st.brand === "Todas" || c.dataset.brand === st.brand) && +c.dataset.price <= st.max
        && (!st.fav || favs.has(c.dataset.ean)) && (!q || c.dataset.name.includes(q) || c.dataset.brand.toLowerCase().includes(q))).sort(sorters[st.sort]);
      cards.forEach(c => c.hidden = !vis.includes(c));
      ad.remove(); vis.forEach(c => grid.append(c)); cards.filter(c => c.hidden).forEach(c => grid.append(c));
      const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
      if (vis.length > cols * 2) vis[cols * 2 - 1].after(ad);
      $("#count").innerHTML = `<b>${vis.length}</b> telemóve${vis.length === 1 ? "l" : "is"}${st.brand !== "Todas" ? " · " + st.brand : ""}${st.fav ? " · favoritos" : ""}`;
      $("#empty").hidden = vis.length > 0; grid.hidden = vis.length === 0;
      $("#favBtn").classList.toggle("on", st.fav);
    }
    window.__apply = apply;
    const reset = () => { Object.assign(st, { q: "", brand: "Todas", fav: false }); $("#q").value = ""; setRange(hi); $$("#brands .chip").forEach(c => c.classList.toggle("on", c.dataset.brand === "Todas")); apply(); };
    $("#q").addEventListener("input", e => { st.q = e.target.value; apply(); });
    $("#sort").addEventListener("change", e => { st.sort = e.target.value; apply(); });
    range.addEventListener("input", e => { setRange(e.target.value); apply(); });
    $("#reset").addEventListener("click", reset);
    $$("#brands .chip").forEach(c => c.addEventListener("click", e => { e.preventDefault(); st.brand = c.dataset.brand; $$("#brands .chip").forEach(x => x.classList.toggle("on", x === c)); apply(); }));
    $$(".quick a[data-q]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); $("#q").value = a.dataset.q; st.q = a.dataset.q; apply(); $("#telemoveis").scrollIntoView({ behavior: "smooth" }); }));
    $("#favBtn").addEventListener("click", e => { e.preventDefault(); st.fav = !st.fav; apply(); if (st.fav && !favs.size) toast("Toca no coração de um telemóvel para o guardares"); });
    document.addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("#q").focus(); } });
    new IntersectionObserver(([en]) => $("#toolbar").classList.toggle("stuck", !en.isIntersecting), { rootMargin: "-65px 0px 0px 0px" }).observe($(".hero"));
    let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(apply, 200); });
    setRange(hi); apply();
  }

  // ---- página do telemóvel: filtros das ofertas e alerta de preço ----
  const chips = $$(".ochips .chip[data-f]");
  if (chips.length) {
    const on = {};
    const apply = () => {
      let any = 0;
      $$(".o-sec").forEach(sec => {
        let n = 0;
        $$(".offer", sec).forEach(o => { const ok = chips.every(c => !on[c.dataset.f] || o.dataset[c.dataset.f] === "1"); o.hidden = !ok; if (ok) n++; });
        sec.hidden = n === 0; any += n;
      });
      $("#oEmpty").hidden = any > 0;
    };
    chips.forEach(c => c.addEventListener("click", () => { on[c.dataset.f] = !on[c.dataset.f]; c.classList.toggle("on", on[c.dataset.f]); apply(); }));
  }
  const alertBtn = $("#alertBtn");
  if (alertBtn) {
    const alerts = new Set(store("alerts") || []), id = alertBtn.dataset.ean, lab = $("span", alertBtn);
    const sync = () => { const on = alerts.has(id); alertBtn.classList.toggle("on", on); lab.textContent = on ? "Alerta de preço ativo" : "Avisar-me quando baixar"; };
    alertBtn.addEventListener("click", () => {
      const on = !alerts.has(id); on ? alerts.add(id) : alerts.delete(id); store("alerts", [...alerts]); sync();
      toast(on ? `Vamos avisar-te quando baixar de ${eur.format(+alertBtn.dataset.price)} (demo)` : "Alerta removido");
    });
    sync();
  }

  // ---- gráfico de preços com tooltip ----
  $$(".chart[data-v]").forEach(ch => {
    const v = JSON.parse(ch.dataset.v), months = JSON.parse(ch.dataset.m);
    const W = 520, H = 160, px = 8, pt = 16, pb = 26, min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
    const x = i => px + i * (W - 2 * px) / (v.length - 1), y = val => pt + (1 - (val - min) / span) * (H - pt - pb);
    const svg = $("svg", ch), dot = $(".d", ch), guide = $(".g", ch), tip = $(".tip", ch);
    const reset = () => { guide.setAttribute("opacity", "0"); dot.setAttribute("cx", x(v.length - 1)); dot.setAttribute("cy", y(v.at(-1))); };
    ch.addEventListener("pointermove", e => {
      const r = svg.getBoundingClientRect(), wr = ch.getBoundingClientRect();
      const i = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (v.length - 1));
      dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(v[i]));
      guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.setAttribute("opacity", ".5");
      tip.textContent = `${months[i]}: ${eur.format(v[i])}`; tip.style.left = (r.left - wr.left + x(i) / W * r.width) + "px"; ch.classList.add("touch");
    });
    ch.addEventListener("pointerleave", () => { ch.classList.remove("touch"); reset(); });
  });

  // ---- página de comparação: prioridade ----
  $$(".seg-btn[data-prio]").forEach(b => b.addEventListener("click", () => {
    $$(".seg-btn[data-prio]").forEach(x => x.classList.toggle("on", x === b));
    $$(".prio-panel").forEach(p => p.hidden = p.dataset.prio !== b.dataset.prio);
  }));
})();
