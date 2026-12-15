# Tei (Evan) Chang — Portfolio

Personal portfolio site: one static page set in JetBrains Mono, with paper-and-ink pages, 1-bit pixel drawings, project case studies, and a toolbox of sticker folders. Light and dark themes follow the system setting.

**Live site:** [evch1204.github.io](https://evch1204.github.io/)

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # outputs dist/
```

## Structure

```
├── .github/workflows/   # CI: build + deploy Pages (runs on pushes to main only)
├── index.html           # the whole site: markup, styles and script
├── public/              # copied as-is: resume.pdf, favicons
│   └── assets/          # pixel drawings, portrait, and work/ screenshots for each project
└── vite.config.js
```

Pages are switched with the URL hash: `#works`, `#skills`, `#about`, `#contact`, and `#work-<project>` for each case study.

The previous React/Vite "doodle" site is kept on the `doodle-2026-12-15` branch.
