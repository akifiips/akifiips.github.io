# Akif Mustafa — personal website

A minimal Quarto website featuring two writing tracks — **Statistics Foundations** (plain-language concepts with interactive HTML illustrations) and **Biostatistics** (clinical trials, Bayesian methods, survival analysis, and regulatory communication) — plus a photo gallery.

## Structure

- `index.qmd` — Homepage with profile portrait (`assets/profile.jpg`), writing tracks, and featured article.
- `foundations.qmd` — **Statistics Foundations** track (Central Limit Theorem, likelihood, distributions, inference).
- `biostatistics.qmd` — **Biostatistics** track (RMST, Multi-Crossover Designs, Regulatory Communication, Reverse/Robust Bayes, and upcoming posts on Bayesian dynamic borrowing and basket trials).
- `blog.qmd` — Unified writing hub linking both tracks.
- `gallery.qmd` — Photographs and captions.
- `404.qmd` — Custom not-found page.
- `assets/` — Shared stylesheet (`site.css`), script (`site.js`), portrait (`profile.jpg`), and favicon (`favicon.svg`).
- `_includes/` — Shared header, footer (with search modal), and post-listing template.
- `scripts/post-render.py` — Generates `dist/search-data.json`, `dist/sitemap.xml`, `dist/robots.txt`, and `dist/index.xml` (RSS) after rendering.

## Add a Statistics Foundations post (with interactive HTML illustration)

Create `posts/foundations/your-topic/index.qmd`:

```yaml
---
title: "The Central Limit Theorem"
author: "Akif Mustafa"
date: 2026-12-28
categories: [Sampling & CLT]
description: "An interactive, plain-language guide to why sample means turn normal."
format:
  html:
    toc: true
    toc-location: left
---
```

Wrap interactive HTML/SVG/Canvas illustrations inside `<div class="interactive-widget">...</div>` (already styled in `assets/site.css`):

```html
```{=html}
<div class="interactive-widget">
  <h4>Interactive illustration</h4>
  <div class="interactive-controls">
    <!-- sliders / buttons -->
  </div>
  <!-- SVG or <canvas> -->
</div>
```
```

## Add a Biostatistics post

Create `posts/your-article/index.qmd`:

```yaml
---
title: "Bayesian Dynamic Borrowing"
author: "Akif Mustafa"
date: 2027-01-10
categories: [Bayesian methods, Clinical trials]
description: "A practical introduction to power priors, commensurate priors, and effective sample size."
format:
  html:
    toc: true
    toc-location: left
    code-fold: true
---
```

Keep images alongside the post and always add descriptive `fig-alt` text on plots. Do **not** commit duplicate standalone HTML exports or set `embed-resources: true` in individual posts — let the shared site CSS/JS handle layout and styling.

## Local preview & render

Open `Akif-Mustafa.Rproj` in RStudio with Quarto installed, and run:

```sh
quarto preview
quarto render
```

The post-render hook updates navigation links, `dist/search-data.json`, `dist/sitemap.xml`, `dist/robots.txt`, and `dist/index.xml`. Commit both your source changes and the updated `dist/` folder, then push to `main`.

## Deployment

GitHub Actions (`.github/workflows/publish.yml`) deploys `dist/` directly to GitHub Pages on push to `main`.
