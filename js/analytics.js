const websiteId = document.currentScript.dataset.websiteId;
const waiting = [];
const DWELL_MS = 1000;

function track(name) {
  if (window.umami) return window.umami.track(name);
  waiting.push(name);
}

// Reports each element once, after it has stayed at the middle of the screen for a moment.
function trackViews(elements, nameOf) {
  const timers = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      clearTimeout(timers.get(target));
      if (!isIntersecting) continue;
      timers.set(target, setTimeout(() => {
        observer.unobserve(target);
        track(nameOf(target));
      }, DWELL_MS));
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  elements.forEach((element) => observer.observe(element));
}

function trackClicks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-track]');
    if (link) track(link.dataset.track);
  });
}

function loadUmami() {
  const script = document.createElement('script');
  script.src = 'https://cloud.umami.is/script.js';
  script.dataset.websiteId = websiteId;
  script.dataset.domains = 'ameykamat.in';
  script.onload = () => waiting.splice(0).forEach(track);
  document.head.append(script);
}

function startAnalytics() {
  trackViews(document.querySelectorAll('section[data-name]'), (section) => `Saw ${section.dataset.name}`);
  trackViews(document.querySelectorAll('.timeline li'), (stop) => `Reached ${stop.querySelector('h3').textContent}`);
  trackClicks();
  if (document.readyState === 'complete') return loadUmami();
  addEventListener('load', loadUmami);
}

if (websiteId) startAnalytics();
