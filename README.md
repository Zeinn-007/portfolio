# Zein Nagdy — portfolio

Astro static site, built from the approved design in `design/` (reference only, don't edit).

## Run it

```powershell
npm install
npm run dev      # http://localhost:4321
npm run build    # type-check + build to dist/
```

## Add a project (one JSON entry + one image)

1. Put the image in `src/assets/images/` (PNG with transparency for CAD renders, JPG/PNG for sketches).
2. Add an entry to `content/projects.json`:

```json
{
  "id": "my-build",
  "title": "My build — what it is",
  "course": "MTE 3XX",
  "date": "2027-01-20",
  "featured": false,
  "tags": ["CAD"],
  "image": "/images/my-build.png",
  "imageAlt": "Describe the picture",
  "imageStyle": "stage",
  "summary": "One sentence.",
  "detail": "A short paragraph.",
  "role": "what I did.",
  "stats": [],
  "stack": ["SolidWorks"],
  "team": "Team of 3"
}
```

- `tags`: any of `CAD`, `Embedded`, `Design`.
- `imageStyle`: `stage` (render on a dark stage with blue glow) or `sketch` (drawing on a white panel). Use `"image": ""` for no picture.
- Optional: `shortTitle` (Home status bar) and `caption` (under the Home pedestal).
- The Home hero shows the project with `"featured": true`, or the newest `date` if none is featured.
- A wrong field or a missing image fails `npm run build` with a message saying what to fix.

## Still to fill in

- LinkedIn / GitHub links: `src/data/site.ts`.
- Resume: drop it at `public/resume.pdf` (the buttons switch to "Download" automatically).
- Garage stage 1 render: add the image to `src/assets/images/`, import it in `src/data/garage.ts`.
- Contact form: set `PUBLIC_FORM_ENDPOINT` (see `.env.example`).
