import { JSDOM } from 'jsdom';

/** Minimal browser globals for React Testing Library; import before react-dom. */
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});

const g = globalThis as Record<string, unknown>;
g.window = dom.window;
g.document = dom.window.document;
g.IS_REACT_ACT_ENVIRONMENT = true;
// Node's own Event/EventTarget must be replaced so jsdom accepts dispatched events
const OVERRIDE = new Set(['Event', 'EventTarget', 'CustomEvent']);
const win = dom.window as unknown as Record<string, unknown>;
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (key === 'window' || key === 'document' || key === 'self') continue;
  if (OVERRIDE.has(key) || !(key in g)) g[key] = win[key];
}
if (!('navigator' in g) || !g.navigator) g.navigator = dom.window.navigator;
// Radix primitives expect these browser APIs
g.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
(
  dom.window.HTMLElement.prototype as unknown as Record<string, unknown>
).scrollIntoView ??= () => {};
