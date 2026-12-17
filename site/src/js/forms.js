import { $, $$ } from './state.js';

const MSG_DEMO = 'Demo only: your request was validated but NOT sent anywhere. In a live build this form connects to your booking system.';
const MSG_DEMO_C = 'Demo only: your message was validated but NOT sent anywhere. In a live build this form connects to your messaging or email service.';
const pad = (n) => String(n).padStart(2, '0');
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseDate(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const rules = {
  'r-date': (v) => {
    if (!v) return 'Please choose a date.';
    const d = parseDate(v); if (!d) return 'Please enter a valid date.';
    const t = parseDate(todayStr());
    if (d < t) return 'That date has passed. Please choose today or later.';
    if (d.getDay() === 1) return 'We are closed on Mondays. Please choose another day.';
    if ((d - t) / 864e5 > 90) return 'Reservations open up to 90 days ahead.';
    return '';
  },
  'r-time': (v) => (v ? '' : 'Please select a time.'),
  'r-size': (v) => (v ? '' : 'Please select a party size.'),
  'r-name': (v) => (v.trim().length >= 2 ? '' : 'Please enter your full name (at least 2 characters).'),
  'r-email': (v) => (!v.trim() ? 'Please enter your email address.' : EMAIL.test(v.trim()) ? '' : 'Please enter a valid email, like name@example.com.'),
  'r-phone': (v) => { if (!v.trim()) return ''; if (!/^[+()\d\s-]+$/.test(v)) return 'Use digits, spaces, + ( ) or - only.'; const n = v.replace(/\D/g, '').length; return n >= 10 && n <= 15 ? '' : 'Phone numbers need 10 to 15 digits.'; },
  'c-name': (v) => (v.trim().length >= 2 ? '' : 'Please enter your name (at least 2 characters).'),
  'c-email': (v) => (!v.trim() ? 'Please enter your email address.' : EMAIL.test(v.trim()) ? '' : 'Please enter a valid email, like name@example.com.'),
  'c-msg': (v) => (v.trim().length >= 10 ? '' : 'Please write a message of at least 10 characters.'),
};

function setState(input, msg) {
  const field = input.closest('.field'), err = document.getElementById(input.id + '-err');
  if (err) err.textContent = msg;
  if (msg) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', err ? err.id : '');
    field?.classList.add('is-invalid'); field?.classList.remove('is-valid');
  } else {
    input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby');
    field?.classList.remove('is-invalid');
    if (input.value.trim()) field?.classList.add('is-valid'); else field?.classList.remove('is-valid');
  }
  return !msg;
}
function check(input) { const r = rules[input.id]; return r ? setState(input, r(input.value)) : true; }

function wire(form, resultId, text) {
  if (!form) return;
  const fields = $$('input, select, textarea', form).filter((f) => rules[f.id]);
  const result = document.getElementById(resultId);
  fields.forEach((f) => {
    f.addEventListener('blur', () => { if (f.value || f.dataset.touched) check(f); f.dataset.touched = '1'; });
    f.addEventListener('input', () => { if (f.closest('.field')?.classList.contains('is-invalid')) check(f); });
    f.addEventListener('change', () => check(f));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = fields.filter((f) => !check(f));
    if (result) { result.className = 'form__result'; result.textContent = ''; }
    if (bad.length) {
      bad[0].focus();
      if (result) { result.classList.add('is-error'); result.textContent = `Please fix ${bad.length} ${bad.length === 1 ? 'field' : 'fields'} above.`; }
      return;
    }
    form.reset(); fields.forEach((f) => { setState(f, ''); f.closest('.field')?.classList.remove('is-valid'); delete f.dataset.touched; });
    if (result) { result.classList.add('is-success'); result.textContent = text; result.focus(); }
  });
}
export function initForms() {
  const d = $('#r-date');
  if (d) { d.min = todayStr(); const max = new Date(); max.setDate(max.getDate() + 90); d.max = `${max.getFullYear()}-${pad(max.getMonth() + 1)}-${pad(max.getDate())}`; }
  wire($('#reserve-form'), 'reserve-result', MSG_DEMO);
  wire($('#contact-form'), 'contact-result', MSG_DEMO_C);
}
