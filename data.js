// DADOS DE DEMONSTRAÇÃO — preços gerados de forma determinística, NÃO são reais.
// Em produção, isto vem de feeds/APIs das redes de afiliados (ver README.md).

// "aff" = modelo do link de afiliado. {id} é o teu ID de afiliado em cada rede.
const STORES = {
  worten:      { name: "Worten",       url: "https://www.worten.pt",       shipping: 0,    freeFrom: 0,  aff: "{url}/?aff={id}" },
  fnac:        { name: "Fnac",         url: "https://www.fnac.pt",         shipping: 3.99, freeFrom: 50, aff: "{url}/?aff={id}" },
  mediamarkt:  { name: "MediaMarkt",   url: "https://mediamarkt.pt",       shipping: 0,    freeFrom: 0,  aff: "{url}/?aff={id}" },
  pcdiga:      { name: "PCDIGA",       url: "https://www.pcdiga.com",      shipping: 4.99, freeFrom: 99, aff: "{url}/?aff={id}" },
  amazon:      { name: "Amazon.es",    url: "https://www.amazon.es",       shipping: 0,    freeFrom: 0,  aff: "{url}/?tag={id}" },
  radiopopular:{ name: "Rádio Popular",url: "https://www.radiopopular.pt", shipping: 5.99, freeFrom: 100,aff: "{url}/?aff={id}" },
};

const AFFILIATE_IDS = { default: "O_TEU_ID" };

// [ean, marca, modelo, armazenamento, ecrã, bateria, câmara, preço base €]
const RAW_PHONES = [
  ["0194253000001", "Apple",    "iPhone 16",            "128 GB", '6,1" OLED',      "3561 mAh", "48 MP",  829],
  ["0194253000002", "Samsung",  "Galaxy S25",           "256 GB", '6,2" AMOLED',    "4000 mAh", "50 MP",  879],
  ["0194253000003", "Samsung",  "Galaxy A36 5G",        "128 GB", '6,7" AMOLED',    "5000 mAh", "50 MP",  349],
  ["0194253000004", "Google",   "Pixel 9a",             "128 GB", '6,3" pOLED',     "5100 mAh", "48 MP",  549],
  ["0194253000005", "Xiaomi",   "Redmi Note 14 Pro",    "256 GB", '6,67" AMOLED',   "5110 mAh", "200 MP", 329],
  ["0194253000006", "Xiaomi",   "15T",                  "256 GB", '6,83" AMOLED',   "5500 mAh", "50 MP",  599],
  ["0194253000007", "Motorola", "Edge 50 Neo",          "256 GB", '6,4" pOLED',     "4310 mAh", "50 MP",  349],
  ["0194253000008", "OnePlus",  "13R",                  "256 GB", '6,78" AMOLED',   "6000 mAh", "50 MP",  549],
  ["0194253000009", "Nothing",  "Phone (3a)",           "128 GB", '6,77" AMOLED',   "5000 mAh", "50 MP",  379],
  ["0194253000010", "Apple",    "iPhone 15",            "128 GB", '6,1" OLED',      "3349 mAh", "48 MP",  679],
];

// ean -> [RAM (GB), taxa de atualização (Hz), índice de desempenho 0-100]
// Valores APROXIMADOS e de demonstração; em produção vêm de uma base de especificações.
const EXTRA = {
  "0194253000001": [8, 60, 92],  "0194253000002": [12, 120, 90], "0194253000003": [6, 120, 45],
  "0194253000004": [8, 120, 70], "0194253000005": [8, 120, 50],  "0194253000006": [12, 144, 80],
  "0194253000007": [8, 120, 45], "0194253000008": [12, 120, 85], "0194253000009": [8, 120, 55],
  "0194253000010": [6, 60, 82],
};

// Gerador pseudo-aleatório determinístico (para os dados de demo serem estáveis)
function seeded(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
}

const PHONES = RAW_PHONES.map(([ean, brand, model, storage, screen, battery, camera, base]) => {
  const offers = Object.keys(STORES).map(id => {
    const r = seeded(ean + id);
    const price = Math.round(base * (0.94 + r() * 0.14)) - 0.01;
    // os campos extra vêm depois, para não alterar os preços já gerados
    return { store: id, price: +price.toFixed(2), inStock: r() > 0.12,
             fast: r() > 0.5, inst: r() > 0.4, days: 1 + Math.floor(r() * 5) };
  });
  // histórico: 8 pontos mensais, termina no preço mínimo atual
  const r = seeded(ean + "hist");
  const min = Math.min(...offers.map(o => o.price));
  // histórico variado: só alguns produtos estão no mínimo histórico neste momento
  const dipped = r() > 0.6;
  const history = Array.from({ length: 7 }, () => +(min * (dipped ? 1.02 + r() * 0.16 : 0.9 + r() * 0.2)).toFixed(2)).concat(min);
  const [ram, hz, perf] = EXTRA[ean];
  return { ean, brand, model, storage, screen, battery, camera, offers, history, ram, hz, perf,
    battMah: parseInt(battery), mp: parseInt(camera), inches: parseFloat(screen.replace(",", ".")), name: `${brand} ${model} ${storage}` };
});
