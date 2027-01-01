(() => {
  const dialog = document.querySelector('#next-dialog');
  const time = document.querySelector('#appointment-time');
  const form = document.querySelector('#next-form');
  const done = document.querySelector('#appointment-done');
  const summary = document.querySelector('#appointment-summary');
  const status = document.querySelector('#next-status');
  const retry = document.querySelector('#next-retry');
  const send = form.querySelector('[type=submit]');
  let source, preferred, token, widget, challenge, script, id, fingerprint, busy;
  let generation = 0;
  let verificationTimer;

  function loadChallenge() {
    if (window.turnstile) return Promise.resolve();
    return script ||= new Promise((resolve, reject) => {
      const element = document.createElement('script');
      const fail = () => { clearTimeout(timer); element.remove(); reject(Error()); };
      const timer = setTimeout(fail, 30000);
      element.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      element.async = true;
      element.onload = () => { clearTimeout(timer); resolve(); };
      element.onerror = fail;
      document.head.append(element);
    }).catch(error => { script = undefined; throw error; });
  }

  function warmup() {
    return challenge ||= Promise.all([
      fetch('/api/discovery', {signal:AbortSignal.timeout(12000)}).then(response => {
        if (!response.ok) throw Error();
        return response.json();
      }),
      loadChallenge()
    ]).catch(error => { challenge = undefined; throw error; });
  }

  function resetVerification() {
    generation++;
    clearTimeout(verificationTimer);
    if (widget !== undefined) window.turnstile.remove(widget);
    widget = token = undefined;
    send.disabled = true;
  }

  async function verify() {
    resetVerification();
    const current = generation;
    retry.hidden = true;
    status.textContent = 'Loading secure verification…';
    const fail = () => {
      if (current !== generation) return;
      clearTimeout(verificationTimer);
      token = undefined;
      send.disabled = true;
      status.textContent = 'Verification could not finish. Please retry.';
      retry.hidden = false;
    };
    try {
      const [{sitekey}] = await warmup();
      if (current !== generation) return;
      status.textContent = 'Complete the security check to send your request.';
      verificationTimer = setTimeout(fail, 45000);
      widget = window.turnstile.render('#next-verification', {
        sitekey, action:'discovery', theme:'dark', size:'flexible', appearance:'always',
        'response-field':false, retry:'never',
        callback: value => {
          if (current !== generation) return;
          clearTimeout(verificationTimer);
          token = value;
          status.textContent = '';
          send.disabled = false;
        },
        'error-callback':fail, 'expired-callback':fail, 'timeout-callback':fail
      });
    } catch { fail(); }
  }

  document.querySelectorAll('[data-intent]').forEach(row => row.addEventListener('click', () => {
    if (busy) return;
    source = row;
    form.reset();
    time.reset();
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    time.elements.date.min = today.toISOString().slice(0,10);
    time.elements.zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    document.querySelector('#appointment-intent').textContent = row.querySelector('strong').textContent;
    id = fingerprint = undefined;
    done.hidden = form.hidden = summary.hidden = true;
    time.hidden = false;
    document.documentElement.classList.add('appointment-open');
    dialog.showModal();
    warmup().catch(() => {});
  }));

  document.querySelector('.appointment-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('appointment-open');
    resetVerification();
    source?.focus({preventScroll:true});
  });
  document.querySelector('#appointment-back').addEventListener('click', event => {
    event.stopPropagation();
    form.hidden = summary.hidden = true;
    time.hidden = false;
    resetVerification();
    dialog.scrollTop = 0;
    time.elements.date.focus({preventScroll:true});
  });
  time.addEventListener('submit', event => {
    event.preventDefault();
    const {date,time:clock,zone} = Object.fromEntries(new FormData(time));
    preferred = date + ' at ' + clock + ' (' + zone.trim() + ')';
    summary.textContent = 'Preferred time · ' + preferred;
    summary.hidden = form.hidden = false;
    time.hidden = true;
    dialog.scrollTop = 0;
    form.elements.name.focus({preventScroll:true});
    verify();
  });
  retry.addEventListener('click', verify);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!token || busy) return;
    const brief = {...Object.fromEntries(new FormData(form)), intent:source.dataset.intent, preferred};
    const snapshot = JSON.stringify(brief);
    if (snapshot !== fingerprint) { fingerprint = snapshot; id = crypto.randomUUID(); }
    busy = send.disabled = true;
    status.textContent = 'Sending your request…';
    try {
      const response = await fetch('/api/discovery', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(35000),
        body:JSON.stringify({token,requestId:id,kind:'introduction',brief})
      });
      if (!response.ok || !(await response.json()).accepted) throw Error();
      resetVerification();
      form.hidden = true;
      done.hidden = false;
      if (dialog.open) done.focus();
    } catch {
      resetVerification();
      status.textContent = 'Sending could not be confirmed. Retry verification to try again.';
      retry.hidden = false;
    } finally { busy = false; }
  });
})();
