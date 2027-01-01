(() => {
  const track = document.getElementById('process-stages');
  const section = track.closest('#creative-process');
  const spread = section.querySelector('.process-inner');
  const nav = section.querySelector('.process-nav');
  const [previous, next] = nav.querySelectorAll('button');
  const count = nav.querySelector('.process-count');
  const rule = section.querySelector('.process-close');
  const stages = Array.from(track.children);
  const total = stages.length;
  const format = n => String(n).padStart(2, '0');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const move = gsap?.quickSetter(stages, 'x', 'px') || (x => {
    for (const stage of stages) stage.style.transform = 'translateX(' + x + 'px)';
  });
  const ease = gsap?.parseEase('power1.out') || (value => value);
  const clamp = value => Math.max(0, Math.min(1, value));
  let width, capacity, visible, limit, distance, current;
  let pinStart, travel, pinned = false, lastX, lastEntry, inSequence;

  function render(x, entry = 1) {
    if (x === lastX && entry === lastEntry) return;
    lastX = x;
    lastEntry = entry;
    if (pinned) move(-x);
    const position = x / width;
    const index = Math.min(limit, Math.round(position));
    const progress = distance ? x / distance : 0;
    rule.style.setProperty('--process-position', progress * limit / total * 100 + '%');

    stages.forEach((stage, i) => {
      const left = i - position;
      const coverage = Math.min(left + 1, capacity - left);
      const [number, text] = stage.children;
      if (reduced.matches) {
        number.style.opacity = '';
        number.style.transform = text.style.transform = '';
        text.style.opacity = Number(visible === 1 || coverage > .3);
        return;
      }
      // Derive both reveals from geometry so they also unwind on the way back.
      const arrival = clamp(entry * 1.3 - Math.min(i, visible - 1) * .12);
      const numeral = ease(arrival * clamp(coverage / .65));
      const copy = ease(clamp((arrival - .12) / .88) * clamp((coverage - .3) / .6));
      number.style.opacity = numeral;
      number.style.transform = 'translateY(' + (1 - numeral) * 10 + 'px)';
      text.style.opacity = copy;
      text.style.transform = 'translateY(' + (1 - copy) * 12 + 'px)';
    });

    if (index === current) return;
    current = index;
    previous.disabled = index === 0;
    next.disabled = index === limit;
    const range = visible === 1 ? format(index + 1) : format(index + 1) + '–' + format(index + visible);
    count.textContent = range + ' / ' + format(total);
  }

  function followPage() {
    if (reduced.matches) {
      measure();
      return;
    }
    const offset = pinStart - section.getBoundingClientRect().top;
    inSequence = offset >= -1 && offset <= travel + 1;
    const entry = clamp(1 + offset / (innerHeight * .36));
    render(distance * clamp(offset / travel), entry);
  }

  // Lenis advances the page on the GSAP ticker. Read the position after
  // that update in the same frame, only while the section is nearby.
  const proximity = new IntersectionObserver(([entry]) => {
    gsap?.ticker.remove(followPage);
    if (pinned && entry.isIntersecting) {
      followPage();
      gsap?.ticker.add(followPage);
    }
  }, {rootMargin: '40% 0px'});

  function followSwipe() {
    if (!pinned) render(Math.max(0, Math.min(distance, track.scrollLeft)));
  }

  function measure() {
    width = stages[0].getBoundingClientRect().width;
    if (!width) return;
    capacity = track.clientWidth / width;
    visible = Math.floor(capacity + .01);
    limit = total - visible;
    distance = Math.max(0, width * total - track.clientWidth);
    rule.style.setProperty('--process-fraction', visible / total);
    const inset = Math.round((innerHeight - spread.offsetHeight) / 2);
    const canPin = !!move && !reduced.matches && visible > 1 && inset >= 12 && distance > 0;
    const startIndex = current || 0;
    current = lastX = lastEntry = undefined;
    if (canPin) {
      const pad = parseFloat(getComputedStyle(section).paddingTop);
      const scrollPad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      pinStart = inset - pad;
      travel = Math.round(Math.min(distance, innerHeight * 2.15));
      section.style.setProperty('--process-top', inset + 'px');
      section.style.setProperty('--process-travel', travel + 'px');
      section.style.setProperty('--process-anchor', (pinStart - scrollPad) + 'px');
      if (!pinned) {
        pinned = true;
        track.scrollLeft = 0;
        section.classList.add('process-pinned');
        proximity.observe(section);
      }
      followPage();
    } else {
      if (pinned) {
        pinned = false;
        proximity.disconnect();
        gsap?.ticker.remove(followPage);
        section.classList.remove('process-pinned');
        for (const stage of stages) stage.style.transform = '';
        track.scrollLeft = Math.min(distance, startIndex * width);
        // The hero above also collapses when this preference changes.
        if (reduced.matches && inSequence) {
          requestAnimationFrame(() => {
            if (reduced.matches && spread.getBoundingClientRect().bottom < 0) {
              spread.scrollIntoView({block: 'center', behavior: 'instant'});
            }
          });
        }
      }
      followSwipe();
    }
  }

  function go(index) {
    if (index < 0 || index > limit) return;
    const x = index === limit ? distance : index * width;
    if (pinned) {
      const start = scrollY + section.getBoundingClientRect().top - pinStart;
      window.scrollTo({top: start + travel * x / distance, behavior: 'smooth'});
    } else {
      track.scrollTo({left: x, behavior: reduced.matches ? 'instant' : 'smooth'});
    }
  }

  previous.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));
  track.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const keys = {ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: limit};
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    go(keys[event.key]);
  });

  nav.hidden = false;
  track.addEventListener('scroll', followSwipe, {passive: true});
  reduced.addEventListener('change', () => requestAnimationFrame(measure));
  let scrollFrame;
  window.addEventListener('scroll', () => {
    if (!pinned || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; if (pinned) followPage(); });
  }, {passive: true});
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);
  // Wait for the homepage modules to register their Lenis tick before ours.
  function start() {
    new ResizeObserver(measure).observe(spread);
    measure();
  }
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start, {once: true});
})();
