# capture: sharp full-page screenshots

A command line tool that saves a website as a full-page PNG that stays sharp at any
page length. Built for collecting design inspiration, and for Claude to run from the
terminal with fixed settings so every screenshot has the same width.

```bash
capture https://example.com --out ~/Inspiration/example      # one site
capture a.com b.com c.com --out ~/Inspiration/batch          # many sites, one folder each
capture --urls-file sites.txt --out ~/Inspiration/batch      # sites from a text file
```

## Defaults

| Setting | Default | Flag |
| --- | --- | --- |
| Viewport width | 1440 CSS px (the usual Figma desktop frame) | `--width` |
| Device scale | 2 (Retina), so files are 2880 px wide | `--scale` |
| Format | PNG, full page | |
| Longest single image | 16384 px, taller pages become numbered tiles | `--max-height` |

Run `capture --help` for all flags (hide a cookie banner with `--hide ".cookie-bar"`,
keep or hide fixed headers with `--keep-fixed` / `--hide-fixed`, run sites in parallel
with `-c 3`).

## What you get

```
<out>/<site>/<site>.png                  one image, when the page fits
<out>/<site>/<site>-01.png, -02.png ...  numbered tiles, top to bottom, when it does not
<out>/<site>/capture.json                url, title, date, width, scale, tile list, warnings
<out>/index.json                         summary of the folder (merged across runs)
<out>/contact-sheet.png (and .html)      one small preview per site: check a batch at a glance
```

Tiles are cut from the page at full resolution. Nothing is ever scaled down. Laid
end to end they make the whole page with no gaps and no overlap.

## Install (this Mac)

Needs Node and pnpm. From a checkout of this repo:

```bash
./cli/install.sh
```

It copies the tool to `~/.local/share/avemo-capture`, installs Playwright's browser, and
links `capture` into `~/.local/bin`. Run the same command again to update.

## How it works

1. Open the page in headless Chromium at the chosen width and scale (reduced motion on).
2. Wait for load and network idle. Scroll the whole page so lazy images load. Wait for
   images and fonts. Freeze animations.
3. Fixed elements: a fixed top header stays once at the top; other fixed things (cookie
   bars, chat bubbles, back-to-top buttons) are hidden so they do not float in the image.
4. Cut the page into the fewest equal tiles that fit `--max-height` and save each with
   Playwright's `page.screenshot` using `fullPage` and a `clip`.

## Known limits

- Sites that scroll inside an inner container (common in brand guideline sites): the tool
  detects it, makes the window as tall as the content (up to `--max-page-height`) and
  captures normally. It prints a warning because sections sized in `vh` can look taller than
  on a normal screen. Turn this off with `--no-fit-inner`. Scroll-jacked sites (e.g.
  cash.app) can still look stretched.
- Pages behind a login, cookie wall or bot protection are saved as the visitor sees them.
- Infinite feeds are cut off at `--max-page-height` (default 80000 CSS px).

## Tests

```bash
pnpm --dir cli install && pnpm --dir cli test   # the end-to-end test needs the browser (./cli/install.sh)
```
