import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages serves project sites under /<repo>/. The deploy workflow runs on
// GitHub Actions, which sets GITHUB_ACTIONS. Local dev and preview keep '/'.
const base = process.env.GITHUB_ACTIONS ? '/RookView/' : '/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ['.freebuff.site', '.agent37.app'],
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ['.freebuff.site', '.agent37.app'],
  },
});
