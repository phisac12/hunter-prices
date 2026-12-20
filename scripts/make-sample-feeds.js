// Gera feeds de EXEMPLO (3 formatos diferentes) e o catálogo de exemplo, a partir dos dados de demonstração.
// Serve para testar o ingest.js sem ter ainda feeds reais:   node scripts/make-sample-feeds.js
const fs = require("fs"), path = require("path"), vm = require("vm"), zlib = require("zlib");
const ROOT = path.join(__dirname, "..");
const { PHONES } = vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8") + "\n({ PHONES })", {});
const q = v => `"${String(v).replace(/"/g, '""')}"`;
const csv = (rows, d = ",") => rows.map(r => r.map(q).join(d)).join("\n") + "\n";
const ptPrice = n => { const [i, f] = n.toFixed(2).split("."); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + f; };
const of = id => PHONES.map(p => ({ p, o: p.offers.find(x => x.store === id) })).filter(x => x.o);

// catálogo curado de exemplo (no real: data/specs.json, mantido por nós)
fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/specs.example.json"), JSON.stringify(PHONES.map(p => ({
  ean: p.ean, brand: p.brand, model: p.model, storage: p.storage, screen: p.screen, battery: p.battery, camera: p.camera, ram: p.ram, hz: p.hz, perf: p.perf })), null, 1));

const dir = path.join(ROOT, "feeds/sample"); fs.mkdirSync(dir, { recursive: true });
const link = (m, id) => `https://afiliados-exemplo.test/click?m=${m}&p=${id}`;

// 1) estilo Awin: vírgula, preço com ponto, in_stock 1/0
fs.writeFileSync(path.join(dir, "worten.csv"), csv([
  ["aw_product_id", "product_name", "aw_deep_link", "aw_image_url", "search_price", "delivery_cost", "in_stock", "ean", "brand_name", "merchant_category"],
  ...of("worten").map(({ p, o }, i) => [1000 + i, `${p.name}, Dual SIM`, link("worten", p.ean), `https://imagens-exemplo.test/${p.ean}.jpg`, o.price.toFixed(2), "0.00", o.inStock ? 1 : 0, p.ean, p.brand, "Smartphones e Telemóveis"]),
  [9001, "Frigorífico Exemplo", link("worten", 9001), "", "499.00", "0", 1, "5000000000001", "Marca", "Eletrodomésticos"],
  [9002, "Telemóvel Desconhecido 5G", link("worten", 9002), "", "199.00", "0", 1, "9999999999999", "Desconhecida", "Smartphones e Telemóveis"],
]));

// 2) ponto e vírgula, preço em formato português, EAN sem o zero inicial, comprimido (.gz)
fs.writeFileSync(path.join(dir, "fnac.csv.gz"), zlib.gzipSync(csv([
  ["EAN", "Titulo", "Preco", "URL", "Imagem", "Stock", "Categoria"],
  ...of("fnac").map(({ p, o }) => [p.ean.replace(/^0/, ""), p.name, ptPrice(o.price), link("fnac", p.ean), `https://imagens-exemplo.test/${p.ean}.jpg`, o.inStock ? "Em stock" : "Esgotado", "Telemóveis"]),
], ";")));

// 3) vírgula, títulos com vírgulas e aspas, custos de envio por produto, availability em inglês
fs.writeFileSync(path.join(dir, "pcdiga.csv"), csv([
  ["gtin", "name", "price", "url", "image_link", "availability", "product_type", "shipping_cost"],
  ...of("pcdiga").map(({ p, o }) => [p.ean, `Smartphone ${p.brand} ${p.model} "${p.storage}", 5G`, `${o.price.toFixed(2)} EUR`, link("pcdiga", p.ean), "", o.inStock ? "in stock" : "out of stock", "Smartphones", "4.99 EUR"]),
]));
console.log("Feeds de exemplo em feeds/sample/ e catálogo em data/specs.example.json");
