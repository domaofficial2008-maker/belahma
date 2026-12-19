import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/next/',
  plugins: [react()],
  build: {
    outDir: '../next',
    emptyOutDir: true,
    target: 'es2019',
    cssCodeSplit: false,
    rollupOptions: { output: { manualChunks: { three: ['three', '@react-three/fiber'] } } },
  },
})
