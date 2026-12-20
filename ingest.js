#!/usr/bin/env node
// Importa feeds de produtos de afiliados (CSV ou CSV.GZ) e gera data/data.json para o build.
//
//   node ingest.js                      lê feeds.config.json
//   node ingest.js --download           descarrega primeiro os feeds (precisa das chaves em variáveis de ambiente)
//   node ingest.js --config=outro.json  usa outra configuração
//   node ingest.js --date=2026-12-20    data do registo de histórico (para testes)
//
// Princípio: o catálogo "especificações" (data/specs.json) é CURADO por nós e manda no que aparece no site.
// Os feeds só fornecem preços, stock, links e imagens, associados pelo EAN.
const fs = require("fs"), path = require("path"), zlib = require("zlib");

const ROOT = __dirname;
const P = f => path.join(ROOT, f);
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith(`--${n}=`)); return a ? a.split("=").slice(1).join("=") : d; };
const has = n => process.argv.includes(`--${n}`);
const cfg = JSON.parse(fs.readFileSync(P(arg("config", "feeds.config.json")), "utf8"));
const TODAY = arg("date", new Date().toISOString().slice(0, 10));
const log = (...a) => console.log(...a);

// ---------- utilitários ----------
function parseCSV(text, delim = ",") {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f.replace(/\r$/, "")); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f.length || row.length) { row.push(f.replace(/\r$/, "")); rows.push(row); }
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.length > 1 || (r[0] || "").trim()).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
// "1.099,00" | "1099.00" | "1 099,00 €" | "1,099.00"  ->  número
function parsePrice(v) {
  if (v == null) return NaN;
  let s = String(v).replace(/[^\d.,-]/g, "");
  const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
  if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (lc > -1) s = s.replace(",", ".");
  return parseFloat(s);
}
const eanKey = v => String(v || "").replace(/\D/g, "").replace(/^0+/, ""); // ignora zeros à esquerda (GTIN-12/13/14)
const csvOut = rows => rows.map(r => r.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n") + "\n";
function readFeed(file) {
  let buf = fs.readFileSync(file);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  return buf.toString("utf8");
}
const writeJSON = (f, o) => { fs.mkdirSync(path.dirname(P(f)), { recursive: true }); fs.writeFileSync(P(f), JSON.stringify(o, null, 1)); };

// ---------- descarregar ----------
async function download() {
  for (const m of cfg.merchants) {
    if (!m.download) continue;
    const url = m.download.replace(/\$\{(\w+)\}/g, (_, k) => { if (!process.env[k]) throw new Error(`Falta a variável de ambiente ${k} (${m.id})`); return process.env[k]; });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${m.id}: HTTP ${res.status}`); // não mostramos o URL: contém a chave
    const buf = Buffer.from(await res.arrayBuffer());
    fs.mkdirSync(path.dirname(P(m.file)), { recursive: true }); fs.writeFileSync(P(m.file), buf);
    log(`↓ ${m.id}: ${(buf.length / 1024).toFixed(0)} KB`);
  }
}

// ---------- principal ----------
async function main() {
  if (has("download")) await download();

  // 1) catálogo curado
  // Cada modelo (marca + modelo + armazenamento) pode ter VÁRIOS EAN (um por cor/variante regional):
  //   "eans": ["...", "..."]   (o primeiro é o EAN principal; "ean" sozinho continua a funcionar).
  // Modelos sem nenhum EAN ficam no catálogo mas só entram no site quando tiverem EAN (ver data/reports/no-ean.csv).
  const REQUIRED = ["brand", "model", "storage", "screen", "battery", "camera", "ram", "hz", "perf"];
  const specs = JSON.parse(fs.readFileSync(P(cfg.specsFile), "utf8"));
  const specBy = new Map(), keysBySpec = new Map(), missingSpecs = [], noEan = [];
  // "perf" (0-100) deriva do Geekbench 6 multi-core (campo "gb6"): perf = min(100, round(gb6 / perfScale)). Sem gb6 nem perf, a ficha fica incompleta.
  const perfScale = cfg.perfScale || 120;
  for (const s of specs) {
    if (s.perf == null && s.gb6 > 0) s.perf = Math.min(100, Math.round(s.gb6 / perfScale));
    const miss = REQUIRED.filter(k => s[k] == null || s[k] === "");
    if (miss.length) { missingSpecs.push([s.ean || (s.eans || [])[0] || "", s.brand, s.model, "faltam: " + miss.join(" | ")]); continue; }
    const eans = [...new Set([...(s.eans || []), s.ean].map(x => String(x || "").trim()).filter(x => eanKey(x)))];
    if (!eans.length) { noEan.push([s.brand, s.model, s.storage, "sem EAN: associar a partir de data/reports/unmatched.csv"]); continue; }
    const spec = { ...s, ean: eans[0] }; delete spec.eans; delete spec.source; delete spec.gb6;
    keysBySpec.set(spec, eans.map(eanKey));
    for (const k of eans.map(eanKey)) {
      if (specBy.has(k)) { missingSpecs.push([k, s.brand, s.model, `EAN repetido (já usado por ${specBy.get(k).brand} ${specBy.get(k).model} ${specBy.get(k).storage})`]); continue; }
      specBy.set(k, spec);
    }
  }

  // 2) ler feeds
  const offersBy = new Map(), unmatched = new Map(), perMerchant = {};
  for (const m of cfg.merchants) {
    const file = P(m.file);
    if (!fs.existsSync(file)) { log(`! ${m.id}: ficheiro em falta (${m.file}), ignorado`); continue; }
    const rows = parseCSV(readFeed(file), m.delimiter || ",");
    const C = m.columns, catRe = m.categoryMatch ? new RegExp(m.categoryMatch, "i") : null;
    const trueVals = (m.stockTrue || ["1", "true", "yes", "y", "sim", "in stock", "instock"]).map(x => x.toLowerCase());
    let matched = 0;
    for (const r of rows) {
      if (catRe && C.category && !catRe.test(r[C.category] || "")) continue;
      const key = eanKey(r[C.ean]); if (!key) continue;
      const link = (r[C.link] || "").trim(), price = parsePrice(r[C.price]);
      const spec = specBy.get(key);
      if (!spec) { unmatched.set(m.id + "|" + key, [m.id, r[C.ean], r[C.title], r[C.price], link]); continue; }
      if (!(price > 0) || !/^https?:\/\//.test(link)) continue;
      const offer = { store: m.id, price: +price.toFixed(2), inStock: C.stock ? trueVals.includes(String(r[C.stock]).trim().toLowerCase()) : true, url: link };
      const ship = C.shipping ? parsePrice(r[C.shipping]) : NaN;
      if (!Number.isNaN(ship)) offer.shipCost = +ship.toFixed(2);
      if (C.image && /^https?:\/\//.test(r[C.image] || "")) offer._image = r[C.image];
      const list = offersBy.get(key) || offersBy.set(key, []).get(key);
      const prev = list.find(o => o.store === m.id);
      if (!prev) list.push(offer);
      else if ((offer.inStock && !prev.inStock) || (offer.inStock === prev.inStock && offer.price < prev.price)) Object.assign(prev, offer); // várias variantes: fica a mais barata
      matched++;
    }
    perMerchant[m.id] = { rows: rows.length, matched };
    if (!matched) log(`⚠ ${m.id}: nenhuma linha foi associada ao catálogo. Confirma as colunas, o filtro de categoria (categoryMatch) e os EAN.`);
  }

  // 3) construir produtos + histórico
  const histFile = cfg.historyFile || "data/history.json";
  const history = fs.existsSync(P(histFile)) ? JSON.parse(fs.readFileSync(P(histFile), "utf8")) : {};
  const maxPts = cfg.maxHistoryPoints || 24, keepDays = cfg.historyDays || 400;
  const cutoff = new Date(Date.parse(TODAY) - keepDays * 864e5).toISOString().slice(0, 10);
  const phones = [], noStock = [];
  for (const [spec, keys] of keysBySpec) {
    // junta as ofertas de todas as variantes (cores) do modelo; por loja fica a mais barata em stock
    const offers = [];
    for (const k of keys) for (const o of offersBy.get(k) || []) {
      const prev = offers.find(x => x.store === o.store);
      if (!prev) offers.push({ ...o });
      else if ((o.inStock && !prev.inStock) || (o.inStock === prev.inStock && o.price < prev.price)) Object.assign(prev, o);
    }
    if (!offers.length || !offers.some(o => o.inStock)) { noStock.push([spec.ean, spec.brand, spec.model, offers.length ? "sem stock" : "sem ofertas"]); continue; }
    const image = offers.map(o => o._image).find(Boolean);
    offers.forEach(o => delete o._image);
    const h = history[spec.ean] || (history[spec.ean] = {});
    h[TODAY] = Math.min(...offers.filter(o => o.inStock).map(o => o.price));
    for (const d of Object.keys(h)) if (d < cutoff) delete h[d];
    const dates = Object.keys(h).sort();
    const idx = dates.length > maxPts ? Array.from({ length: maxPts }, (_, i) => Math.round(i * (dates.length - 1) / (maxPts - 1))) : dates.map((_, i) => i);
    const hd = idx.map(i => dates[i]);
    phones.push({
      ...spec, name: `${spec.brand} ${spec.model} ${spec.storage}`,
      battMah: parseInt(spec.battery), mp: parseInt(spec.camera), inches: parseFloat(String(spec.screen).replace(",", ".")),
      offers, image, history: hd.map(d => h[d]), historyDates: hd,
    });
  }

  // 4) escrever resultados
  const used = new Set(phones.flatMap(p => p.offers.map(o => o.store)));
  const stores = {};
  for (const m of cfg.merchants) if (used.has(m.id)) stores[m.id] = { name: m.name, url: m.url, shipping: m.shipping ?? 0, freeFrom: m.freeFrom ?? 0, aff: "{url}" };
  writeJSON(cfg.outFile || "data/data.json", { updated: new Date().toISOString(), stores, affiliateIds: cfg.affiliateIds || { default: "" }, phones });
  writeJSON(histFile, history);

  const rep = cfg.reportsDir || "data/reports";
  fs.mkdirSync(P(rep), { recursive: true });
  fs.writeFileSync(P(`${rep}/unmatched.csv`), csvOut([["loja", "ean", "titulo", "preco", "link"], ...[...unmatched.values()].slice(0, 5000)]));
  fs.writeFileSync(P(`${rep}/missing-specs.csv`), csvOut([["ean", "marca", "modelo", "problema"], ...missingSpecs]));
  fs.writeFileSync(P(`${rep}/no-ean.csv`), csvOut([["marca", "modelo", "armazenamento", "problema"], ...noEan]));
  fs.writeFileSync(P(`${rep}/no-offers.csv`), csvOut([["ean", "marca", "modelo", "motivo"], ...noStock]));

  log(`Produtos no site: ${phones.length} | lojas: ${Object.keys(stores).join(", ") || "-"}`);
  for (const [id, s] of Object.entries(perMerchant)) log(`  ${id}: ${s.rows} linhas, ${s.matched} associadas ao catálogo`);
  log(`EAN de telemóveis nos feeds sem ficha no catálogo: ${unmatched.size}  -> ${rep}/unmatched.csv`);
  if (missingSpecs.length) log(`Fichas incompletas: ${missingSpecs.length}  -> ${rep}/missing-specs.csv`);
  if (noStock.length) log(`Sem ofertas em stock: ${noStock.length}  -> ${rep}/no-offers.csv`);
  if (!phones.length) { console.error("ERRO: nenhum produto associado. Verifica as colunas em feeds.config.json e os EAN em data/specs.json."); process.exit(1); }
}
main().catch(e => { console.error("ERRO:", e.message); process.exit(1); });
