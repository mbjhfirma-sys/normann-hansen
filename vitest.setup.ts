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

// Cleanup after each test to remove DOM elements
afterEach(() => {
  cleanup();
});
