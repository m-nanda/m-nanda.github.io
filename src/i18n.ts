export const ui = {
  id: {
    'nav.home': 'Home',
    'nav.proj': 'Runs',
    'nav.write': 'Notes',
    'nav.exp': 'Specs',
    'status.open': 'OPEN TO WORK',
    'hero.kicker': '// spec sheet - portfolio pribadi',
    'hero.h1': 'SPEC SHEET - MODEL: NANDA',
    'sp.domain': 'Domain', 'sp.exp': 'Pengalaman', 'sp.runs': 'Run terlog',
    'sp.status': 'Status', 'sp.available': 'tersedia - remote/hybrid',
    'sec.runs': 'Run terbaru', 'sec.notes': 'Catatan terbaru',
    'view.all': 'lihat semua →',
    'empty.runs': '0 run terlog pada kategori ini',
    'empty.notes': '0 catatan pada kategori ini',
    'back.proj': '← semua run', 'back.wri': '← semua catatan',
    'fallback': 'Entri ini belum tersedia dalam English - menampilkan versi Bahasa Indonesia.',
    'nf.h': 'ERROR 404', 'nf.p': 'Halaman tidak ditemukan.'
  },
  en: {
    'nav.home': 'Home',
    'nav.proj': 'Runs',
    'nav.write': 'Notes',
    'nav.exp': 'Specs',
    'status.open': 'OPEN TO WORK',
    'hero.kicker': '// spec sheet - personal portfolio',
    'hero.h1': 'SPEC SHEET - MODEL: NANDA',
    'sp.domain': 'Domain', 'sp.exp': 'Experience', 'sp.runs': 'Runs logged',
    'sp.status': 'Status', 'sp.available': 'available - remote/hybrid',
    'sec.runs': 'Recent runs', 'sec.notes': 'Latest notes',
    'view.all': 'view all →',
    'empty.runs': '0 runs logged in this category',
    'empty.notes': '0 notes in this category',
    'back.proj': '← all runs', 'back.wri': '← all notes',
    'fallback': 'This entry is not yet available in English - showing Indonesian version.',
    'nf.h': 'ERROR 404', 'nf.p': 'Page not found.'
  }
} as const;

export type Lang = keyof typeof ui;
export const defaultLang: Lang = 'id';
export const t = (lang: Lang, key: keyof typeof ui.id) => ui[lang][key] ?? ui.id[key];