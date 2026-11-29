(() => {
  const section = document.querySelector('#ultima-identity');
  if (!section) return;
  const stage = section.firstElementChild;
  const sheets = [...stage.children];
  const desktop = matchMedia('(min-width: 901px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)');
  let frame = 0;

  function render() {
    frame = 0;
    if (!desktop.matches) return;
    const distance = -section.getBoundingClientRect().top;
    const progress = Math.max(0, Math.min(sheets.length - 1, distance / stage.clientHeight));
    const start = Math.floor(progress);
    const fraction = Math.max(0, Math.min(1, (progress - start - 0.62) / 0.38));
    const mix = fraction * fraction * (3 - 2 * fraction);
    sheets.forEach((sheet, index) => {
      const outgoing = index === start;
      const opacity = outgoing ? 1 - mix : index === start + 1 ? mix : 0;
      sheet.style.opacity = opacity;
      sheet.style.transform = `translateY(${outgoing ? -18 * mix : 18 * (1 - mix)}px)`;
      sheet.style.visibility = opacity > 0 ? 'visible' : 'hidden';
    });
  }

  function schedule() {
    if (desktop.matches && !frame) frame = requestAnimationFrame(render);
  }

  function syncMode() {
    section.toggleAttribute('data-pinned', desktop.matches);
    if (desktop.matches) {
      sheets.forEach(sheet => { sheet.firstElementChild.loading = 'eager'; });
      render();
    } else {
      sheets.forEach(sheet => {
        sheet.style.removeProperty('opacity');
        sheet.style.removeProperty('transform');
        sheet.style.removeProperty('visibility');
      });
    }
  }

  section.style.setProperty('--ultima-sheet-count', sheets.length);
  desktop.addEventListener('change', syncMode);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  syncMode();
})();
