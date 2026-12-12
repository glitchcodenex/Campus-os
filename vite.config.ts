import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  // GitHub Pages serves project sites from /<repo>/, so the Pages build uses
  // relative asset paths. Other builds keep the root base and the Worker.
  const pages = mode === 'pages'

  return {
    base: pages ? './' : '/',
    build: pages ? { outDir: 'dist-pages' } : {},
    plugins: [react(), tailwindcss(), ...(pages ? [] : [cloudflare()])],
    server: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      // Chat previews run on *.agent37.app or *.freebuff.site. Local development stays open.
      allowedHosts: ['.agent37.app', '.freebuff.site'],
    },
  }
})
