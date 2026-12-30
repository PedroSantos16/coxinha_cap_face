/**
 * Porção no Corre (29/12/2026, pedido do Pedro): a tela /corre/ só abre para quem digita o cupom
 * dos motoboys. O cupom é conferido aqui, no servidor; o site nunca recebe a resposta certa.
 * Cupom e validade vêm das variáveis CORRE_CUPOM e CORRE_DIAS do projeto no Cloudflare (padrão CORRE e 7 dias).
 * Acertou: grava o passe (cookie) e a tela abre. Trocar o cupom invalida os passes antigos.
 */
const PADRAO = 'CORRE';

export const normalizar = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, '');

export async function passe(cupom) {
  const dados = new TextEncoder().encode('porcao-no-corre:' + normalizar(cupom));
  const h = await crypto.subtle.digest('SHA-256', dados);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

export const cupomCerto = (env) => normalizar((env && env.CORRE_CUPOM) || PADRAO);

export function diasValidos(env) {
  const d = Number.parseInt(env && env.CORRE_DIAS, 10);
  return Number.isFinite(d) && d > 0 && d <= 60 ? d : 7;
}

export async function cookieDoPasse(env) {
  return `corre=${await passe(cupomCerto(env))}; Max-Age=${diasValidos(env) * 86400}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

async function lerCupom(request) {
  const tipo = request.headers.get('content-type') || '';
  try {
    if (tipo.includes('application/json')) return (await request.json()).cupom;
    const f = await request.formData();
    return f.get('cupom');
  } catch { return ''; }
}

export async function onRequestPost({ request, env }) {
  const cupom = normalizar(await lerCupom(request));
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (!cupom || cupom.length > 30 || cupom !== cupomCerto(env)) {
    return new Response(JSON.stringify({ ok: false }), { status: 401, headers });
  }
  headers['Set-Cookie'] = await cookieDoPasse(env);
  return new Response(JSON.stringify({ ok: true, ir: '/corre/' }), { status: 200, headers });
}
