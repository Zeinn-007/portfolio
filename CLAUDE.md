# Zein Nagdy — portfolio website

This folder is the starting point for my personal portfolio site. The design is finished (made in Claude's design canvas) and lives in `design/`. Your job is to build it as a real, fast, accessible website that I can host for free and update easily.

I'm Zein Nagdy, a second-year Mechatronics Engineering student at Toronto Metropolitan University (TMU). The site should look exactly like the design: dark, cinematic, lit-stage backgrounds, electric blue accent, a touch of gold.

## What's in this folder

- `design/` — the approved design, one file per page:
  - `Main.dc.html` (Home), `Work.dc.html`, `Garage.dc.html`, `About.dc.html`, `Contact.dc.html`
  - `canvas.json` — page list and two notes (animation plan and colour system). Read both notes.
- `public/images/` — the images the design uses (transparent CAD renders, a sketch, a film-grain texture).
- `content/projects.json` — the project data. The Work page list and the Home page hero are built from it.

### How to read the `.dc.html` design files

They are a design-tool format, not production HTML:

- Everything inside `<x-dc>` is the page markup. Inline `style="…"` holds the exact spacing, sizes and colours. Match them.
- The `<helmet><style>` block holds the shared CSS: classes such as `.mono`, `.disp`, `.btn`, `.btn-p`, `.card`, `.gold`, `.gold-line`, the background scene classes `.fx*`, and the keyframes.
- `{{ something }}` is a placeholder that the `<script type="text/x-dc">` at the bottom fills from `renderVals()`. `<sc-for list=… as=…>` is a loop and `<sc-if value=…>` is a conditional. Turn these into real components and data.
- `data-anim="…"` marks elements that animate (see "Animations").
- Image URLs look like `/_blob/<id>`. Map them like this:

| In the design | Use |
|---|---|
| `/_blob/fe9537b5a99d783aedeb48ff3e1ab32b` | `/images/argus.png` |
| `/_blob/99afaea27b8f6316ca7be67e3f8722e3` | `/images/sphere.png` |
| `/_blob/c2dd495e0c29bcf5300eff171254bef6` | `/images/mk5.png` |
| `/_blob/12572aebe8a45d9b8a203d983c84c418` | `/images/leafcycle.jpg` |
| `/_blob/3fef2493eb5c1e7380b646b649587541` | `/images/grain.png` |

## Tech choices

- **Astro** with plain CSS. It's static, fast, and good with content files. Keep client JavaScript small: only the interactive pieces need it (filters, open/close, tabs, stage picker, copy-email, form).
- **Fonts:** self-host Instrument Serif (headings), Inter (body) and JetBrains Mono (labels) with `@fontsource` packages. Don't use the Google Fonts CDN.
- **Hosting:** GitHub Pages through a GitHub Actions workflow. Use Vercel instead only if I ask.
- One shared layout for the header (logo, nav, gold line) and the footer. Pages: `/`, `/work`, `/garage`, `/about`, `/contact`.

## The Home hero is data-driven (important)

The project on the glowing pedestal on Home must come from `content/projects.json`, not be hard-coded:

- Show the project with `"featured": true`. If none is featured, show the one with the newest `date`.
- Fill from that project: the pedestal image (`image`, `imageAlt`), the "Latest build" card (title, course, summary, link to its entry on /work), and "LATEST BUILD · …" in the status bar.
- `imageStyle: "stage"` means a transparent render on a dark stage with a blue glow. `"sketch"` means a drawing on a white panel. A project with an empty `image` shows no picture.
- The Work page list, filters (All / CAD / Embedded / Design, from `tags`), and each project's open/close details all come from the same file, newest first.
- Validate the file's shape at build time (Astro content collections with a schema) so a bad entry fails the build instead of breaking the page.

I'll add new projects later by adding entries and images, possibly through a scheduled update twice a month that opens a pull request. Keep adding a project down to "add one JSON entry + one image".

## Colour system (2 neutrals + 1 accent, plus gold)

- Background jet black `#0A0A0A`. Text soft white `#F2F2F0`. Greys: body `#BDBDBA`, labels `#A3A3A0`, muted `#8C8C88`, lines `#242424` / `#333333`, cards `#141414`.
- **Electric blue accent, only on things you can click or that are "on":** solid `#1F5EFF` with white text and a soft blue glow (buttons, selected filter/tab/stage); `#3B7BFF` for thin marks (nav underline, card hover border, status dot); `#6FA0FF` for text links and the one glowing italic word in each headline.
- Background lighting uses the blue as light (`#2F6BFF` and blurred copies). That's fine because it never looks like a button.
- **Gold, metallic gradient**, used in exactly 4 places and never on anything clickable: the ZN monogram, the hairline under the nav, the small label above each page headline, the hairline above the footer.
- Contrast: keep body text at WCAG AA or better on its background.

## Background scenes

Each page has a fixed, full-screen lit scene behind the content (`.fx` block at the top of each design file). Port the markup and CSS as they are:

- **Home:** portal arches + floor rings behind the hero, with ARGUS (or the featured project) on a glowing pedestal.
- **Work:** three stage spotlights with hot lamps, soft cones, floor pools and drifting dust.
- **Garage:** long-exposure car light trails sweeping up the right side. The left side is shaded dark for text.
- **About:** a glowing halo with an orbiting highlight.
- **Contact:** a soft spotlight and signal ripples in the bottom-right corner.
- On all pages: film grain overlay (`.fx::after` with grain.png) and a slow 8-second pulse (`.fx-p`).

Scroll behaviour: scrolling down moves each scene forward and scrolling up reverses it, using CSS `animation-timeline: scroll()`. It's already written in the CSS, so keep the `@supports` guard. Under `prefers-reduced-motion: reduce`, all scene motion stops.

Keep the scenes cheap: animate only `transform`, `opacity` and `stroke-dashoffset`. Add `will-change` only where needed, and check that scrolling stays smooth on a laptop.

## Animations (from the canvas note)

- `stretch` — the gold line under the nav grows from the left on load.
- `reveal` — hero lines fade up 16px, staggered 80ms.
- `float` — the hero project hovers gently above its pedestal (±8px, 5s loop).
- `rise` — cards fade up as they scroll into view.
- `count` — stat numbers count up when visible.
- `swap` — Garage stage panel, About tab content and Work details cross-fade when changed.
- `shine` — one slow light sweep across the gold label on load.
- Page changes: a quick 200ms fade (Astro View Transitions is fine).

Use CSS plus a small IntersectionObserver. No heavy animation library unless needed. Everything respects `prefers-reduced-motion`.

## Interactive pieces to keep

- Work: filter chips (`aria-pressed`) and each project's open/close (`aria-expanded`), with ARGUS open by default.
- Garage: stage picker (Mk I–II, Mk III–V, As built) that swaps image, text and spec rows. Stage 1 has no render yet, so show its placeholder.
- About: Story / Toolkit / Experience tabs (proper `role="tablist"` with keyboard arrows) plus the Quick facts card.
- Contact: name/email/message form with a "sent" state, and a Copy button for the email. Wire the form to a free form service (Formspree or similar) and leave the endpoint as an environment variable, `PUBLIC_FORM_ENDPOINT`. Don't invent one.

## Content still to fill in

- LinkedIn and GitHub links (currently `[YOUR LINK]`), and a resume PDF at `public/resume.pdf`. Ask me for these. Never make them up.
- A render for Garage stage 1 (Mk I–II).
- Don't publish my phone number. Email only: zein.nagdy007@gmail.com.

## Quality bar

- Responsive down to 360px wide. The nav wraps, and columns stack.
- Real buttons and links, visible focus styles, alt text on every image, one `<h1>` per page.
- Lighthouse: aim for 90+ on performance, accessibility, best practices and SEO. Add meta description, Open Graph tags and a favicon (a ZN monogram).
- Optimise images with Astro's `<Image>`.

## How to work

1. Set up the Astro project here, then build the shared layout and Home first, then Work, Garage, About, Contact.
2. After each page, run it locally and compare against the matching file in `design/`.
3. Set up the GitHub repo and the Pages deploy workflow. Tell me the exact steps I need to do myself, such as creating the repo or enabling Pages.
4. Keep `design/` in the repo as the reference. Don't edit it.
