import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  future: {
    compatibilityVersion: 4,
  },
  compatibilityDate: '2026-01-01',
  modules: [],
  vite: {
    plugins: [tailwindcss()],
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    tidbHost: process.env.TIDB_HOST || '',
    tidbPort: Number(process.env.TIDB_PORT || 4000),
    tidbUser: process.env.TIDB_USER || '',
    tidbPassword: process.env.TIDB_PASSWORD || '',
    tidbDatabase: process.env.TIDB_DATABASE || 'rekapin',
    tidbCaPath: process.env.TIDB_CA_PATH || '',
  },
  typescript: {
    strict: true,
  },
  devtools: { enabled: false },
  app: {
    head: {
      title: 'Rekapin! — Panduan & Logbook Magang 3 Bulan',
      htmlAttrs: { lang: 'id' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Rekapin! adalah ruang magang yang menyenangkan untuk mengikuti panduan harian, mencatat progres, mengunggah bukti kegiatan, dan berkolaborasi dengan pembimbing selama tiga bulan.' },
        { name: 'theme-color', content: '#EDE3D8' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Nunito:wght@500;600;700;800;900&display=swap',
        },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg?v=2' },
        { rel: 'shortcut icon', type: 'image/svg+xml', href: '/favicon.svg?v=2' },
        { rel: 'apple-touch-icon', href: '/favicon.svg?v=2' },
      ],
    },
  },
})
