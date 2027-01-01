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

const intents = {'1':'Building a brand','2':'Growing a brand','3':'Creative partnership'};
function validateEnquiry(brief, kind) {
  if (!plain(brief)) return;
  const fields = {name:90,email:160,company:110,site:220,goal:1200,services:220,timeline:220,budget:220,funding:50,intent:1};
  if (kind === 'introduction') fields.preferred = 220;
  if (Object.keys(brief).some(key => !Object.hasOwn(fields,key))) return;
  const clean = {};
  for (const [key, max] of Object.entries(fields)) {
    const value = brief[key];
    if (typeof value !== 'string' || value.length > max || /[\x00-\x1f\x7f]/.test(value) && key !== 'goal') return;
    clean[key] = value.trim();
    if (!clean[key] && key !== 'site') return;
  }
  if (!emailOK(clean.email) || !Object.hasOwn(intents,clean.intent) ||
      !['Yes, ready to commission','Funding or approval pending','Still exploring'].includes(clean.funding)) return;
  return clean;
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
  if (!plain(input) || Object.keys(input).some(k => !['token','requestId','brief','kind'].includes(k))) return reply(400);
  const {token,requestId,kind} = input;
  if (kind !== undefined && !['enquiry','introduction'].includes(kind)) return reply(400);
  const brief = kind ? validateEnquiry(input.brief,kind) : validate(input.brief);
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

    const enquiryEntries = kind && [
      ['Project enquiry',[intents[brief.intent],brief.name,brief.company,brief.email,brief.site]],
      ['Objective',[brief.goal]], ['Services',[brief.services]], ['Timeline',[brief.timeline]],
      ['Budget',[brief.budget]], ['Funding',[brief.funding]],
      ...(kind === 'introduction' ? [['15-minute introduction requested — awaiting owner confirmation',[brief.preferred]]] : [])
    ];
    const text = (enquiryEntries || entries(brief)).map(([heading,values],i) =>
      '0'+(i+1)+'  '+heading.toUpperCase()+'\n'+(values.filter(Boolean).join('\n') || 'Not provided')
    ).join('\n\n');
    const result = await fetch('https://api.resend.com/emails',{
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_API_KEY,
        'Idempotency-Key':'bymou-discovery/'+requestId},
      body:JSON.stringify({
        from:'BYMOU Studio <studio@bymou.space>',
        to:['mou@bymou.space'], reply_to:brief.email,
        subject:(kind === 'introduction' ? 'BYMOU Introduction Request — ' : 'BYMOU Discovery — ')+(brief.company || brief.name), text
      })
    });
    if (!result.ok) return reply(result.status === 429 ? 429 : 502);
    const {id} = await result.json();
    if (typeof id !== 'string' || !id.trim()) return reply(502);
    if (kind) {
      const acknowledgement = await fetch('https://api.resend.com/emails',{
        method:'POST', redirect:'manual', signal:AbortSignal.timeout(12000),
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_API_KEY,
          'Idempotency-Key':'bymou-discovery-ack/'+requestId},
        body:JSON.stringify({
          from:'BYMOU Studio <studio@bymou.space>', to:[brief.email], reply_to:'mou@bymou.space',
          subject:kind === 'introduction' ? 'BYMOU — Introduction requested' : 'BYMOU — Enquiry received',
          text:kind === 'introduction' ?
            'Thank you for requesting a 15-minute introduction. Your preferred times are '+brief.preferred+'. Your appointment is pending until BYMOU confirms it by email.' :
            'Thank you for telling BYMOU about your project. Your enquiry has been received. You can request a 15-minute introduction on the enquiry page.'
        })
      });
      if (!acknowledgement.ok) return reply(502);
    }
    return reply(200,{accepted:true});
  } catch {
    // Never expose provider responses, secrets or private answers in logs or to the browser.
    return reply(503);
  }
}
