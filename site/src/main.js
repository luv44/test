import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/inter';
import './styles/index.css';

import { html, state } from './js/state.js';
import { initA11y } from './js/a11y.js';
import { initScroll } from './js/scroll.js';
import { initLoader } from './js/loader.js';
import { initNav } from './js/nav.js';
import { initReveal } from './js/reveal.js';
import { initSignature } from './js/signature.js';
import { initInterior } from './js/interior.js';
import { initMenu } from './js/menu.js';
import { initGallery } from './js/gallery.js';
import { initForms } from './js/forms.js';
import { initHours } from './js/hours.js';
import { initWebGL } from './js/webgl.js';

const safe = (name, fn) => { try { return fn(); } catch (e) { console.error(`[${name}]`, e); } };

safe('a11y', initA11y);
safe('scroll', initScroll);
safe('nav', initNav);
safe('reveal', initReveal);
safe('signature', initSignature);
safe('interior', initInterior);
safe('menu', initMenu);
safe('gallery', initGallery);
safe('forms', initForms);
safe('hours', initHours);
safe('webgl', () => initWebGL(() => html.classList.contains('reduced-motion')));
safe('loader', () => {
  const p = initLoader();
  p?.then?.(() => {
    window.dispatchEvent(new CustomEvent('hr-ready'));
    window.dispatchEvent(new Event('scroll'));
  });
});
