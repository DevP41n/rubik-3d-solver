import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (!norm.includes('node_modules')) return undefined;
          if (norm.includes('/three/') && !norm.includes('/three-stdlib/') && !norm.includes('/@react-three/')) {
            return 'vendor-three';
          }
          if (norm.includes('/three-stdlib/') || norm.includes('/@react-three/')) {
            return 'vendor-r3f';
          }
          if (norm.includes('/cubejs/')) {
            return 'vendor-cubejs';
          }
          if (norm.includes('/lucide-react/')) {
            return 'vendor-icons';
          }
          if (
            norm.includes('/react/') ||
            norm.includes('/react-dom/') ||
            norm.includes('/scheduler/') ||
            norm.includes('/zustand/')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
});
