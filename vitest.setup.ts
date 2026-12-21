import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom doesn't implement scrollIntoView (throws "not implemented") - components
// that auto-scroll a message thread to the latest entry need this stubbed out.
// Guarded because tests that opt into the "node" environment (e.g. auth.test.ts)
// have no DOM globals at all.
if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}

// Node's own experimental global `localStorage` (present since Node 22, unconfigured
// here) shadows jsdom's window.localStorage and reads back `undefined` instead of a
// working Storage - swap in a minimal in-memory implementation so components that
// persist UI state to localStorage are testable.
if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  const localStorageStub: Storage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: localStorageStub,
    configurable: true,
    writable: true,
  });
}

// Cleanup after each test to remove DOM elements
afterEach(() => {
  cleanup();
});
