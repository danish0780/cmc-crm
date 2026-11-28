import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 20000,
    hookTimeout: 20000,
    env: {
      DATABASE_PATH: 'test-cmc.sqlite',
      DATABASE_URL: '', // Enforces isolated local test database during automated test runs
      NODE_ENV: 'test',
      JWT_SECRET: 'test_jwt_secret_key_change_in_prod_ratlam_7000417142'
    }
  },
});
