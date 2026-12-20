# Hunter Prices

Comparador de preços para Portugal (começa pelos telemóveis). Site **estático** gerado por `build.js`: cada produto, comparação e marca tem a sua página HTML já pronta (bom para SEO) e o JavaScript só acrescenta interação.

Repositório: https://github.com/phisac12/hunter-prices (ainda por enviar)

```powershell
node build.js                                   # gera dist/ (modo DEMO: noindex)
python -m http.server 8080 --directory dist     # ver em http://127.0.0.1:8080
```

## Ficheiros

| Ficheiro | Função |
|---|---|
| `site.config.json` | Nome, dados do responsável (páginas legais), funcionalidades |
| `data.js` | Dados de **demonstração** (usados enquanto não existir `data/data.json`) |
| `ingest.js` | Importa feeds de afiliados → `data/data.json` (dados **reais**) |
| `feeds.config.example.json` | Modelo de configuração dos feeds (3 formatos de exemplo) |
| `data/specs.json` | Catálogo **curado** (EAN, ficha técnica). Mandas tu no que aparece no site |
| `build.js`, `lib.js`, `legal.js`, `site.js`, `style.css` | Gerador, lógica, textos legais, JS do browser, estilos |

## Fluxo com dados reais

1. Candidatar-se às lojas (rede Awin e/ou direto) e obter os feeds.
2. `copy feeds.config.example.json feeds.config.json` e ajustar colunas, lojas e chaves.
3. Criar `data/specs.json` (modelo em `data/specs.example.json`).
   - Formato de cada modelo: `eans` é uma **lista** (um EAN por cor/variante; o primeiro é o principal). `ean` sozinho continua a funcionar. Modelos sem EAN ficam fora do site e aparecem em `data/reports/no-ean.csv`.
   - `perf` (0-100) é calculado a partir do **Geekbench 6 multi-core** (`gb6`): `perf = gb6 / 120` (limite 100; ajustável com `perfScale` no config). Sem `gb6` a ficha fica incompleta. `source` guarda a origem de cada ficha.
4. `node ingest.js --download` (precisa das chaves como variáveis de ambiente, ex. `AWIN_FEED_WORTEN`).
5. Ver `data/reports/`: `unmatched.csv` (EAN de telemóveis sem ficha → acrescentar ao catálogo), `missing-specs.csv`, `no-offers.csv`.
6. `node build.js` (usa `data/data.json` automaticamente).

O histórico de preços (`data/history.json`) acumula uma linha por dia: corre o `ingest.js` todos os dias (por exemplo num agendamento do GitHub Actions) e volta a publicar.

Para experimentar sem feeds reais: `node scripts/make-sample-feeds.js` e depois `node ingest.js --config=feeds.config.example.json`.

## Antes de publicar (o build recusa `INDEX=1` se faltar algo)

- [ ] **Dados reais** (o build recusa dados de demonstração).
- [ ] Preencher o **responsável** em `site.config.json` (o build recusa `[PREENCHER]`) e **rever as páginas legais com um profissional**.
- [ ] **Alertas de preço:** ligar um backend (email/Telegram) ou pôr `"priceAlerts": false`. Hoje só guardam no browser.
- [ ] Domínio + `SITE_URL`, e só então: `$env:SITE_URL="https://..."; $env:INDEX="1"; node build.js`.
- [ ] Imagens: confirmar nos termos de cada loja/rede se podes usar as imagens dos feeds.
- [ ] Se aderires à Amazon, acrescentar a declaração exigida em `legal.js` (aviso de afiliação).
- [ ] Se ativares estatísticas ou anúncios com cookies: banner de consentimento e atualizar `/cookies/` e `/privacidade/`.
- [ ] Search Console + `sitemap.xml`.

## Subir para o GitHub (quando quiseres)

```powershell
git init -b main
git add .
git commit -m "Hunter Prices: versão inicial"
git remote add origin https://github.com/phisac12/hunter-prices.git
git push -u origin main
```

## Deploy no Cloudflare Pages

Pronto no repositório: `.node-version` e o `dist/_headers` (gerado pelo build: segurança, cache e, em demo, `X-Robots-Tag: noindex`).

**Opção A, ligar o GitHub (recomendada):** (Não ponhas `wrangler.toml` no repositório: com ele o Cloudflare ignora as variáveis do painel, como `OWNER_*` e `FIREBASE_CONFIG`.) Cloudflare → Workers & Pages → Create → Pages → Connect to Git → `phisac12/hunter-prices`. Build command: `node build.js`. Output directory: `dist`. Cada push em `main` publica sozinho.

**Opção B, pela linha de comandos:** `npx wrangler login` (abre o browser) e depois `npm run deploy:preview` ou `npm run deploy`. O projeto `hunter-prices` é criado na primeira vez.

Enquanto os dados forem de demonstração o site sai `noindex` em `*.pages.dev`; é o esperado. Para produção, defina `SITE_URL` e `INDEX=1` nas variáveis do projeto no Cloudflare **só depois** de cumprir a lista "Antes de publicar".

## Dados do responsável (sem os pôr no repositório)

O repositório é público. Os dados do responsável (páginas legais) podem vir de **variáveis de ambiente**, que têm prioridade sobre `site.config.json`: `OWNER_NAME`, `OWNER_NIF`, `OWNER_ADDRESS`, `OWNER_EMAIL`. No Cloudflare Pages: projeto → Settings → Variables and Secrets. Localmente: `OWNER_NAME="..." OWNER_NIF="..." OWNER_ADDRESS="..." OWNER_EMAIL="..." node build.js`.

## Firebase Analytics (estatísticas com consentimento)

Fica **desligado** até definires `FIREBASE_CONFIG` no build (JSON da app web do Firebase: `apiKey`, `projectId`, `appId`, `measurementId`; são valores públicos por desenho, mas ficam fora do repositório). Com ele ligado:
- aparece um banner (Recusar / Aceitar) e o rodapé ganha “Gerir cookies”; **nenhum código do Firebase carrega antes de aceitares**;
- eventos: `page_view`, `click_store` (links de afiliado, só o domínio de destino), `compare_toggle`, `search` (só o comprimento do termo);
- as páginas `/cookies/` e `/privacidade/` passam a mencionar o Google Analytics (continuam a ser modelos a rever por um profissional).

Local: `FIREBASE_CONFIG='{"apiKey":"...","projectId":"...","appId":"...","measurementId":"G-..."}' node build.js`. No Cloudflare: variável `FIREBASE_CONFIG` do projeto. SDK carregado do CDN do Google, versão 11.0.2 fixa.

## O que é gerado (dist/)

`/` · `/telemoveis/<modelo>/` · `/comparar/<a>-vs-<b>/` · `/comparar/` · `/marcas/<marca>/` · `/sobre/` · `/aviso-afiliacao/` · `/privacidade/` · `/cookies/` · `/termos/` · `/contacto/` · `sitemap.xml` · `robots.txt` · `404.html`.

SEO incluído: `title`/`description`/`h1`/`canonical` únicos, JSON-LD (`Product`+`AggregateOffer`, `FAQPage`, `BreadcrumbList`, `ItemList`, `WebSite`, `Article`), texto único por página, ligação interna forte, `noindex` em modo demo.

## Espaços de publicidade

Placeholders “Publicidade” em `site.js` (`adSlot`): skins 160×600 (ecrãs ≥ 1560 px), faixa 728×90 na grelha. Cada um tem `data-slot` — é onde entra a tag da rede. Nunca dentro das ofertas das lojas.
