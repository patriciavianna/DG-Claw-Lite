import { defineConfig } from "vitest/config";

// Testes de unidade só em src/. Os testes das funções (testes/) precisam de um
// PostgreSQL local e rodam com `npm run test:funcoes`.
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
