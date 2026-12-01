import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serwuje aplikację pod adresem /lista-zakupow/, a nie pod /
  base: '/lista-zakupow/',
})
