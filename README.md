# Asma Hachaichi · portfolio

The source of my personal site: **https://asma-hachaichi.github.io/portfolio/**

AI Engineer · Agentic Systems · MCP. The site presents my work on AI agents, Model Context
Protocol servers and LLM evaluation, with [datalint-mcp](https://github.com/asma-hachaichi/datalint-mcp)
as the flagship project.

## How it is built

A static site: plain HTML, CSS and JavaScript, no framework and no build step.

| Path | What it is |
|---|---|
| `index.html` | The home page: hero, datalint-mcp, what I do, selected work, toolkit, about, earlier work, contact |
| `code-generator.html`, `shift-manager.html`, `dental-office.html`, `methanization-supervisor.html` | Write-ups of earlier full-stack projects |
| `eshop.html`, `startup-site.html` | Retired pages; they forward to the home page so old links keep working |
| `404.html` | Shown by GitHub Pages for unknown addresses |
| `sitemap.xml` | The pages search engines should index; CI checks it against the pages that exist |
| `assets/css/site.css` | All styles |
| `assets/js/site.js` | Progressive enhancement: scroll reveals, the hero animation, the terminal typing effect, the screenshot viewer |
| `assets/fonts/` | Space Grotesk and JetBrains Mono, with their open-font licences |
| `assets/img/` | Portrait, thumbnails, favicon and the social preview image |
| `images/` | Screenshots and demo videos of the earlier projects |
| `scripts/check_site.py` | The checks CI runs before anything is published |
| `.github/workflows/` | CI, deployment and release automation |

The site has a light and a dark theme. It follows the visitor's system setting, and a switch
in the menu lets them pick the other one; both palettes are defined once, at the top of
`assets/css/site.css`. The page is fully readable with JavaScript turned off, and animation
is switched off for visitors who ask their system to reduce motion. Every file the site needs is in this
repository: no third-party requests, no trackers, no analytics.

## Preview locally

From the repository root:

```powershell
python -m http.server 8000
```

Then open http://localhost:8000/.

## Checks, deployment and releases

Run the checks before pushing (needs Python and Node, nothing to install):

```powershell
python scripts/check_site.py
```

They fail on a link or image that points at a missing file (including a wrong upper/lower
case, which works on Windows but breaks on the live server), a link to a section that does
not exist, a page without a title, description or image alt text, anything loaded from
another website, JavaScript that does not parse, and a sitemap that lists a missing page or
leaves out one that should be indexed.

- **Pull requests** run the same checks (`CI`). `main` is protected: changes arrive through a
  pull request whose checks pass.
- **Merging to `main`** runs the checks again and, if they pass, publishes the site to GitHub
  Pages (`Deploy`). If they fail, the previous version stays live.
- **Releases** are cut by pushing a version tag from `main`; the `Release` workflow publishes
  a GitHub release with notes generated from the merged pull requests:

```powershell
git switch main; git pull; git tag v2.1.0; git push origin v2.1.0
```

## Contact

- Email: hchaichiasma@gmail.com
- LinkedIn: https://www.linkedin.com/in/asma-hachaichi-4a194916a/
- GitHub: https://github.com/asma-hachaichi

## License

MIT. See [LICENSE.txt](LICENSE.txt).
