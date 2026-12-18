import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { motoSqliteApiPlugin } from './server/sqliteApi.ts';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), motoSqliteApiPlugin()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    open: false,
  },
});
