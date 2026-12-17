// Shared runtime state (single source of truth for lenis / 3D experience / motion preference)
export const state = { lenis: null, exp: null };
export const html = document.documentElement;
export const reduced = () => html.classList.contains('reduced-motion');
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export function jumpTo(y, immediate = true) {
  if (state.lenis && !reduced()) state.lenis.scrollTo(y, { immediate, duration: immediate ? 0 : 1.2 });
  else window.scrollTo(0, y);
}
export function stopScroll() { state.lenis?.stop(); }
export function startScroll() { state.lenis?.start(); }
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
