# Tei (Evan) Chang — Portfolio

Personal portfolio site: one static page set in JetBrains Mono, with paper-and-ink pages, 1-bit pixel drawings, a dithered globe that follows the story, ten project pages with a small working demo in each, and a year of GitHub activity you can mow. No framework. Light and dark themes follow the system setting.

**Live site:** [evch1204.github.io](https://evch1204.github.io/)

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # outputs dist/
npm run github   # refreshes data/github.json
```

## Structure

```
├── .github/workflows/   # CI: build + deploy Pages (on pushes to main, and once a day)
├── data/github.json     # contributions and repositories for the About page
├── index.html           # markup for every page
├── public/              # copied as-is: resume.pdf, favicons
│   └── assets/          # pixel drawings, portrait, the globe's land mask, and work/ screenshots
├── scripts/github.mjs   # fetches data/github.json
├── src/
│   ├── main.js          # pages, settings, and everything that ties the rest together
│   ├── data.js          # projects, case studies and domains
│   ├── globe.js         # the globe
│   ├── covers.js        # project covers
│   ├── demos.js         # the working piece on each project page
│   ├── lawn.js          # the mowable year
│   ├── bits.js          # 1-bit dithering
│   └── style.css
└── vite.config.js
```

Pages are switched with the URL hash: `#works`, `#skills`, `#about`, `#contact`, and `#work-<project>` for each case study.

The previous React/Vite "doodle" site is kept on the `doodle-2026-12-15` branch.
