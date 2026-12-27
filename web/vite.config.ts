import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// The website opens the playground first and embeds the game page in it.
const websiteNames: Plugin = {
  name: 'website-names',
  enforce: 'post',
  generateBundle(_, bundle) {
    bundle['index.html'].fileName = 'game.html'
    bundle['playground.html'].fileName = 'index.html'
  }
}

// `vite build` makes the in-game NUI; `--mode playground` makes the website.
export default defineConfig(({ mode, command }) => {
  const website = mode === 'playground' && command === 'build'
  return {
    base: './',
    // Social preview image and font licences; the in-game NUI does not need them.
    ...(website ? { publicDir: 'src/playground/public' } : {}),
    plugins: [react(), ...(website ? [websiteNames] : [])],
    build: website
      ? { outDir: 'playground-dist', emptyOutDir: true, rollupOptions: { input: ['index.html', 'playground.html'] } }
      : { outDir: '../web/dist', emptyOutDir: true }
  }
})
