import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // relative asset paths so the built `dist` folder works when uploaded anywhere (e.g. Netlify drag & drop)
  base: './',
})
