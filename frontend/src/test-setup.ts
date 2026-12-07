import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Under a full parallel run the first render of a page can pass Testing Library's 1 second default, so
// waits for async content get three seconds. A test that passes quickly still finishes quickly.
configure({ asyncUtilTimeout: 3000 });

// Tests that stub fetch restore the real one, so no test leaks into the next.
afterEach(() => {
  vi.unstubAllGlobals();
});
