# 📄 AutoCV

> An AI-powered CV builder. Paste your raw experience as plain text — Claude restructures it into a polished, ATS-friendly résumé with professional formatting. Download as PDF with one click.

[![Live Demo](https://img.shields.io/badge/Live-Demo-7c3aed?style=flat-square)](https://autocv.vercel.app)
[![Built with Claude](https://img.shields.io/badge/Powered%20by-Claude%20API-a78bfa?style=flat-square)](https://anthropic.com)

## Features

- **Paste anything** — old CV, LinkedIn bio, bullet points, raw paragraphs. No formatting required.
- **4 templates** — Classic, Modern, Minimal, Executive
- **4 tones** — Professional, Creative, Technical, Executive
- **ATS-optimised** — standard headings, no tables, keyword-rich language
- **Refine mode** — give follow-up instructions to adjust any section
- **Download as PDF** — opens print dialog pre-configured for A4
- **Copy HTML** — paste the CV markup anywhere
- **Live paper preview** — A4 canvas updates as Claude generates

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, CSS, Vanilla JavaScript |
| Backend | Vercel Serverless Function (Node) |
| AI | Anthropic Claude API (Sonnet 4.6) |
| Deploy | Vercel |

## Project Structure

```
autocv/
├── public/
│   ├── index.html      # Editor UI (dark chrome + paper canvas)
│   ├── style.css       # Dark/paper aesthetic + CV typography
│   └── app.js          # Form, streaming, PDF download, copy
├── api/
│   └── generate.js     # Claude prompt + SSE streaming proxy
├── vercel.json
├── package.json
├── .gitignore
└── README.md
```

## Getting Started

```bash
git clone https://github.com/sobimohammet/autocv.git
cd autocv && npm install
echo "ANTHROPIC_API_KEY=sk-ant-your-key" > .env.local
npx vercel dev
```

## Deploy

Connect GitHub repo to Vercel, add `ANTHROPIC_API_KEY` environment variable, deploy.

## License

MIT — *Part of [DEVFOLIO OS](https://devfolio-os.vercel.app) · Built by Sobi Mohamed*