# Hunter Prices — contexto para o Claude

Comparador de preços para **Portugal** (começa pelos telemóveis, vai ter todas as categorias — por isso o nome não leva "telemóvel"). Repositório: https://github.com/phisac12/hunter-prices. Idioma do site e da conversa: português de Portugal.

## Como funciona
- Site **estático** gerado por `node build.js` (sem dependências; Node 18+ (Cloudflare usa o `.node-version`: 22)). Saída em `dist/`.
- `data.js` = dados de **demonstração**. `data/data.json` (gerado por `ingest.js` a partir de feeds de afiliados) = dados reais; se existir, o build usa-o.
- `data/specs.json` = catálogo **curado** (EAN + ficha técnica). Os feeds só trazem preço, stock, link e imagem, associados pelo EAN.
- `site.config.json` = nome, dados do responsável (páginas legais) e funcionalidades. `legal.js` = textos legais (modelos).
- Ver `README.md` para comandos, fluxo com dados reais e a lista "Antes de publicar".

## Regras que o build impõe (não contornar)
`INDEX=1` (versão indexável) é **recusado** se: houver dados de demonstração, houver `[PREENCHER]` nas páginas legais, ou `features.priceAlerts` for true sem backend. Em modo demo o site é `noindex` e `robots.txt` bloqueia tudo.

## Decisões já tomadas
- Hospedagem: **Cloudflare Pages** (grátis, subdomínio `.pages.dev` por agora). Domínio decidido mais tarde (`hunterprices.pt` parecia livre por DNS, por confirmar no registador).
- Monetização: links de afiliado (rede **Awin**; Worten PT, Darty PT e PcComponentes PT apareciam lá; MediaMarkt, PCDIGA e Rádio Popular por confirmar) + anúncios sempre rotulados "Publicidade". A ordenação é sempre pelo preço total, nunca pela comissão.
- SEO tem de ser muito bom: página por produto, por par de comparação e por marca; JSON-LD; sitemap.
- Diferencial: histórico de preços, alertas de preço, "vencedor" nas comparações com prioridade escolhida pelo utilizador.

## Estado / o que falta
- Feitos: UI, páginas estáticas, comparações, páginas legais (modelo), importador de feeds testado só com feeds **sintéticos**.
- `data/specs.json` já tem 7 fichas reais (fontes em `source`), **sem EAN**: associar os EAN a partir de `data/reports/unmatched.csv` quando chegarem os feeds. Galaxy A56 espera o `gb6` do Exynos 1580.
- Awin: conta de publisher criada (hunter-agency, 3194970) e candidaturas enviadas à Worten PT, Darty PT, PcComponentes PT e Globaldata PT (a aguardar resposta). PCDIGA, MediaMarkt PT, Fnac PT, Rádio Popular e Chip7 não têm programa na Awin.
- Dados do responsável: por variáveis `OWNER_*` (repositório público; nunca no repo). Workflow `.github/workflows/daily-update.yml` criado, só manual até haver feeds e secrets.
- Firebase Analytics integrado (`analytics.js`) e **ativo** no site (projeto `hunter-prices-f7608`, conta isaac.csoouza; variável `FIREBASE_CONFIG` no Cloudflare); consentimento prévio. Não pôr `wrangler.toml` no repo (o Cloudflare passa a ignorar as variáveis do painel).
- Marca: lupa com seta a descer, degradê #5b5cf0→#8b5cf6. Fontes em `brand/` (ícone, logótipo horizontal, imagem de partilha em SVG e PNG); o build gera favicon, apple-touch-icon e og-image a partir daí.
- Falta: candidaturas às lojas/Awin e feeds reais (ajustar colunas ao formato verdadeiro); dados do responsável; revisão jurídica das páginas legais; backend dos alertas (email/Telegram) ou pôr `priceAlerts: false`; imagens reais; deploy no Cloudflare; agendamento diário do importador (GitHub Actions).

## Como trabalhar aqui
- Nunca inventar dados, avaliações ou preços em produção. Dados fictícios só em modo demo.
- Não publicar nem enviar nada para fora (push, deploy, candidaturas) sem o utilizador pedir.
- Segredos (chaves de feeds, tokens) só em variáveis de ambiente; nunca no repositório. `feeds/` e `data/data.json` estão no `.gitignore` de propósito.
- Antes de dar algo como pronto: `node build.js` sem erros e abrir `dist/` num servidor local (`python3 -m http.server 8080 --directory dist`).
