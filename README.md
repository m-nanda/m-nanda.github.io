# m-nanda portfolio

Situs portfolio berbasis Astro + GitHub Pages.

## Jalankan lokal

\```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # hasil build di /dist
npm run preview  # preview hasil build
\```

## Menambah konten

- **Run (proyek)** → tambah file Markdown di `src/content/runs/<slug>.md`
  - Cover visual: `kind: bars` (label/value/hot), `kind: scatter` (series + points `[x, y]`), atau `kind: interval` (rows lo/mid/hi + threshold opsional). Tanpa cover, situs membuat sparkline generatif dari slug.
- **Note (tulisan)** → tambah file di `src/content/notes/<slug>.md`
- Frontmatter mengikuti schema di `src/content/config.ts`.

## Ganti identitas

Semua identitas ada di `src/config.ts` - nama, email, domain, socials.

## Ganti bahasa

Toggle ID/EN ada di topbar. Konten bilingual: isi field `title_en`, `excerpt_en`,
`role_en` di frontmatter; kalau kosong, sistem fallback ke versi ID dengan
badge "ID".

## Deploy

Push ke branch `main` → GitHub Actions otomatis build & deploy.
Untuk custom domain: file `public/CNAME` sudah berisi domain-mu,
lalu tambahkan CNAME/A record di DNS-mu.

## Struktur

- `src/config.ts` - identitas & setting pusat
- `src/content/` - Markdown konten (runs + notes)
- `src/layouts/` - layout HTML
- `src/components/` - komponen UI (Cover, Topbar, dll.)
- `src/pages/` - routing