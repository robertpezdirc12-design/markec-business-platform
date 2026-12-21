import { defineConfig } from "vitest/config"
import path from "path"

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // NOTE: `isolate: false` (the ~40% faster-startup optimization that used to
    // sit here) assumed every test file is free of shared module state. That
    // is NOT true for tests that `vi.mock("@/lib/prisma")` / `@/lib/auth/guards`
    // with hoisted state — with a shared worker, one file's partial prisma mock
    // leaks into the next file and yields non-deterministic, run-order-dependent
    // failures (e.g. "prisma.organizationMember.findMany is not a function",
    // or a full permission set where `[]` was expected). CI (single process,
    // full suite) surfaces these even when a lucky local order hides them.
    // Determinism > startup speed: use the isolator (isolate: true) so each
    // file gets its own module registry.
    isolate: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Next.js resolves the "server-only" guard package internally;
      // under vitest it must be aliased to a no-op stub so server
      // libraries (domains provider, tenant resolver) stay testable.
      "server-only": path.resolve(__dirname, "./tests/stubs/server-only.ts"),
    },
  },
})
