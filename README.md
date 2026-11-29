# Asma Hachaichi · portfolio

The source of my personal site: **https://asma-hachaichi.github.io/portfolio/**

AI Engineer · Agentic Systems · MCP. The site presents my work on AI agents, Model Context
Protocol servers and LLM evaluation, with [datalint-mcp](https://github.com/asma-hachaichi/datalint-mcp)
as the flagship project.

## How it is built

A static site: plain HTML, CSS and JavaScript, no framework and no build step. GitHub Pages
serves the `main` branch from the repository root as it is.

| Path | What it is |
|---|---|
| `index.html` | The home page: hero, datalint-mcp, what I do, selected work, toolkit, about, earlier work, contact |
| `code-generator.html`, `shift-manager.html`, `dental-office.html`, `methanization-supervisor.html` | Write-ups of earlier full-stack projects |
| `eshop.html`, `startup-site.html` | Retired pages; they forward to the home page so old links keep working |
| `404.html` | Shown by GitHub Pages for unknown addresses |
| `assets/css/site.css` | All styles |
| `assets/js/site.js` | Progressive enhancement: scroll reveals, the hero animation, the terminal typing effect, the screenshot viewer |
| `assets/img/` | Portrait, thumbnails, favicon and the social preview image |
| `images/` | Screenshots and demo videos of the earlier projects |

The page is fully readable with JavaScript turned off, and animation is switched off for
visitors who ask their system to reduce motion. The only third-party request is the two web
fonts (Space Grotesk and JetBrains Mono) from Google Fonts; system fonts are used if they do
not load. There are no trackers or analytics.

## Preview locally

From the repository root:

```powershell
python -m http.server 8000
```

Then open http://localhost:8000/.

## Contact

- Email: hchaichiasma@gmail.com
- LinkedIn: https://www.linkedin.com/in/asma-hachaichi-4a194916a/
- GitHub: https://github.com/asma-hachaichi

## License

MIT. See [LICENSE.txt](LICENSE.txt).
