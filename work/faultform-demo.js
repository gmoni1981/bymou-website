(() => {
  const demo = document.querySelector('#interactive-demo');
  if (!demo) return;
  const stage = demo.querySelector('.ff-demo-stage');
  const verdict = demo.querySelector('[data-verdict]');
  const log = demo.querySelector('[data-log]');
  const summary = demo.querySelector('[data-summary]');
  const original = demo.querySelector('[data-run]');
  const corrected = demo.querySelector('[data-corrected]');
  const steps = [...demo.querySelectorAll('.ff-demo-trace li')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const initial = [
    ['Received','Refund request received for order #042.'],
    ['Located','Order #042 found.']
  ];
  const results = {
    original: [...initial,
      ['Missing check','Prior refund was never checked.','fault'],
      ['Duplicate approved','Original agent approved a second refund.','fault'],
      ['Policy violated','FAIL — At-most-once refund policy violated.','fault']],
    corrected: [...initial,
      ['Prior refund found','Existing refund detected for order #042.'],
      ['Duplicate blocked','Corrected agent blocked the second refund.'],
      ['Verified','PASS — At-most-once refund policy satisfied.']]
  };
  let failed = false;
  async function run(kind) {
    if (stage.hasAttribute('data-running') || (kind === 'corrected' && !failed)) return;
    stage.setAttribute('data-running','');
    original.disabled = corrected.disabled = true;
    verdict.dataset.verdict = 'ready';
    verdict.textContent = kind === 'original' ? 'Running original test' : 'Running corrected test';
    summary.textContent = 'Inspecting the simulated decision trace.';
    log.replaceChildren();
    for (const step of steps) {
      step.removeAttribute('data-state');
      step.querySelector('small').textContent = 'Waiting';
    }
    for (const [i,[label,message,state='complete']] of results[kind].entries()) {
      if (!motion.matches) await new Promise(resolve => setTimeout(resolve,320));
      steps[i].dataset.state = state;
      steps[i].querySelector('small').textContent = label;
      const entry = document.createElement('li');
      entry.textContent = message;
      log.append(entry);
    }
    const pass = kind === 'corrected';
    verdict.dataset.verdict = pass ? 'pass' : 'fail';
    verdict.textContent = pass ? 'PASS' : 'FAIL';
    summary.textContent = pass ? 'The corrected agent detected an existing refund and blocked the duplicate.' : 'The missing refund check allowed a duplicate approval.';
    if (!pass) failed = true;
    stage.removeAttribute('data-running');
    original.disabled = false;
    corrected.disabled = !failed;
  }
  original.addEventListener('click',() => run('original'));
  corrected.addEventListener('click',() => run('corrected'));
  stage.addEventListener('pointermove',event => {
    if (motion.matches || event.pointerType !== 'mouse') return;
    const box = stage.getBoundingClientRect();
    stage.style.setProperty('--grid-x',((event.clientX-box.left)/box.width*12)+'px');
    stage.style.setProperty('--grid-y',((event.clientY-box.top)/box.height*12)+'px');
  });
  original.disabled = false;
})();
