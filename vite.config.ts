import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Production builds and `vite preview` are served from GitHub Pages under
// /TTDashboard/, while the dev server keeps working at the domain root.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/TTDashboard/' : '/',
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
  },
}));
