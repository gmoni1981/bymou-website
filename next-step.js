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

  const services = {
    1: ['Brand launch', "For founders building something from the ground up. We'll discuss your positioning, visual identity, packaging and launch priorities."],
    2: ['Brand growth', "For established brands ready for their next chapter. We'll discuss your current positioning, campaigns, website and opportunities for growth."],
    3: ['Creative partnership', "For teams looking for ongoing creative direction, advertising, motion, content and digital design. We'll discuss how BYMOU can support your team."]
  };
  const service = time.elements.service;
  const clock = time.elements.time;
  const days = document.querySelector('#appointment-days');
  const monthLabel = document.querySelector('#appointment-month');
  const previous = document.querySelector('#appointment-prev');
  const next = document.querySelector('#appointment-next');
  const proceed = document.querySelector('#appointment-continue');
  const dateKey = date => [date.getFullYear(), date.getMonth()+1, date.getDate()].map(n => String(n).padStart(2,'0')).join('-');
  let month;

  function describeService() {
    const [title, description] = services[service.value];
    document.querySelector('#appointment-intent').textContent = title;
    document.querySelector('#appointment-description').textContent = description;
  }

  function updateContinue() {
    proceed.disabled = !time.elements.date.value || !clock.value;
  }

  function renderMonth(focusDate) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const selected = time.elements.date.value;
    previous.disabled = month <= monthStart;
    monthLabel.textContent = month.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    days.replaceChildren();
    for(const label of ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']){
      const weekday = document.createElement('span');
      weekday.textContent = label;
      days.append(weekday);
    }
    for(let n=0;n<(month.getDay()+6)%7;n++) days.append(document.createElement('span'));
    const total = new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
    for(let day=1;day<=total;day++){
      const date = new Date(month.getFullYear(),month.getMonth(),day);
      const key = dateKey(date);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = day;
      button.disabled = key < dateKey(now);
      button.setAttribute('aria-label',date.toLocaleDateString(undefined,{dateStyle:'full'}));
      button.setAttribute('aria-pressed',String(key===selected));
      button.addEventListener('click', () => {
        time.elements.date.value = key;
        renderMonth(key);
        updateContinue();
      });
      days.append(button);
      if(key===focusDate) button.focus({preventScroll:true});
    }
  }

  for(let minutes=0;minutes<1440;minutes+=15){
    const value = [Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
    clock.add(new Option(value,value));
  }
  previous.addEventListener('click',()=>{month.setMonth(month.getMonth()-1);renderMonth();});
  next.addEventListener('click',()=>{month.setMonth(month.getMonth()+1);renderMonth();});
  clock.addEventListener('change',updateContinue);
  service.addEventListener('change',describeService);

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

  document.querySelectorAll('[data-intent], #appointment-book').forEach(row => row.addEventListener('click', () => {
    if (busy) return;
    source = row;
    form.reset();
    time.reset();
    const today = new Date();
    month = new Date(today.getFullYear(),today.getMonth(),1);
    service.value = row.dataset.intent || '1';
    document.querySelector('#appointment-service').hidden = Boolean(row.dataset.intent);
    time.elements.zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    describeService();
    renderMonth();
    updateContinue();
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
    monthLabel.setAttribute("tabindex","-1");
    monthLabel.focus({preventScroll:true});
  });
  time.addEventListener('submit', event => {
    event.preventDefault();
    if (proceed.disabled) return;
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
    const brief = {...Object.fromEntries(new FormData(form)), intent:service.value, preferred};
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
