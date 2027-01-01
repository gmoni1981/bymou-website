
(() => {
 const form = document.querySelector('#next-form');
 const rows = [...document.querySelectorAll('[data-intent]')];
 const fields = document.querySelector('#next-fields');
 const booking = document.querySelector('#next-booking');
 const request = document.querySelector('#next-request');
 const retry = document.querySelector('#next-retry');
 const status = document.querySelector('#next-status');
 const send = form.querySelector('[type=submit]');
 let widget, token, intent, brief, busy, stage = 'enquiry', id, script;
 async function verify() {
   token = ''; send.disabled = true; retry.hidden = true;
   status.textContent = 'Preparing secure verification…';
   const fail = () => { token = ''; send.disabled = true; retry.hidden = false; status.textContent = 'Verification unavailable. Please retry.'; };
   try {
     const response = await fetch('/api/discovery', {signal:AbortSignal.timeout(10000)});
     if (!response.ok) throw Error();
     const {sitekey} = await response.json();
     script ||= new Promise((resolve,reject) => {
       const element = document.createElement('script');
       const timer = setTimeout(() => { element.remove(); reject(); },15000);
       element.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
       element.onload = () => {clearTimeout(timer); resolve();};
       element.onerror = () => {clearTimeout(timer); element.remove(); reject();};
       document.head.append(element);
     }).catch(() => {script = null; throw Error();});
     await script;
     if (widget !== undefined) window.turnstile.remove(widget);
     widget = window.turnstile.render('#next-verification', {sitekey, action:'discovery', theme:'dark', appearance:'interaction-only', 'response-field':false,
       callback: value => {token = value; send.disabled = false; status.textContent = '';},
       'error-callback':fail, 'expired-callback':fail, 'timeout-callback':fail});
   } catch {fail();}
 }
 rows.forEach(row => row.addEventListener('click', () => {
   if (busy) return;
   const open = form.hidden || intent !== row.dataset.intent;
   rows.forEach(button => button.setAttribute('aria-expanded', String(open && button === row)));
   if (!open) {form.hidden = true; return;}
   intent = row.dataset.intent;
   form.hidden = fields.hidden = false;
   booking.hidden = request.hidden = true;
   form.elements.preferred.required = false;
   form.elements.preferred.disabled = true;
   stage = 'enquiry'; id = undefined;
   send.hidden = false; send.textContent = 'Send enquiry ↗';
   form.elements.name.focus();
   if (!token) verify();
 }));
 retry.addEventListener('click',verify);
 request.addEventListener('click', () => {
   stage = 'introduction'; id = undefined;
   request.hidden = fields.hidden = true;
   booking.hidden = send.hidden = false;
   form.elements.preferred.disabled = false;
   form.elements.preferred.required = true;
   form.elements.preferred.focus();
   send.textContent = 'Send introduction request ↗';
   verify();
 });
 form.addEventListener('submit', async event => {
   event.preventDefault();
   if (busy || !token) return;
   busy = send.disabled = true;
   status.textContent = 'Sending…';
   const data = Object.fromEntries(new FormData(form));
   const payload = stage === 'enquiry' ? {...data,intent} : {...brief,preferred:data.preferred};
   try {
     const response = await fetch('/api/discovery', {method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(35000),
       body:JSON.stringify({token, requestId:id ||= crypto.randomUUID(), kind:stage, brief:payload})});
     if (!response.ok || !(await response.json()).accepted) throw Error();
     token = '';
     window.turnstile.remove(widget); widget = undefined;
     brief = payload;
     send.hidden = fields.hidden = booking.hidden = true;
     request.hidden = stage !== 'enquiry';
     status.textContent = stage === 'enquiry' ? 'Enquiry received. You can now request an introduction.' : 'Introduction requested. BYMOU will confirm the time by email.';
     if (!request.hidden) request.focus();
   } catch {
     token = ''; status.textContent = 'Sending could not be confirmed. Retry verification to try again.';
     retry.hidden = false;
   } finally {busy = false;}
 });
})();
