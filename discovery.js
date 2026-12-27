import {choices, groups, entries, emailOK, budgetLabel} from './discovery-model.js';
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const form = $('#brief'), sections = Array.from(form.querySelectorAll('section'));
  function populate(group, options) {
    const key = group.dataset.options;
    for (const value of options) {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = key === 'work' ? 'checkbox' : 'radio';
      input.name = key;
      input.value = value;
      label.append(input, value);
      group.append(label);
    }
  }
  for (const group of form.querySelectorAll('fieldset')) populate(group,choices[group.dataset.options]);
  for (const [category,options] of groups) {
    const group = document.createElement('fieldset'), title = document.createElement('legend');
    group.className = options.length > 1 ? 'many' : '';
    group.dataset.options = 'work';
    title.textContent = category;
    group.append(title);
    populate(group,options);
    $('#services').append(group);
  }

  let position = -1, editing = false, sending = false;
  const reviewIndex = sections.length - 1;
  const start = $('#start'), next = $('#next'), send = $('#send');
  const clearError = () => {
    $('#problem').textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach(input => {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    });
  };
  const sync = () => {
    const extra = form.elements.challengeExtra;
    extra.closest('label').hidden = extra.disabled = form.elements.challenge.value !== 'Other';
    const currency = form.elements.currency.value, budget = $('[data-options=budget]');
    budget.hidden = !currency;
    if (currency && budget.dataset.currency !== currency) {
      budget.dataset.currency = currency;
      for (const item of form.elements.budget) {
        item.checked = false;
        item.nextSibling.textContent = budgetLabel(currency,item.value);
      }
    }
    const product = form.elements.product.value;
    $('#count').textContent = product.length + ' / 600';
    if (position === 3 && !editing) next.textContent = product.trim() ? 'Next' : 'Skip';
  };

  function valid(index) {
    const section = sections[index];
    let target, message;
    if (index === 0) {
      for (const input of section.querySelectorAll('input[required]')) {
        input.value = input.value.trim();
        if (!input.checkValidity() || (input.type === 'email' && !emailOK(input.value))) {
          target = input;
          message = input.name === 'name' ? 'Please enter your name.' : 'Please enter a valid email address.';
          break;
        }
      }
    } else {
      for (const fieldset of section.querySelectorAll('fieldset')) {
        const key = fieldset.dataset.options;
        if (fieldset.hidden || form.querySelector('[name="'+key+'"]:checked')) continue;
        target = fieldset.querySelector('input');
        message = {
          work:'Choose a service or select the guidance option.',
          currency:'Select USD, EUR or GBP.',
          budget:'Choose a budget range or select the option to discuss it.',
          support:'Choose one-time, monthly support or both.',
          timeline:'Choose a start date.'
        }[key] || 'Choose one answer to continue.';
        break;
      }
    }
    if (!target) return true;
    target.setAttribute('aria-invalid','true');
    target.setAttribute('aria-describedby','problem');
    $('#problem').textContent = message;
    target.focus();
    $('#problem').scrollIntoView({block:'nearest'});
    return false;
  }

  function answers() {
    const data = new FormData(form);
    const result = {};
    for (const [key, value] of data) {
      if (key !== 'work' && key !== 'cf-turnstile-response') result[key] = value.trim();
    }
    result.work = data.getAll('work');
    return result;
  }
  function review() {
    const wrap = $('#answers');
    wrap.replaceChildren();
    entries(answers()).forEach(([label,values],i) => {
      const answer = values.filter(Boolean).join('\n');
      const row = document.createElement('div'), title = document.createElement('strong');
      const copy = document.createElement('span'), edit = document.createElement('button');
      title.textContent = label;
      edit.textContent = 'Edit';
      edit.type = 'button';
      edit.setAttribute('aria-label','Edit ' + label.toLowerCase());
      edit.onclick = () => { editing = true; show(i); };
      copy.textContent = answer || 'Skipped';
      row.append(title, edit, copy);
      wrap.append(row);
    });
    verify();
  }
  function show(index) {
    position = index;
    clearError();
    const last = index === reviewIndex;
    $('#intro').hidden = index !== -1;
    $('#journey').hidden = index === -1;
    sections.forEach((section,i) => section.hidden = i !== index);
    stopVerification();
    $('#step').textContent = last ? 'Review' : '0' + (index+1) + ' / 08';
    $('progress').value = Math.max(1,Math.min(index+1,reviewIndex));
    send.hidden = !last;
    next.hidden = last;
    next.textContent = index === reviewIndex-1 || editing ? 'Review' : 'Next';
    sync();
    if (last) review();
    (index === -1 ? $('h1') : sections[index].querySelector('h2')).focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  start.hidden = false;
  start.onclick = () => show(0);
  form.oninput = () => { clearError(); sync(); };
  form.onchange = sync;
  form.onsubmit = e => {
    e.preventDefault();
    if (sending || position < 0 || position >= reviewIndex || !valid(position)) return;
    const go = editing ? reviewIndex : position+1;
    editing = false;
    show(go);
  };
  $('#back').onclick = () => { editing = false; show(position-1); };
  const notice = $('#notice'), retry = $('#retry'), endpoint = '/api/discovery';
  let generation = 0, scriptReady, widget, token = '', attempt;
  function stopVerification() {
    generation++;
    if (widget != null) window.turnstile.remove(widget);
    widget = null;
    token = '';
    send.disabled = retry.hidden = true;
    notice.textContent = '';
  }
  function loadChallenge() {
    if (window.turnstile) return Promise.resolve();
    if (!scriptReady) scriptReady = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      const timer = setTimeout(() => script.onerror(), 15000);
      script.onload = () => { clearTimeout(timer); resolve(); };
      script.onerror = () => { clearTimeout(timer); script.remove(); scriptReady = null; reject(new Error('verification')); };
      document.head.append(script);
    });
    return scriptReady;
  }
  async function verify() {
    stopVerification();
    const current = generation;
    const fail = () => {
      if (current !== generation || sending) return;
      token = '';
      send.disabled = true;
      notice.textContent = 'Verification unavailable or expired. Please try again.';
      retry.hidden = false;
    };
    if (location.protocol === 'file:') {
      notice.textContent = 'Offline preview only. Sending is disabled.';
      return;
    }
    notice.textContent = 'Verifying…';
    try {
      const res = await fetch(endpoint, {cache:'no-store',signal:AbortSignal.timeout(12000)});
      if (!res.ok) throw Error();
      const {sitekey} = await res.json();
      if (!sitekey || current !== generation) return fail();
      await loadChallenge();
      if (current !== generation) return;
      widget = window.turnstile.render('#verification', {
        sitekey, action:'discovery', theme:'dark', size:'flexible', appearance:'interaction-only',
        'response-field':false, retry:'never',
        callback: value => {
          if (generation !== current || sending) return;
          token = value;
          notice.textContent = '';
          retry.hidden = true;
          send.disabled = !value;
        },
        'error-callback':fail, 'expired-callback':fail, 'timeout-callback':fail
      });
    } catch { fail(); }
  }
  retry.onclick = verify;
  send.onclick = async () => {
    if (position !== reviewIndex || !token || sending) return;
    const brief = answers(), body = JSON.stringify(brief);
    if (attempt?.body !== body) attempt = {body,id:crypto.randomUUID()};
    sending = true;
    form.inert = true;
    form.setAttribute('aria-busy','true');
    send.disabled = true;
    send.textContent = 'Sending…';
    clearError();
    let success = false, message = 'Sending couldn’t be confirmed. Your answers are here. Please try again.';
    try {
      const res = await fetch(endpoint,{
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit',
        body:JSON.stringify({brief, token, requestId:attempt.id}), signal:AbortSignal.timeout(25000)
      });
      if (res.status === 400) message = 'Please review your answers and check the email address.';
      if (res.status === 429) message = 'Too many attempts. Please wait before trying again.';
      success = res.ok && (await res.json()).accepted === true;
    } catch { /* No confirmation without a verified provider response. */ }
    sending = false;
    form.inert = false;
    form.removeAttribute('aria-busy');
    send.textContent = 'Send my brief';
    if (!success) {
      $('#problem').textContent = message;
      verify();
      $('#problem').scrollIntoView({block:'center'});
      return;
    }
    stopVerification();
    attempt = null;
    form.reset();
    $('#answers').replaceChildren();
    $('#journey').hidden = true;
    $('#thanks').hidden = false;
    $('#thanks h2').focus();
    window.scrollTo(0,0);
  };
})();
