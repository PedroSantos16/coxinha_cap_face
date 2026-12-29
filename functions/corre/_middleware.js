/**
 * Porção no Corre (29/12/2026): a tela /corre/ só abre com o passe do cupom.
 * - coxinhadahora.com.br/corre (sem a barra no fim, maiúsculas ou minúsculas) é o cupom no endereço:
 *   enquanto o cupom for CORRE, libera o passe e abre a tela sem digitar nada.
 * - Sem o passe, quem abre /corre/ volta para o site com a janela do cupom aberta.
 */
import { passe, cupomCerto, cookieDoPasse } from '../api/corre.js';

function lerCookie(request, nome) {
  const c = request.headers.get('cookie') || '';
  const m = c.split(/;\s*/).find((p) => p.startsWith(nome + '='));
  return m ? m.slice(nome.length + 1) : '';
}

const SEM_CACHE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export async function onRequest({ request, env, next }) {
  const caminho = new URL(request.url).pathname;
  if (caminho.toLowerCase() === '/corre' && cupomCerto(env) === 'CORRE') {
    return new Response(null, { status: 302, headers: { ...SEM_CACHE, Location: '/corre/', 'Set-Cookie': await cookieDoPasse(env) } });
  }
  if (lerCookie(request, 'corre') !== await passe(cupomCerto(env))) {
    return new Response(null, { status: 302, headers: { ...SEM_CACHE, Location: '/?corre' } });
  }
  const r = await next();
  const resp = new Response(r.body, r);
  resp.headers.set('Cache-Control', 'private, no-store');
  resp.headers.set('X-Robots-Tag', 'noindex');
  return resp;
}
