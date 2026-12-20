// Lógica partilhada (usada pelo build em Node). Funções puras sobre os dados de data.js.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PM = factory();
})(this, function () {
  let STORES = {};
  let svgN = 0;
  const PM = {};

  PM.init = (d) => { STORES = d.STORES; };
  PM.resetIds = () => { svgN = 0; };

  // Valor total = preço + portes (grátis acima do mínimo da loja, quando existe)
  PM.total = (o) => {
    if (typeof o.shipCost === "number") return { ship: o.shipCost, total: +(o.price + o.shipCost).toFixed(2) }; // custo vindo do feed
    const s = STORES[o.store];
    const ship = s.freeFrom > 0 && o.price >= s.freeFrom ? 0 : s.shipping;
    return { ship, total: +(o.price + ship).toFixed(2) };
  };
  PM.ranked = (p) => p.offers.map(o => ({ ...o, ...PM.total(o) })).sort((a, b) => (b.inStock - a.inStock) || (a.total - b.total));
  PM.best = (p) => PM.ranked(p).find(o => o.inStock) || null;

  PM.hue = (str) => { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  PM.phoneSvg = (p, standalone = false) => {
    const id = "ph" + (++svgN), h = PM.hue(p.brand + p.model), h2 = (h + 40) % 360;
    const lens = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0b0d14"/><circle cx="${cx}" cy="${cy}" r="${(r * .58).toFixed(2)}" fill="#1c2433"/><circle cx="${(cx - r * .22).toFixed(2)}" cy="${(cy - r * .22).toFixed(2)}" r="${(r * .16).toFixed(2)}" fill="#fff" opacity=".55"/>`;
    let cam;
    if (p.brand === "Apple") cam = `<rect x="29" y="17" width="38" height="38" rx="11" fill="#fff" opacity=".25"/>${lens(40, 28, 7)}${lens(56, 44, 7)}<circle cx="57" cy="28" r="3" fill="#fff" opacity=".6"/>`;
    else if (p.brand === "Samsung") cam = `${lens(37, 28, 7.5)}${lens(37, 50, 7.5)}${lens(37, 72, 7.5)}`;
    else if (p.brand === "Google") cam = `<rect x="23" y="38" width="74" height="26" fill="#0b0d14" opacity=".88"/>${lens(42, 51, 8.5)}${lens(66, 51, 8.5)}`;
    else cam = `<rect x="28" y="16" width="30" height="52" rx="15" fill="#0b0d14" opacity=".85"/>${lens(43, 32, 8)}${lens(43, 54, 8)}`;
    const ns = standalone ? ' xmlns="http://www.w3.org/2000/svg" width="480" height="800"' : ' class="phone-svg" width="96" height="160"';
    return `<svg viewBox="0 0 120 200"${ns} role="img" aria-label="${p.brand} ${p.model}">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 78% 64%)"/><stop offset="1" stop-color="hsl(${h2} 72% 40%)"/></linearGradient>
<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<rect x="21" y="6" width="78" height="188" rx="18" fill="#0d0f17"/>
<rect x="23" y="8" width="74" height="184" rx="16" fill="url(#${id})"/>
<rect x="23" y="8" width="74" height="184" rx="16" fill="url(#${id}s)"/>${cam}
<rect x="98.5" y="56" width="2.5" height="20" rx="1.2" fill="#0d0f17"/></svg>`;
  };

  // ---------- comparação ----------
  // score = valor numérico comparado (p.bestPrice é preenchido pelo build)
  PM.CRITERIA = [
    { key: "price",  label: "Preço (total)", low: true, score: p => p.bestPrice },
    { key: "perf",   label: "Desempenho",    score: p => p.perf },
    { key: "batt",   label: "Bateria",       score: p => p.battMah },
    { key: "screen", label: "Ecrã",          score: p => p.hz + p.inches * 10 },
    { key: "cam",    label: "Câmara",        score: p => p.mp },
    { key: "ram",    label: "RAM",           score: p => p.ram },
  ];
  PM.PRIORITIES = {
    equilibrado: { label: "Equilibrado", w: { price: .30, perf: .25, batt: .20, screen: .10, cam: .10, ram: .05 } },
    preco:       { label: "Preço",       w: { price: .60, perf: .15, batt: .10, screen: .05, cam: .05, ram: .05 } },
    desempenho:  { label: "Desempenho",  w: { price: .15, perf: .50, batt: .10, screen: .10, cam: .05, ram: .10 } },
    bateria:     { label: "Bateria",     w: { price: .15, perf: .15, batt: .50, screen: .10, cam: .05, ram: .05 } },
    camara:      { label: "Câmara",      w: { price: .15, perf: .15, batt: .10, screen: .10, cam: .45, ram: .05 } },
  };
  PM.rank = (phones, prio) => {
    const w = PM.PRIORITIES[prio].w;
    const best = Object.fromEntries(PM.CRITERIA.map(c => {
      const v = phones.map(c.score);
      return [c.key, c.low ? Math.min(...v) : Math.max(...v)];
    }));
    const rows = phones.map(p => {
      let s = 0; const wins = [];
      PM.CRITERIA.forEach(c => {
        const v = c.score(p);
        s += w[c.key] * (c.low ? best[c.key] / v : v / best[c.key]);
        if (v === best[c.key]) wins.push(c.label.toLowerCase());
      });
      return { p, score: Math.round(s * 100), wins };
    }).sort((a, b) => b.score - a.score);
    return { rows, best };
  };

  return PM;
});
