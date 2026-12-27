import {choices, limits, entries, emailOK} from '../../discovery-model.js';

const headers = {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'};
const reply = (status, body = {accepted:false}) => Response.json(body,{status, headers});
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const allowed = new Set([...Object.keys(choices), ...Object.keys(limits)]);
const multi = new Set(['product','links','details','requirements']);

function validate(data) {
  if (!plain(data) || Object.keys(data).some(k => !allowed.has(k))) return;
  const clean = {};
  for (const [key, max] of Object.entries(limits)) {
    const value = Object.hasOwn(data,key) ? data[key] : '';
    if (typeof value !== 'string' || value.length > max ||
        /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value) ||
        (!multi.has(key) && /[\r\n\u2028\u2029]/.test(value))) return;
    clean[key] = value.trim();
  }
  if (!clean.name || !emailOK(clean.email)) return;
  for (const [key, options] of Object.entries(choices)) {
    const value = data[key];
    if (key === 'work') {
      if (!Array.isArray(value) || !value.length || value.length > options.length ||
          new Set(value).size !== value.length || value.some(v => !options.includes(v))) return;
    } else if (!options.includes(value)) return;
    clean[key] = value;
  }
  if (clean.challenge !== 'Other' && clean.challengeExtra) return;
  return clean;
}

async function readRequest(request) {
  const max = 24576;
  if (!request.body || Number(request.headers.get('Content-Length')) > max) return;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let total = 0, text = '';
  while (true) {
    const {value,done} = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await reader.cancel(); return; }
    text += decoder.decode(value,{stream:true});
  }
  return JSON.parse(text + decoder.decode());
}

export async function onRequest({request,env}) {
  const url = new URL(request.url);
  if (!['GET','POST'].includes(request.method)) return reply(405);
  if (!env.RESEND_API_KEY || !env.TURNSTILE_SECRET_KEY || !env.TURNSTILE_SITE_KEY) return reply(503);
  if (request.method === 'GET') return reply(200,{sitekey:env.TURNSTILE_SITE_KEY});
  if (request.headers.get('Origin') !== url.origin) return reply(403);
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
  let input;
  try { input = await readRequest(request); } catch { return reply(400); }
  if (!plain(input) || Object.keys(input).some(k => !['token','requestId','brief'].includes(k))) return reply(400);
  const {token,requestId} = input, brief = validate(input.brief);
  if (!brief || typeof token !== 'string' || !token.trim() || token.length > 2048 ||
      typeof requestId !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(requestId)) return reply(400);

  try {
    const body = new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token});
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) body.set('remoteip',ip);
    const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST', body, redirect:'manual', signal:AbortSignal.timeout(7000)
    });
    if (!verification.ok) return reply(503);
    const check = await verification.json();
    if (check.success !== true || check.hostname !== url.hostname || check.action !== 'discovery') return reply(403);

    const text = entries(brief).map(([heading,values],i) =>
      '0'+(i+1)+'  '+heading.toUpperCase()+'\n'+(values.filter(Boolean).join('\n') || 'Not provided')
    ).join('\n\n');
    const result = await fetch('https://api.resend.com/emails',{
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_API_KEY,
        'Idempotency-Key':'bymou-discovery/'+requestId},
      body:JSON.stringify({
        from:'BYMOU Studio <studio@bymou.space>',
        to:['mou@bymou.space'], reply_to:brief.email,
        subject:'BYMOU Discovery — '+(brief.company || brief.name), text
      })
    });
    if (!result.ok) return reply(result.status === 429 ? 429 : 502);
    const {id} = await result.json();
    if (typeof id !== 'string' || !id.trim()) return reply(502);
    return reply(200,{accepted:true});
  } catch {
    // Never expose provider responses, secrets or private answers in logs or to the browser.
    return reply(503);
  }
}
