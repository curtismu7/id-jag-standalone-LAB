import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// findBy*/waitFor stop waiting as soon as their condition holds, so this is only how long a test that is going to FAIL waits before
// saying so. The 1000 ms default is wall-clock: a test process that the OS leaves unscheduled for a second (a loaded laptop, a shared CI
// runner) fails a correct render. Stays under the 20 s testTimeout so a real failure still reports the assertion, not a timeout.
configure({ asyncUtilTimeout: 10000 });

// Node 25+ has its own localStorage global (unusable without --localstorage-file) that hides jsdom's.
if (typeof globalThis.localStorage?.clear !== "function") {
  Object.defineProperty(globalThis, "localStorage", { value: globalThis.jsdom.window.localStorage, configurable: true });
}

// Browser DOM APIs used by the shared evidence/topology kit which jsdom does not implement.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}
if (!globalThis.Element.prototype.scrollIntoView) {
  globalThis.Element.prototype.scrollIntoView = function scrollIntoView() {};
}
if (typeof globalThis.DOMMatrixReadOnly !== "function") {
  class DOMMatrixReadOnly {
    constructor() { this.m22 = 1; this.m41 = 0; this.m42 = 0; }
  }
  globalThis.DOMMatrixReadOnly = DOMMatrixReadOnly;
  if (globalThis.jsdom) globalThis.jsdom.window.DOMMatrixReadOnly = DOMMatrixReadOnly;
  else if (typeof window !== "undefined") window.DOMMatrixReadOnly = DOMMatrixReadOnly;
}
// jsdom has no layout; shared React Flow fixtures use representative card dimensions.
Object.defineProperties(globalThis.HTMLElement.prototype, {
  offsetWidth: { configurable: true, get() { return 200; } },
  offsetHeight: { configurable: true, get() { return 80; } },
});
