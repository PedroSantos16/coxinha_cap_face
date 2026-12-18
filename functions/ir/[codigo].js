/**
 * Links que contam cliques (18/12/2026, pedido do Pedro): coxinhadahora.com.br/ir/<código>.
 * Conta um clique do código no dia (banco da intranet, tabela mkt_cliques) e manda a pessoa para o destino
 * cadastrado na intranet (Estoque CDH > Marketing > Site próprio > Cadastro de origens), sempre com ?s=<código>,
 * para o Cardápio Web gravar a origem no pedido. Código sem cadastro vai para a página inicial com ?s=<código>.
 * Prévia de link (WhatsApp, Instagram, robôs) e HEAD não contam. Falha no banco nunca impede o redirecionamento.
 */
const LOJAS = { BL: 'belenzinho_lojazonaleste', CS: 'coxinha_da_hora_cursino', IM: 'coxinha_da_hora', LP: 'coxinha_da_hora__lapa', VP: 'coxinha_da_hora_vila_prudente' };
const ROBO = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|skype|discord|embedly|vkshare|pinterest|curl|wget|python|headless/i;

export function limpar(c) {
  const x = String(c || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return x.length >= 2 && x.length <= 60 ? x : null;
}

export function destino(origem, codigo, base) {
  const s = '?s=' + encodeURIComponent(codigo);
  const slug = origem && origem.loja ? LOJAS[origem.loja] : null;
  if (origem && slug && origem.destino === 'balcao') return `https://balcao.cardapioweb.com/${slug}${s}`;
  if (origem && slug && origem.destino === 'delivery') return `https://app.cardapioweb.com/${slug}${s}`;
  return new URL('/' + s, base).toString();
}

const diaBrasilia = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);

export async function onRequest({ request, params, env, waitUntil }) {
  const codigo = limpar(params.codigo);
  if (!codigo) return Response.redirect(new URL('/', request.url).toString(), 302);
  let origem = null;
  try {
    if (env.DB) origem = await env.DB.prepare('SELECT loja, destino FROM mkt_origens WHERE codigo = ?').bind(codigo).first();
  } catch { origem = null; }
  const conta = request.method === 'GET' && !ROBO.test(request.headers.get('user-agent') || '');
  if (conta && env.DB) {
    const gravar = env.DB.prepare(`INSERT INTO mkt_cliques (dia, codigo, cliques) VALUES (?, ?, 1)
      ON CONFLICT(dia, codigo) DO UPDATE SET cliques = cliques + 1`).bind(diaBrasilia(Date.now()), codigo).run().catch(() => null);
    if (waitUntil) waitUntil(gravar); else await gravar;
  }
  return new Response(null, { status: 302, headers: { Location: destino(origem, codigo, request.url), 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
