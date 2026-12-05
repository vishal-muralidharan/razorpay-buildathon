import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// React and its router go to the react chunk. Every other package (recharts and its d3 and redux helpers) goes to
// the vendor chunk. The app chunk keeps only our own code, so no chunk is over 500 kB and the libraries stay cached
// between deploys.
const REACT_PACKAGES = /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (REACT_PACKAGES.test(id)) return 'react'
          if (id.includes('node_modules')) return 'vendor'
        },
      },
    },
  },
})
