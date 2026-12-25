export const site = {
  name: 'Muhammad Nanda S.',
  role: 'Data Scientist / ML Engineer',
  handle: 'm-nanda',
  email: 'm.nanda98@hotmail.com',                 // ← ganti saja
  domain: 'm-nanda.dev',                      // ← ganti saja
  githubRepo: 'https://github.com/m-nanda',   // ← opsional
  socials: {
    github: 'https://github.com/m-nanda',
    linkedin: 'https://linkedin.com/in/muhammadnanda',
    kaggle: 'https://kaggle.com/m-nanda',
    huggingface: 'https://huggingface.co/m-nanda',
  },
  location: 'Surabaya, ID',
  status: 'open-to-work',
} as const;

export type SiteConfig = typeof site;