import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Component and logic tests live next to the code as *.test.ts(x). The Node test runner still runs
// the script, proxy and configuration tests in test/*.test.mjs (see the "test" script).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // JSX needs no setting: Vite's compiler reads "jsx": "react-jsx" from tsconfig.json.
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.polyfills.ts", "./vitest.setup.ts"],
    restoreMocks: true,
  },
});
