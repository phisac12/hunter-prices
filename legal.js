// Páginas legais e institucionais (MODELOS). Os dados do responsável vêm de site.config.json.
// Isto não é aconselhamento jurídico: rever com um profissional antes de publicar.
module.exports = ({ BRAND, CFG, SITE, TODAY, ANALYTICS }) => {
  const o = CFG.owner;
  const who = `${o.name} (NIF ${o.nif}), com sede em ${o.address}`;
  const mail = o.email;
  const upd = `<p class="legal-date">Última atualização: ${TODAY}.</p>`;

  return [
    {
      slug: "sobre", title: "Sobre nós",
      desc: `Quem somos, como comparamos preços e como o ${BRAND} se financia.`,
      html: `${upd}
<h2>O que é o ${BRAND}</h2>
<p>O ${BRAND} é um comparador de preços para Portugal. Reunimos os preços das lojas online, somamos os portes e mostramos-te o valor final que realmente pagas. Começámos pelos telemóveis e vamos acrescentar mais categorias.</p>
<h2>Como funciona</h2>
<ul><li>Obtemos preços e disponibilidade dos catálogos (feeds) que as lojas disponibilizam através de redes de afiliados.</li>
<li>Juntamos o mesmo produto de várias lojas pelo código de barras (EAN).</li>
<li>Calculamos o <b>valor total</b> (preço + portes). A ordenação é sempre feita por este valor.</li>
<li>Guardamos o histórico de preços para veres se um preço é bom ou não.</li></ul>
<h2>Como nos financiamos</h2>
<p>Quando clicas num botão “Ver na loja” e compras, a loja pode pagar-nos uma comissão, sem custo adicional para ti. Podemos também apresentar anúncios, sempre identificados como “Publicidade”. Lê o <a href="/aviso-afiliacao/">aviso de afiliação</a>.</p>
<h2>Independência</h2>
<p>As lojas não pagam para melhorar a posição nas nossas listas. A ordenação depende apenas do preço total e nunca da comissão que podemos receber.</p>
<h2>Erros e correções</h2>
<p>Preços e stock mudam a toda a hora e podem ter um desfasamento em relação ao site da loja. Confirma sempre o preço final na loja antes de comprar. Se encontrares um erro, escreve-nos para <a href="mailto:${mail}">${mail}</a>.</p>
<h2>Quem somos</h2>
<p>${who}.</p>`,
    },
    {
      slug: "aviso-afiliacao", title: "Aviso de afiliação e publicidade",
      desc: `Como o ${BRAND} ganha dinheiro com links de afiliado e anúncios, e porque isso não altera os preços nem a ordenação.`,
      html: `${upd}
<p>O ${BRAND} participa em programas de afiliados. Isto significa que alguns links para lojas (os botões “Ver na loja”) são <b>links de afiliado</b>: se clicares e comprares, a loja pode pagar-nos uma comissão.</p>
<ul><li><b>Não pagas mais</b>: o preço é o mesmo que terias se fosses diretamente à loja.</li>
<li><b>Não altera a ordenação</b>: ordenamos sempre pelo preço total, nunca pela comissão.</li>
<li><b>Estão identificados</b>: estes links usam o atributo <code>rel="sponsored"</code> e abrem num novo separador.</li>
<li><b>Anúncios</b>: qualquer espaço publicitário aparece com a etiqueta “Publicidade” e nunca é misturado com as ofertas das lojas.</li></ul>
<p>Depois de clicares, a loja ou a rede de afiliados pode guardar um cookie no teu dispositivo para registar a venda. Isso é feito por eles e regido pelas respetivas políticas.</p>
<!-- Se aderires ao programa da Amazon, acrescenta aqui a declaração exigida pelo programa. -->`,
    },
    {
      slug: "privacidade", title: "Política de privacidade",
      desc: `Que dados pessoais tratamos no ${BRAND}, para quê, durante quanto tempo e como podes exercer os teus direitos (RGPD).`,
      html: `${upd}
<h2>1. Responsável pelo tratamento</h2>
<p>${who}. Contacto: <a href="mailto:${mail}">${mail}</a>.</p>
<h2>2. Que dados tratamos</h2>
<ul><li><b>Não existe conta nem registo.</b> Não pedimos nome, email nem palavra-passe para usares o site.</li>
<li><b>Dados técnicos de acesso</b> (por exemplo, endereço IP e tipo de browser), tratados pelo fornecedor de alojamento e rede de distribuição, para o site funcionar e se manter seguro.</li>
<li><b>Preferências no teu dispositivo</b>: tema, favoritos, alertas e comparações ficam guardados no teu browser e não são enviados para os nossos servidores. Ver <a href="/cookies/">cookies e armazenamento</a>.</li>
${ANALYTICS ? `<li><b>Estatísticas de utilização (só com o teu consentimento)</b>: se aceitares, usamos o Google Analytics através do Firebase para medir páginas vistas, pesquisas e cliques nos links das lojas, sem te identificar pelo nome. O Google pode tratar identificadores online e dados do dispositivo, e transferi-los para fora da UE ao abrigo das garantias legais aplicáveis. Podes recusar ou retirar o consentimento a qualquer momento em “Gerir cookies”, no rodapé.</li>` : ""}
<li><b>Mensagens que nos enviares</b> por email: usamos o teu endereço e o conteúdo apenas para te responder.</li></ul>
<p>Se vierem a existir <b>alertas de preço por email</b>, pediremos o teu endereço e o produto, com o teu consentimento, e poderás cancelar a qualquer momento. Atualizaremos esta política antes de ativar essa função.</p>
<h2>3. Finalidades e fundamentos legais</h2>
<ul><li>Funcionamento e segurança do site: interesse legítimo.</li>
${ANALYTICS ? `<li>Estatísticas de utilização: consentimento (podes retirá-lo a qualquer momento).</li>` : ""}
<li>Responder a pedidos que nos enviares: execução de diligências a pedido do titular / interesse legítimo.</li>
<li>Estatísticas e publicidade, se forem ativadas: apenas com o teu consentimento.</li></ul>
<h2>4. Com quem partilhamos</h2>
<p>Usamos a Cloudflare, Inc. para alojamento e entrega do site, o que pode implicar tratamento de dados fora do Espaço Económico Europeu, com as garantias previstas no RGPD. Quando clicas num link de uma loja, passas para o site dessa loja, que tem a sua própria política de privacidade. Não vendemos dados pessoais.</p>
<h2>5. Conservação</h2>
<p>Os dados técnicos são conservados apenas o tempo necessário para a segurança e o funcionamento do serviço. Os emails que nos enviares são conservados enquanto for necessário para tratar o teu pedido.</p>
<h2>6. Os teus direitos</h2>
<p>Podes pedir acesso, retificação, apagamento, limitação, portabilidade ou opor-te ao tratamento dos teus dados, e retirar um consentimento a qualquer momento, escrevendo para <a href="mailto:${mail}">${mail}</a>. Tens ainda o direito de apresentar reclamação à Comissão Nacional de Proteção de Dados (<a href="https://www.cnpd.pt" rel="noopener">cnpd.pt</a>).</p>
<h2>7. Alterações</h2>
<p>Podemos atualizar esta política. A data da última atualização está sempre no topo.</p>`,
    },
    {
      slug: "cookies", title: "Cookies e armazenamento local",
      desc: `Que cookies e armazenamento local o ${BRAND} usa, e como os podes controlar.`,
      html: `${upd}
<p>${ANALYTICS ? `O ${BRAND} usa <b>estatísticas (Google Analytics via Firebase) apenas se aceitares</b> no aviso que aparece na primeira visita. Não usamos cookies de publicidade. Além disso, usamos` : `Neste momento o ${BRAND} <b>não usa cookies de publicidade nem de estatísticas</b>. Usamos apenas`} o armazenamento local do teu browser para guardar escolhas que fazes, para o site se lembrar delas:</p>
<table><thead><tr><th>Nome</th><th>Para que serve</th><th>Duração</th></tr></thead><tbody>
<tr><td><code>theme</code></td><td>Tema claro ou escuro</td><td>Até o apagares</td></tr>
<tr><td><code>fav</code></td><td>Os teus telemóveis favoritos</td><td>Até o apagares</td></tr>
<tr><td><code>alerts</code></td><td>Os alertas de preço que escolheste</td><td>Até o apagares</td></tr>
<tr><td><code>cmp</code></td><td>Telemóveis selecionados para comparar</td><td>Até fechares o separador</td></tr>
${ANALYTICS ? `<tr><td><code>consent-analytics</code></td><td>A tua escolha sobre as estatísticas</td><td>Até a apagares</td></tr>
<tr><td><code>_ga</code>, <code>_ga_*</code></td><td>Estatísticas do Google Analytics (só se aceitares)</td><td>Até 2 anos</td></tr>` : ""}
</tbody></table>
<p>Estes dados ficam só no teu dispositivo, são pedidos por ti ao usares estas funções e não são usados para te seguir.</p>
<h2>Cookies de terceiros</h2>
<p>Se clicares num link de uma loja, a loja ou a rede de afiliados pode definir cookies no teu dispositivo para registar a compra. Esses cookies são geridos por eles; consulta as respetivas políticas.</p>
${ANALYTICS ? `<h2>Estatísticas</h2>
<p>Só carregamos o Google Analytics depois de aceitares. Podes alterar a escolha em qualquer altura em “Gerir cookies”, no rodapé de cada página.</p>` : `<h2>Se vierem a existir estatísticas ou anúncios</h2>
<p>Só os ativaremos depois de te pedir consentimento, e poderás recusá-los ou alterar a escolha a qualquer momento.</p>`}
<h2>Como apagar</h2>
<p>Podes apagar o armazenamento local e os cookies nas definições do teu browser.</p>`,
    },
    {
      slug: "termos", title: "Termos de utilização",
      desc: `Condições de utilização do ${BRAND}: informação indicativa, links para lojas e limites de responsabilidade.`,
      html: `${upd}
<h2>1. Natureza do serviço</h2>
<p>O ${BRAND} é um serviço de comparação de preços. <b>Não vendemos produtos</b>: a compra é feita diretamente nas lojas, em ${SITE.replace(/^https?:\/\//, "")} apenas encontras informação.</p>
<h2>2. Informação indicativa</h2>
<p>Preços, portes, disponibilidade e especificações são fornecidos pelas lojas ou obtidos de fontes públicas e podem conter erros ou estar desatualizados. O preço e as condições que valem são os do site da loja no momento da compra.</p>
<h2>3. Pontuações e vencedores</h2>
<p>As pontuações e o “vencedor” das comparações resultam de um critério próprio, descrito em cada página, e são meramente informativos. Não constituem aconselhamento.</p>
<h2>4. Links externos</h2>
<p>Não controlamos os sites das lojas nem somos responsáveis pelo seu conteúdo, produtos ou práticas.</p>
<h2>5. Propriedade intelectual</h2>
<p>Os textos, o design e o código do site pertencem ao responsável, salvo indicação em contrário. As marcas e imagens de produtos pertencem aos respetivos titulares.</p>
<h2>6. Lei aplicável e litígios</h2>
<p>Estes termos regem-se pela lei portuguesa. Para litígios de consumo relativos às tuas compras, contacta a loja e, se necessário, uma entidade de resolução alternativa de litígios (consulta o <a href="https://www.consumidor.gov.pt" rel="noopener">Portal do Consumidor</a>).</p>
<h2>7. Responsável</h2>
<p>${who}. Contacto: <a href="mailto:${mail}">${mail}</a>.</p>`,
    },
    {
      slug: "contacto", title: "Contacto",
      desc: `Fala com a equipa do ${BRAND}: dúvidas, correções de preços e pedidos de lojas.`,
      html: `<p>Tens uma dúvida, encontraste um preço errado ou és uma loja e queres corrigir informação? Escreve-nos:</p>
<p><a class="btn" href="mailto:${mail}">${mail}</a></p>
<p>${who}.</p>`,
    },
  ];
};
