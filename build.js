// Gera o site estático em dist/ a partir de data.js.
//   node build.js                       -> modo demo (noindex + robots a bloquear)
//   SITE_URL=https://teudominio.pt INDEX=1 node build.js   -> produção (indexável)
const fs = require("fs"), path = require("path"), vm = require("vm");
const PM = require("./lib.js");

const ROOT = __dirname, OUT = path.join(ROOT, process.env.OUT_DIR || "dist");
const SITE = (process.env.SITE_URL || "https://www.exemplo.pt").replace(/\/$/, "");
const INDEXABLE = process.env.INDEX === "1";
// Nome e dados do responsável: site.config.json
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8"));
// Dados do responsável: variáveis de ambiente têm prioridade sobre o site.config.json (assim não ficam num repositório público).
//   OWNER_NAME, OWNER_NIF, OWNER_ADDRESS, OWNER_EMAIL
for (const [k, env] of [["name", "OWNER_NAME"], ["nif", "OWNER_NIF"], ["address", "OWNER_ADDRESS"], ["email", "OWNER_EMAIL"]]) {
  if (process.env[env] && process.env[env].trim()) CFG.owner[k] = process.env[env].trim();
}
// Firebase Analytics: só ativo se FIREBASE_CONFIG (JSON da app web do Firebase) estiver definido. Estes valores são públicos por desenho,
// mas ficam fora do repositório para o site de demonstração não enviar estatísticas.
let FB = null;
if (process.env.FIREBASE_CONFIG && process.env.FIREBASE_CONFIG.trim()) {
  // Aceita JSON ou o trecho "const firebaseConfig = { apiKey: "...", ... };" copiado do console do Firebase.
  const raw = process.env.FIREBASE_CONFIG;
  try { FB = JSON.parse(raw); } catch (e) {
    FB = {}; for (const m of raw.matchAll(/["']?(\w+)["']?\s*:\s*["']([^"']*)["']/g)) FB[m[1]] = m[2];
    if (!Object.keys(FB).length) throw new Error("FIREBASE_CONFIG não é JSON nem o trecho firebaseConfig do Firebase.");
  }
  const miss = ["apiKey", "projectId", "appId", "measurementId"].filter(k => !FB[k]);
  if (miss.length) throw new Error("FIREBASE_CONFIG incompleto, faltam: " + miss.join(", "));
}
const ANALYTICS = !!FB;
const [LOGO_A, LOGO_B] = CFG.brandParts;
const BRAND = CFG.brandName;
const FEAT = CFG.features || {};
if (process.env.INDEX === "1" && FEAT.priceAlerts) throw new Error("INDEX=1 recusado: features.priceAlerts=true em site.config.json, mas os alertas ainda não têm backend (só guardam no browser). Põe false ou liga um serviço de email antes de publicar.");
const TODAY = new Date().toISOString().slice(0, 10);

// Dados: data/data.json (gerado pelo ingest.js, REAIS) ou, se não existir, data.js (DEMONSTRAÇÃO).
const DATA_JSON = path.join(ROOT, process.env.DATA_FILE || "data/data.json");
let STORES, PHONES, AFFILIATE_IDS, DEMO, UPDATED;
if (fs.existsSync(DATA_JSON)) {
  const d = JSON.parse(fs.readFileSync(DATA_JSON, "utf8"));
  ({ stores: STORES, phones: PHONES } = d); AFFILIATE_IDS = d.affiliateIds || { default: "" };
  DEMO = false; UPDATED = (d.updated || TODAY).slice(0, 10);
} else {
  ({ STORES, PHONES, AFFILIATE_IDS } = vm.runInNewContext(
    fs.readFileSync(path.join(ROOT, "data.js"), "utf8") + "\n({ STORES, PHONES, AFFILIATE_IDS })", {}));
  DEMO = true; UPDATED = TODAY;
}
if (DEMO && INDEXABLE) throw new Error("INDEX=1 recusado: estás a usar dados de DEMONSTRAÇÃO (data.js). Corre primeiro o ingest.js para gerar data/data.json.");
PM.init({ STORES });

// ---------- utilitários ----------
const nf = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const nf0 = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur = n => nf.format(n), eur0 = n => nf0.format(n);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugify = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const json = o => JSON.stringify(o).replace(/</g, "\\u003c");
const trunc = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
const pct = n => Math.abs(Math.round(n));
const COLORS = { worten: "#e4002b", fnac: "#d99100", mediamarkt: "#df0000", pcdiga: "#f26522", amazon: "#232f3e", radiopopular: "#0b5fb0" };
const aff = id => { const s = STORES[id]; return s.aff.replace("{url}", s.url).replace("{id}", AFFILIATE_IDS[id] || AFFILIATE_IDS.default); };
const urls = [];
function write(rel, content, sitemap = false, prio = "0.5") {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  if (sitemap) urls.push({ loc: "/" + rel.replace(/index\.html$/, ""), prio });
}

// ---------- dados derivados ----------
PHONES.forEach(p => {
  p.name = p.name || `${p.brand} ${p.model} ${p.storage}`;
  p.slug = slugify(`${p.brand} ${p.model} ${p.storage}`);
  p.url = `/telemoveis/${p.slug}/`;
  p.ranked = PM.ranked(p);
  p.best = p.ranked.find(o => o.inStock);
  p.bestPrice = p.best.total;
  const inStock = p.ranked.filter(o => o.inStock);
  p.nStores = inStock.length;
  p.maxTotal = inStock[inStock.length - 1].total;
  const h = p.history && p.history.length ? p.history : [p.best.price];
  p.history = h;
  p.hasHist = h.length >= 5; // com poucos pontos o histórico não é fiável
  p.hMin = Math.min(...h); p.hMax = Math.max(...h);
  p.hAvg = h.reduce((a, b) => a + b, 0) / h.length;
  p.deal = p.hasHist ? (p.best.price / p.hAvg - 1) * 100 : 0;
  p.atLow = p.hasHist && p.best.price <= p.hMin;
  p.histSpan = p.historyDates ? `${Math.max(1, Math.round((Date.parse(p.historyDates.at(-1)) - Date.parse(p.historyDates[0])) / 864e5))} dias` : `${h.length} meses`;
  p.brandSlug = slugify(p.brand);
});
const byPrice = [...PHONES].sort((a, b) => a.bestPrice - b.bestPrice);
const BRANDS = [...new Set(PHONES.map(p => p.brand))];
const bySlug = Object.fromEntries(PHONES.map(p => [p.slug, p]));
const pairSlug = (a, b) => { const [x, y] = [a.slug, b.slug].sort(); return `${x}-vs-${y}`; };
const pairUrl = (a, b) => `/comparar/${pairSlug(a, b)}/`;
const tier = p => p.perf >= 80 ? "topo de gama" : p.perf >= 60 ? "gama média-alta" : "gama média";

// ---------- peças de HTML ----------
const ICON = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-8-4.9-8-11A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.5c0 6.1-8 11-8 11z"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  mark: '<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>',
};
const art = (p, cls = "") => `<div class="art ${cls}" style="--h:${PM.hue(p.brand + p.model)}">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" width="180" height="180" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : PM.phoneSvg(p)}</div>`;

function dealTag(p) {
  if (!p.hasHist) return "";
  if (p.atLow) return '<span class="tag good">★ Mínimo histórico</span>';
  if (p.deal <= -3) return `<span class="tag good">↓ ${pct(p.deal)}% abaixo da média</span>`;
  if (p.deal >= 3) return `<span class="tag warn">↑ ${pct(p.deal)}% acima da média</span>`;
  return '<span class="tag">Preço normal</span>';
}

function card(p, i = 0) {
  return `<div class="cardwrap" style="--i:${Math.min(i, 12)}" data-slug="${p.slug}" data-brand="${esc(p.brand)}" data-price="${p.bestPrice}" data-name="${esc(p.name.toLowerCase())}" data-label="${esc(p.brand + " " + p.model)}" data-stores="${p.nStores}" data-deal="${p.deal.toFixed(1)}" data-ean="${p.ean}">
<a class="card" href="${p.url}" title="${esc(p.name)}: preço mais baixo e comparação">
${art(p)}
<div class="card-body"><div class="brand">${esc(p.brand)}</div>
<h3>${esc(p.model)} · ${esc(p.storage)}</h3>
<div class="specs"><span class="spec">${p.ram} GB RAM</span><span class="spec">${p.battMah} mAh</span><span class="spec">${p.hz} Hz</span></div>
<div class="price-row"><div><small>desde</small><div class="price">${eur(p.bestPrice)}</div></div><div class="stores">${p.nStores} lojas</div></div>
${dealTag(p)}</div></a>
<button class="heart" data-fav="${p.ean}" data-name="${esc(p.model)}" aria-label="Guardar ${esc(p.model)} nos favoritos">${ICON.heart}</button></div>`;
}

const STRIP = !FEAT.priceAlerts ? "" : `<div class="strip" id="strip"><span>🔔 Alertas de preço grátis: abre um telemóvel e escolhe <b>“Avisar-me quando baixar”</b>.</span><button id="stripX" aria-label="Fechar aviso">×</button></div>`;
const HEADER = `<header class="nav"><div class="wrap nav-in">
<a class="logo" href="/"><span class="logo-mark"><svg class="mk" viewBox="19 17 92 92" aria-hidden="true"><circle cx="70" cy="58" r="34" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/><line x1="45" y1="83" x2="26" y2="102" stroke="#fff" stroke-width="11" stroke-linecap="round"/><path d="M51 46 L65 60 L72 53 L83 64" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><polygon points="89,70 72,68 87,53" fill="#fff"/></svg></span><span>${LOGO_A} <b>${LOGO_B}</b></span></a>
<nav class="nav-links" aria-label="Principal"><a href="/#telemoveis">Telemóveis</a><a href="/comparar/">Comparar</a></nav>
<div class="nav-actions">${DEMO ? '<span class="pill-demo">Dados de demonstração</span>' : ""}
<a class="icon-btn" id="favBtn" href="/?favoritos" aria-label="Ver favoritos">${ICON.heart}<span id="favCount">0</span></a>
<button class="icon-btn" id="themeBtn" aria-label="Alternar tema claro/escuro"><svg class="moon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
</div></div></header>`;

const popularPairs = (() => {
  const out = [];
  for (let i = 0; i < byPrice.length - 1 && out.length < 6; i++) out.push([byPrice[i], byPrice[i + 1]]);
  return out;
})();
const LEGAL_LINKS = [["Sobre nós", "/sobre/"], ["Aviso de afiliação", "/aviso-afiliacao/"], ["Privacidade", "/privacidade/"], ["Cookies", "/cookies/"], ["Termos de utilização", "/termos/"], ["Contacto", "/contacto/"]];
const FOOTER = `<footer><div class="wrap foot">
<div><div class="foot-h">Marcas</div>${BRANDS.map(b => `<a href="/marcas/${slugify(b)}/">Telemóveis ${esc(b)}</a>`).join("")}</div>
<div><div class="foot-h">Comparações populares</div>${popularPairs.map(([a, b]) => `<a href="${pairUrl(a, b)}">${esc(a.model)} vs ${esc(b.model)}</a>`).join("")}<a href="/comparar/">Ver todas as comparações</a></div>
<div><div class="foot-h">Informação</div>${LEGAL_LINKS.map(([n, u]) => `<a href="${u}">${n}</a>`).join("")}${ANALYTICS ? `<a href="#" id="consentBtn" onclick="return false">Gerir cookies</a>` : ""}</div>
<div class="foot-note"><div class="foot-h">${BRAND}</div>Alguns links são de afiliado: se comprares através deles podemos receber uma comissão, sem custo adicional para ti. A ordenação é sempre feita pelo preço total, nunca pela comissão.${DEMO ? " Os dados desta página são de demonstração." : ""}</div>
</div></footer>`;

function layout({ title, desc, path: p, body, ld = [], bodyClass = "" }) {
  const url = SITE + p;
  const robots = INDEXABLE ? "index, follow, max-image-preview:large" : "noindex, nofollow";
  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${robots}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${BRAND}"><meta property="og:locale" content="pt_PT">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${BRAND}: comparador de preços de telemóveis em Portugal">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${SITE}/og-image.png">
<meta name="theme-color" content="#5b5cf0">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script>(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}if(t)t=JSON.parse(t);if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()</script>
<link rel="stylesheet" href="/style.css">
${ld.map(o => `<script type="application/ld+json">${json(o)}</script>`).join("\n")}
</head>
<body class="${bodyClass}">
${STRIP}
${HEADER}
${body}
${FOOTER}
<div id="toast" role="status"></div>
<script src="/site.js" defer></script>
${ANALYTICS ? `<script>window.__FB=${JSON.stringify(FB)}</script>\n<script src="/analytics.js" defer></script>` : ""}
</body>
</html>`;
}

const crumbsLd = items => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + p })) });
const crumbsHtml = items => `<nav class="crumbs" aria-label="Breadcrumb">${items.map(([n, p], i) =>
  i === items.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${p}">${esc(n)}</a>`).join(" › ")}</nav>`;

// ---------- gráfico estático ----------
function chartHtml(p) {
  const W = 520, H = 160, px = 8, pt = 16, pb = 26, v = p.history;
  const min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
  const x = i => px + i * (W - 2 * px) / (v.length - 1), y = val => pt + (1 - (val - min) / span) * (H - pt - pb);
  const months = v.map((_, i) => { if (p.historyDates) return new Date(p.historyDates[i]).toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", ""); const d = new Date(); d.setMonth(d.getMonth() - (v.length - 1 - i)); return d.toLocaleDateString("pt-PT", { month: "short" }).replace(".", ""); });
  const line = v.map((val, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(val).toFixed(1)}`).join(" ");
  const area = `${line} L${x(v.length - 1)} ${H - pb} L${x(0)} ${H - pb} Z`;
  return `<div class="chart" data-v='${json(v)}' data-m='${json(months)}'><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Evolução do preço de ${esc(p.name)} no período de ${p.histSpan}">
<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".32"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
<path d="${area}" fill="url(#cg)"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<line class="g" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="var(--muted)" stroke-dasharray="3 4" opacity="0"/>
<circle class="d" r="6" fill="var(--surface)" stroke="var(--accent)" stroke-width="3" cx="${x(v.length - 1)}" cy="${y(v.at(-1))}"/>
${months.map((m, i) => i % Math.ceil(v.length / 6) === 0 || i === v.length - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="12" fill="var(--muted)">${m}</text>` : "").join("")}
</svg><div class="tip"></div></div>`;
}

function offerRow(p, o, isBest) {
  const s = STORES[o.store];
  const badges = o.inStock ? `<div class="o-badges">${o.fast ? '<span class="bdg">⚡ Entrega rápida</span>' : ""}${o.ship === 0 ? '<span class="bdg">Envio grátis</span>' : ""}${o.inst ? '<span class="bdg">3x sem juros</span>' : ""}</div>` : "";
  return `<div class="offer${isBest ? " best" : ""}${o.inStock ? "" : " out"}" data-free="${o.inStock && o.ship === 0 ? 1 : 0}" data-inst="${o.inStock && o.inst ? 1 : 0}">
<div class="avatar" style="background:${COLORS[o.store] || "#555"}">${esc(s.name[0])}</div>
<div class="o-info"><div class="o-name">${esc(s.name)}${isBest ? "<em>Melhor oferta</em>" : ""}</div><div class="o-title">${esc(p.name)}</div>${badges}<div class="o-sub">${o.inStock ? (o.days ? `Entrega em ${o.days}–${o.days + 1} dias úteis` : "Em stock") : "Sem stock de momento"}</div></div>
<div class="o-price">${eur(o.total)}<small>${o.inStock ? (o.ship ? `Envio + ${eur(o.ship)}` : "Envio grátis") : ""}</small></div>
${o.inStock ? `<a class="btn" href="${esc(o.url || aff(o.store))}" target="_blank" rel="sponsored noopener noreferrer">Ver na loja ↗</a>` : '<span class="btn off">Esgotado</span>'}</div>`;
}

// ---------- texto gerado ----------
function intro(p) {
  const dir = p.atLow ? "no seu mínimo dos últimos meses" : p.deal <= -3 ? `${pct(p.deal)}% abaixo da média dos últimos meses` : p.deal >= 3 ? `${pct(p.deal)}% acima da média dos últimos meses` : "em linha com a média dos últimos meses";
  return `O ${p.name} está disponível em ${p.nStores} lojas portuguesas, com preços totais (portes incluídos) entre ${eur(p.bestPrice)} e ${eur(p.maxTotal)}. O preço mais baixo neste momento é ${eur(p.best.total)} na ${STORES[p.best.store].name}${p.hasHist ? ", " + dir : ""}. É um telemóvel de ${tier(p)} com ecrã ${p.screen} de ${p.hz} Hz, bateria de ${p.battMah} mAh, câmara principal de ${p.mp} MP e ${p.ram} GB de RAM.`;
}
function faqs(p) {
  const second = p.ranked.filter(o => o.inStock)[1];
  return [
    [`Qual é o preço mais baixo do ${p.name} em Portugal?`, `Neste momento o preço total mais baixo do ${p.name} é ${eur(p.bestPrice)} (portes incluídos), na ${STORES[p.best.store].name}. Poupas até ${eur(p.maxTotal - p.bestPrice)} face à loja mais cara.`],
    [`Onde comprar o ${p.name} mais barato?`, `A ${STORES[p.best.store].name} tem a melhor oferta` + (second ? `, seguida da ${STORES[second.store].name} por ${eur(second.total)}.` : ".") + " Comparamos o valor final, com portes."],
    [`Vale a pena comprar o ${p.name} agora?`, !p.hasHist ? `Ainda estamos a recolher o histórico de preços deste produto. ${FEAT.priceAlerts ? "Podes ativar um alerta de preço e " : "Podes "}comparar as ${p.nStores} ofertas atuais.` : p.atLow ? `Sim, se precisas dele: o preço atual está no mínimo dos últimos ${p.histSpan} (${eur(p.hMin)}).` : `O preço atual está ${p.deal <= 0 ? "abaixo" : "acima"} da média dos últimos ${p.histSpan} (${eur(p.hAvg)}). O mínimo foi ${eur(p.hMin)}.${FEAT.priceAlerts ? " Podes ativar um alerta de preço para comprares na melhor altura." : ""}`],
    [`Que características tem o ${p.model}?`, `Ecrã ${p.screen} com ${p.hz} Hz, bateria de ${p.battMah} mAh, câmara principal de ${p.mp} MP, ${p.ram} GB de RAM e ${p.storage} de armazenamento.`],
  ];
}

// ---------- página: telemóvel ----------
function productPage(p) {
  const inStock = p.ranked.filter(o => o.inStock), out = p.ranked.filter(o => !o.inStock);
  const top = inStock.slice(0, 3), rest = [...inStock.slice(3), ...out];
  const saving = p.maxTotal - p.bestPrice;
  const nearest = byPrice.filter(x => x !== p).sort((a, b) => Math.abs(a.bestPrice - p.bestPrice) - Math.abs(b.bestPrice - p.bestPrice)).slice(0, 4);
  const faq = faqs(p);
  const title = trunc(`${p.name} — desde ${eur(p.bestPrice)} | ${BRAND}`, 62);
  const desc = trunc(`Preço do ${p.name} em ${p.nStores} lojas portuguesas: desde ${eur(p.bestPrice)} (portes incluídos). Histórico de preços, especificações e comparação.`, 158);
  const ld = [
    crumbsLd([["Início", "/"], [p.brand, `/marcas/${p.brandSlug}/`], [p.name, p.url]]),
    { "@context": "https://schema.org", "@type": "Product", name: p.name, description: desc, sku: p.ean, gtin13: p.ean,
      brand: { "@type": "Brand", name: p.brand }, image: p.image || `${SITE}/img/${p.slug}.svg`,
      offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: Math.min(...inStock.map(o => o.price)), highPrice: Math.max(...inStock.map(o => o.price)), offerCount: inStock.length,
        offers: inStock.map(o => ({ "@type": "Offer", price: o.price, priceCurrency: "EUR", availability: "https://schema.org/InStock", url: o.url || aff(o.store), seller: { "@type": "Organization", name: STORES[o.store].name } })) } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  const body = `<main class="wrap page">
${crumbsHtml([["Início", "/"], [p.brand, `/marcas/${p.brandSlug}/`], [p.name, p.url]])}
<div class="pdp">
<aside class="side">${art(p)}
<div class="brand" style="margin-top:16px">${esc(p.brand)}</div>
<p class="h2like">${esc(p.model)} ${esc(p.storage)}</p>
<div class="spec-list">${[["Ecrã", p.screen], ["Taxa de atualização", `${p.hz} Hz`], ["Bateria", `${p.battMah} mAh`], ["Câmara", `${p.mp} MP`], ["RAM", `${p.ram} GB`], ["Armazenamento", p.storage], ["EAN", p.ean]].map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>
<div class="side-actions">
<button class="icon-btn" data-fav="${p.ean}" data-name="${esc(p.model)}">${ICON.heart}<span>Favorito</span></button>
<button class="icon-btn" data-cmp="${p.slug}" data-label="${esc(p.brand + " " + p.model)}"><span>Comparar</span></button>
${FEAT.priceAlerts ? `<button class="icon-btn wide" id="alertBtn" data-ean="${p.ean}" data-price="${p.bestPrice}">${ICON.bell}<span>Avisar-me quando baixar</span></button>` : ""}
</div></aside>
<div class="main">
<h1>${esc(p.name)}</h1>
<p class="lead">${esc(intro(p))}</p>
<div class="from-big">${eur(p.bestPrice)}</div>
${saving > 0.5 ? `<span class="save">Poupas até ${eur(saving)} face à loja mais cara</span>` : ""}
<h2>Onde comprar o ${esc(p.model)} (${inStock.length} ofertas)</h2>
<div class="ochips"><button class="chip" data-f="free">Envio grátis</button><button class="chip" data-f="inst">Pagamento em 3x</button><span class="sortnote">Ordenado por preço final</span></div>
<div class="offers">
<div class="o-sec"><h3>Destaques</h3>${top.map((o, i) => offerRow(p, o, i === 0)).join("")}</div>
${rest.length ? `<div class="o-sec"><h3 class="sub">Outras ofertas (${rest.length})</h3>${rest.map(o => offerRow(p, o, false)).join("")}</div>` : ""}
<div class="o-empty" id="oEmpty" hidden>Nenhuma oferta com estes filtros.</div>
</div>
${p.hasHist ? `<h2>Histórico de preço</h2>
<details class="acc" open><summary>Últimos ${p.histSpan}</summary>${chartHtml(p)}
<p class="hist-note">Mínimo ${eur(p.hMin)} · média ${eur(p.hAvg)} · máximo ${eur(p.hMax)}. Preço atual: ${eur(p.best.price)}.</p></details>` : `<h2>Histórico de preço</h2><p class="hist-note">Ainda estamos a recolher o histórico de preços deste produto.</p>`}
<h2>Perguntas frequentes</h2>
<div class="faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
<h2>Comparar o ${esc(p.model)} com outros</h2>
<div class="rel-links">${nearest.slice(0, 3).map(o => `<a class="chip" href="${pairUrl(p, o)}">${esc(p.model)} vs ${esc(o.model)}</a>`).join("")}</div>
<h2>Telemóveis semelhantes</h2>
<div class="grid mini">${nearest.map((o, i) => card(o, i)).join("")}</div>
<p class="disclosure">${DEMO ? "Preços de demonstração, atualizados" : "Preços atualizados"} em ${UPDATED}. Os botões “Ver na loja” são links patrocinados e podem gerar comissão para este site, sem custo extra para ti.</p>
</div></div></main>`;
  write(`telemoveis/${p.slug}/index.html`, layout({ title, desc, path: p.url, body, ld, bodyClass: "pdp-page" }), true, "0.8");
}

// ---------- página: comparação ----------
const critLine = (c, a, b) => {
  const va = c.score(a), vb = c.score(b);
  if (va === vb) return `${c.label}: empate entre o ${a.model} e o ${b.model}.`;
  const w = (c.low ? va < vb : va > vb) ? a : b, l = w === a ? b : a;
  const show = { price: p => eur(p.bestPrice), perf: p => `${p.perf}/100`, batt: p => `${p.battMah} mAh`, screen: p => `${p.hz} Hz, ${p.inches}"`, cam: p => `${p.mp} MP`, ram: p => `${p.ram} GB` }[c.key];
  const verb = { price: "é mais barato", perf: "tem melhor desempenho", batt: "tem mais bateria", screen: "tem o melhor ecrã", cam: "tem a câmara principal com mais resolução", ram: "tem mais RAM" }[c.key];
  return `${c.label}: o ${w.model} ${verb} (${show(w)} contra ${show(l)} do ${l.model}).`;
};

function comparePage(a, b) {
  const pair = [a, b];
  const slug = pairSlug(a, b), url = `/comparar/${slug}/`;
  const eq = PM.rank(pair, "equilibrado");
  const order = eq.rows.map(r => r.p);
  const win = eq.rows[0];
  const title = trunc(`${a.model} vs ${b.model}: qual é o melhor? Comparação e preços`, 62);
  const desc = trunc(`${a.name} vs ${b.name}: comparação lado a lado de preço, desempenho, bateria, ecrã e câmara, com o vencedor e onde comprar mais barato.`, 158);

  const panel = prio => {
    const r = PM.rank(pair, prio), w = r.rows[0], gap = w.score - r.rows[1].score;
    return `<div class="prio-panel" data-prio="${prio}"${prio === "equilibrado" ? "" : " hidden"}>
<div class="verdict">${art(w.p)}<div class="v-main"><div class="v-label">${gap === 0 ? "Empate técnico" : "🏆 Vencedor"}${prio === "equilibrado" ? "" : ` · prioridade ${PM.PRIORITIES[prio].label.toLowerCase()}`}</div>
<div class="v-name">${esc(w.p.brand)} ${esc(w.p.model)}</div>
<div class="v-why">${w.wins.length ? `Melhor em ${w.wins.length} de ${PM.CRITERIA.length} categorias: ${w.wins.join(", ")}.` : "Vence pelo equilíbrio geral."}</div></div>
<div class="v-score"><b>${w.score}</b><small>pontos</small></div><a class="btn" href="${w.p.url}">Onde comprar</a></div>
<div class="bars">${r.rows.map((x, i) => `<div class="bar-row"><span>${esc(x.p.model)}</span><div class="track"><div class="fill${i === 0 ? " first" : ""}" style="width:${x.score}%"></div></div><b>${x.score}</b></div>`).join("")}</div></div>`;
  };

  const summary = Object.keys(PM.PRIORITIES).map(k => { const w = PM.rank(pair, k).rows[0]; return `<tr><td>${PM.PRIORITIES[k].label}</td><td>${esc(w.p.brand)} ${esc(w.p.model)}</td></tr>`; }).join("");
  const table = `<div class="tbl-wrap"><table class="cmp-table"><thead><tr><th></th>${order.map((p, i) => `<th>${i === 0 ? '<div class="crown">Vencedor</div>' : ""}${art(p)}<a href="${p.url}">${esc(p.model)}</a><small>${esc(p.brand)} · ${esc(p.storage)}</small></th>`).join("")}</tr></thead><tbody>
${PM.CRITERIA.map(c => {
    const best = c.low ? Math.min(...order.map(c.score)) : Math.max(...order.map(c.score));
    const show = { price: p => eur(p.bestPrice), perf: p => `${p.perf}/100`, batt: p => `${p.battMah} mAh`, screen: p => `${p.inches}" · ${p.hz} Hz`, cam: p => `${p.mp} MP`, ram: p => `${p.ram} GB` }[c.key];
    return `<tr><td>${c.label}</td>${order.map(p => { const is = c.score(p) === best; return `<td class="${is ? "win" : ""}">${show(p)}${is ? " ✓" : ""}</td>`; }).join("")}</tr>`;
  }).join("")}</tbody></table></div>`;

  const ld = [crumbsLd([["Início", "/"], ["Comparar", "/comparar/"], [`${a.model} vs ${b.model}`, url]]),
    { "@context": "https://schema.org", "@type": "Article", headline: `${a.name} vs ${b.name}`, description: desc, dateModified: TODAY, inLanguage: "pt-PT", mainEntityOfPage: SITE + url, publisher: { "@type": "Organization", name: BRAND } }];
  const others = byPrice.filter(x => x !== a && x !== b).slice(0, 4);
  const body = `<main class="wrap page cmp-page">
${crumbsHtml([["Início", "/"], ["Comparar", "/comparar/"], [`${a.model} vs ${b.model}`, url]])}
<h1>${esc(a.name)} vs ${esc(b.name)}</h1>
<p class="lead">Comparação lado a lado entre o ${esc(a.name)} (${eur(a.bestPrice)}) e o ${esc(b.name)} (${eur(b.bestPrice)}). Com a prioridade “equilibrado”, o vencedor é o <b>${esc(win.p.model)}</b>. Muda a prioridade para ver como o resultado se altera.</p>
<div class="seg" role="group" aria-label="Prioridade">${Object.entries(PM.PRIORITIES).map(([k, v]) => `<button class="seg-btn${k === "equilibrado" ? " on" : ""}" data-prio="${k}">${v.label}</button>`).join("")}</div>
${Object.keys(PM.PRIORITIES).map(panel).join("\n")}
<h2>Tabela comparativa</h2>${table}
<h2>Vencedor por prioridade</h2>
<div class="tbl-wrap"><table class="cmp-table sum"><thead><tr><th>Se para ti é mais importante…</th><th>Escolhe</th></tr></thead><tbody>${summary}</tbody></table></div>
<h2>Em detalhe</h2>
<ul class="prose">${PM.CRITERIA.map(c => `<li>${esc(critLine(c, a, b))}</li>`).join("")}</ul>
<h2>Onde comprar</h2>
<div class="offers">${pair.map(p => `<div class="o-sec"><h3>${esc(p.name)}</h3>${offerRow(p, p.best, true)}<a class="more" href="${p.url}">Ver as ${p.nStores} ofertas do ${esc(p.model)} →</a></div>`).join("")}</div>
<h2>Outras comparações</h2>
<div class="rel-links">${others.map(o => `<a class="chip" href="${pairUrl(a, o)}">${esc(a.model)} vs ${esc(o.model)}</a><a class="chip" href="${pairUrl(b, o)}">${esc(b.model)} vs ${esc(o.model)}</a>`).join("")}</div>
<p class="disclosure">A pontuação é relativa aos dois telemóveis (100 = melhor do par em cada critério, ponderado pela prioridade). ${DEMO ? "O índice de desempenho e algumas especificações são valores aproximados de demonstração." : "O índice de desempenho é uma estimativa editorial."} Links “Ver na loja” são patrocinados.</p>
</main>`;
  write(`comparar/${slug}/index.html`, layout({ title, desc, path: url, body, ld }), true, "0.6");
}

// ---------- página: marca ----------
function brandPage(brand) {
  const list = byPrice.filter(p => p.brand === brand), bs = slugify(brand), url = `/marcas/${bs}/`;
  const title = trunc(`Telemóveis ${brand}: preços e comparação | ${BRAND}`, 62);
  const desc = trunc(`Compara o preço de ${list.length} telemóveis ${brand} em lojas portuguesas. Preços desde ${eur(list[0].bestPrice)}, com histórico e comparação lado a lado.`, 158);
  const pairs = []; list.forEach((a, i) => list.slice(i + 1).forEach(b => pairs.push([a, b])));
  const ld = [crumbsLd([["Início", "/"], [brand, url]]),
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + p.url, name: p.name })) }];
  const body = `<main class="wrap page">
${crumbsHtml([["Início", "/"], [brand, url]])}
<h1>Telemóveis ${esc(brand)}</h1>
<p class="lead">${list.length} modelo${list.length > 1 ? "s" : ""} ${esc(brand)} comparado${list.length > 1 ? "s" : ""} em ${Object.keys(STORES).length} lojas portuguesas, com preços totais desde ${eur(list[0].bestPrice)} até ${eur(list.at(-1).bestPrice)}.</p>
<div class="grid">${list.map((p, i) => card(p, i)).join("")}</div>
${pairs.length ? `<h2>Comparações ${esc(brand)}</h2><div class="rel-links">${pairs.map(([a, b]) => `<a class="chip" href="${pairUrl(a, b)}">${esc(a.model)} vs ${esc(b.model)}</a>`).join("")}</div>` : ""}
</main>`;
  write(`marcas/${bs}/index.html`, layout({ title, desc, path: url, body, ld }), true, "0.7");
}

// ---------- página: índice de comparações ----------
function compareIndex() {
  const body = `<main class="wrap page">
${crumbsHtml([["Início", "/"], ["Comparar", "/comparar/"]])}
<h1>Comparar telemóveis</h1>
<p class="lead">Escolhe um par e vê o vencedor por preço, desempenho, bateria, ecrã e câmara. Também podes marcar “Comparar” em dois telemóveis na página inicial.</p>
${byPrice.map(a => `<h2>${esc(a.name)}</h2><div class="rel-links">${byPrice.filter(b => b !== a).map(b => `<a class="chip" href="${pairUrl(a, b)}">vs ${esc(b.model)}</a>`).join("")}</div>`).join("")}
</main>`;
  write("comparar/index.html", layout({ title: `Comparar telemóveis lado a lado | ${BRAND}`, desc: "Compara telemóveis lado a lado: preço, desempenho, bateria, ecrã e câmara, com o vencedor por prioridade.", path: "/comparar/", body,
    ld: [crumbsLd([["Início", "/"], ["Comparar", "/comparar/"]])] }), true, "0.6");
}

// ---------- página inicial ----------
function homePage() {
  const lo = Math.floor(byPrice[0].bestPrice / 10) * 10, hi = Math.ceil(byPrice.at(-1).bestPrice / 10) * 10;
  const avgSave = PHONES.reduce((s, p) => s + (p.maxTotal - p.bestPrice), 0) / PHONES.length;
  const quick = [["iPhone", "apple"], ["Galaxy", "samsung"], ["Pixel", "google"], ["Xiaomi", "xiaomi"]];
  const title = `Compara preços e encontra a melhor oferta em Portugal | ${BRAND}`;
  const desc = "Compara preços nas lojas portuguesas, vê o histórico de preços e descobre qual vale mais a pena. Começamos pelos telemóveis. Valor total, portes incluídos.";
  const ld = [
    { "@context": "https://schema.org", "@type": "WebSite", name: BRAND, url: SITE + "/", inLanguage: "pt-PT" },
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: byPrice.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + p.url, name: p.name })) },
  ];
  const body = `<section class="hero"><div class="wrap">
<span class="eyebrow"><i></i> Preços de ${Object.keys(STORES).length} lojas portuguesas</span>
<h1>Compara preços e encontra a <span class="grad">melhor oferta</span></h1>
<p>Começamos pelos telemóveis: comparamos o valor total, portes incluídos, e dizemos-te qual vale mais a pena.</p>
<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" type="search" placeholder="Procurar produto, ex.: iPhone 16, Galaxy, Pixel…" aria-label="Procurar telemóvel" autocomplete="off"><kbd>/</kbd></div>
<div class="quick"><span>Populares:</span>${quick.map(([t, b]) => `<a class="chip" href="/marcas/${b}/" data-q="${t}">${t}</a>`).join("")}</div>
<div class="stats"><div><b>${PHONES.length}</b><small>modelos</small></div><div><b>${Object.keys(STORES).length}</b><small>lojas</small></div><div><b>${eur0(avgSave)}</b><small>poupança média</small></div></div>
</div></section>
<div class="toolbar" id="toolbar"><div class="wrap toolbar-in">
<div class="brands" id="brands" role="group" aria-label="Filtrar por marca"><a class="chip on" data-brand="Todas" href="/">Todas</a>${BRANDS.map(b => `<a class="chip" data-brand="${esc(b)}" href="/marcas/${slugify(b)}/">${esc(b)}</a>`).join("")}</div>
<div class="ctl"><label class="range">Até <b id="maxLabel">${eur0(hi)}</b><input id="max" type="range" step="10" min="${lo}" max="${hi}" value="${hi}" aria-label="Preço máximo"></label>
<select id="sort" aria-label="Ordenar"><option value="price-asc">Preço: mais baixo</option><option value="price-desc">Preço: mais alto</option><option value="deal">Melhores descontos</option><option value="name">Nome A–Z</option><option value="offers">Mais lojas</option></select></div>
</div></div>
<main class="wrap" id="telemoveis"><div class="count" id="count"><b>${PHONES.length}</b> telemóveis</div>
<section class="grid" id="grid" data-filter>${byPrice.map((p, i) => card(p, i)).join("")}</section>
<div class="empty" id="empty" hidden>🔍<b>Nada por aqui</b>Tenta outra pesquisa ou aumenta o preço máximo.<div><button class="chip" id="reset">Limpar filtros</button></div></div>
<section class="prose-block">
<h2>Como funciona o comparador</h2>
<p>Reunimos os preços de telemóveis das principais lojas em Portugal e somamos os portes, para veres o valor final que realmente pagas. A ordenação é sempre pelo preço total, nunca pela comissão que recebemos.</p>
<h2>Como escolher o melhor telemóvel</h2>
<p>O melhor telemóvel depende do que valorizas. Usa a nossa <a href="/comparar/">comparação lado a lado</a> para ver o vencedor por preço, desempenho, bateria, ecrã ou câmara,${FEAT.priceAlerts ? " e ativa um alerta de preço para comprares na melhor altura" : ""}.</p>
</section></main>`;
  write("index.html", layout({ title, desc, path: "/", body, ld }), true, "1.0");
}

// ---------- páginas legais ----------
const LEGAL = require("./legal.js")({ BRAND, CFG, SITE, TODAY, ANALYTICS });
function legalPages() {
  for (const pg of LEGAL) {
    const url = `/${pg.slug}/`;
    const notice = INDEXABLE ? "" : `<div class="notice"><b>Modelo por rever.</b> Texto-base para rever com um profissional antes de publicar. Preenche os dados do responsável em <code>site.config.json</code>.</div>`;
    const html = layout({ title: `${pg.title} | ${BRAND}`, desc: pg.desc, path: url, ld: [crumbsLd([["Início", "/"], [pg.title, url]])],
      body: `<main class="wrap page legal">${crumbsHtml([["Início", "/"], [pg.title, url]])}<h1>${esc(pg.title)}</h1>${notice}${pg.html}</main>` });
    if (INDEXABLE && html.includes("[PREENCHER")) throw new Error(`INDEX=1 recusado: faltam dados do responsável em site.config.json (página ${url}).`);
    write(`${pg.slug}/index.html`, html, true, "0.3");
  }
}

// ---------- executar ----------
// limpa o conteúdo (não a pasta: no Windows um servidor aberto em dist/ bloqueia a remoção da pasta)
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
homePage();
PHONES.forEach(productPage);
compareIndex();
for (let i = 0; i < PHONES.length; i++) for (let j = i + 1; j < PHONES.length; j++) comparePage(PHONES[i], PHONES[j]);
BRANDS.forEach(brandPage);
legalPages();

// imagens SVG por modelo (para dados estruturados; com dados reais virão do feed)
PHONES.forEach(p => { PM.resetIds(); write(`img/${p.slug}.svg`, PM.phoneSvg(p, true)); });
fs.copyFileSync(path.join(ROOT, "brand/logo-icon.svg"), path.join(OUT, "favicon.svg"));
fs.copyFileSync(path.join(ROOT, "brand/apple-touch-icon.png"), path.join(OUT, "apple-touch-icon.png"));
fs.copyFileSync(path.join(ROOT, "brand/og-image.png"), path.join(OUT, "og-image.png"));
write("404.html", layout({ title: `Página não encontrada | ${BRAND}`, desc: "Esta página não existe.", path: "/404.html",
  body: `<main class="wrap page"><h1>Página não encontrada</h1><p class="lead">Não encontrámos o que procuras. Volta ao <a href="/">início</a> ou vê as <a href="/comparar/">comparações</a>.</p></main>` }));
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u.loc}</loc><lastmod>${TODAY}</lastmod><priority>${u.prio}</priority></url>`).join("\n")}\n</urlset>\n`);
write("robots.txt", INDEXABLE ? `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` : `# MODO DEMO: dados fictícios, não indexar.\nUser-agent: *\nDisallow: /\n`);
fs.copyFileSync(path.join(ROOT, "style.css"), path.join(OUT, "style.css"));
fs.copyFileSync(path.join(ROOT, "site.js"), path.join(OUT, "site.js"));
if (ANALYTICS) fs.copyFileSync(path.join(ROOT, "analytics.js"), path.join(OUT, "analytics.js"));

// Cloudflare Pages: cabeçalhos de segurança e cache (ficheiro _headers). Em modo demo também noindex por cabeçalho.
write("_headers", `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()${INDEXABLE ? "" : "\n  X-Robots-Tag: noindex, nofollow"}

/style.css
  Cache-Control: public, max-age=3600
/site.js
  Cache-Control: public, max-age=3600
/img/*
  Cache-Control: public, max-age=86400
`);

console.log(`OK: ${urls.length} páginas em ${path.relative(ROOT, OUT)}/ | dados: ${DEMO ? "DEMO" : "reais"} | ${INDEXABLE ? "INDEXÁVEL" : "noindex"} | ${SITE}`);
