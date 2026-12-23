# ameykamat.in

Amey Kamat's personal site: a single-page concept website, plus a privacy notice, a 404 page and a LaTeX resume. This repo and the site are public, so keep private details out of every file, including this one.

## Working here

- Plain HTML, CSS and JavaScript. No frameworks, libraries or build step.
- GitHub Pages publishes the root of `master`, so **a push goes live within a minute or two**. Ask before committing or pushing.
- Run locally with `python3 -m http.server 8080`. Don't open files directly: `404.html` uses root-absolute paths, because it can be served from any URL.
- Leave the "Use of the Template" section in `README.md` alone.

## Content

- **Never invent a metric, quote or achievement.** Every figure comes from Amey. An example number suggested by Claude is not a fact until Amey confirms it as real.
- Put metrics inside sentences, with `<strong>` for light emphasis. No stat tiles or big-number blocks.
- Amey builds scalable systems and puts AI to work. Don't write that Amey builds AI.
- Keep copy short and plain. Contact copy especially.
- The timeline has one stop per company or college, showing only the last role held there. No company logos.
- Facts appear in several places. When one changes, update all that mention it: `index.html` (including its meta tags and JSON-LD), `llms.txt`, `resume/kamat_amey.tex` and the rebuilt PDF.

## Design

- Every section's animation must show what that section is about. No decorative motion.
- Cobalt particles are the system; amber means work happening right now.
- Use the colour and font variables at the top of `css/styles.css`. Fonts are Space Grotesk for headings and Inter for text.
- Icons are thin inline SVGs from the sprite in each page. No icon library.
- On phones, the animation sits above each section's text rather than behind it, and must not leave large empty areas.
- Every page shares the same theme. The 404 page also has the full header, animation and footer.

## Animation

- `js/shapes.js` builds each scene's points; `js/main.js` moves and draws them with raw WebGL. A section picks its scene with `data-shape`.
- To add a scene: append its builder to the **end** of `window.SHAPES` (the shader picks scenes by their position in it), then add its shader function, a branch in `live()` and an entry in `EXTENTS`.
- Keep `failIfMajorPerformanceCaveat`: without graphics acceleration the animation is skipped, and the page must still read well.
- Don't query the shader program before `whenLinked()` says it is ready, because that freezes the page.

## Performance

- Text paints first; the animation and analytics start afterwards.
- Scripts use `defer`. `analytics.js` comes before `main.js`, which calls `track`.
- Self-host fonts and preload them, with matched fallbacks so text doesn't shift. Keep each font's licence beside it.
- Serve images as WebP at the sizes used, with a JPEG fallback and `width` and `height` set.

## Accessibility

- Use semantic HTML, one `h1`, headings in order and a label for each section.
- Everything works by keyboard with visible focus. Icon-only links and buttons need accessible names.
- With `prefers-reduced-motion`, scenes show a still, finished state. Everyone else gets the pause button.

## Links

- Links to other sites and the resume open in a new tab: `target="_blank" rel="noopener"`, or `rel="me noopener"` for Amey's own profiles. Internal and email links don't.

## Search engines and AI assistants

- Keep the title, description, canonical link, share tags and JSON-LD accurate, and matching what the page says.
- Update `sitemap.xml` when adding a page, and `llms.txt` when the content changes.

## Analytics and privacy

- Umami records which sections and timeline stops were seen, and clicks on links with `data-track`. Name a new section with `data-name` and a new link with `data-track`. Renaming one splits its history.
- It only sends data from ameykamat.in, so local testing isn't counted.
- `privacy.html` must match what the site does. Update it and its date when changing what is recorded, the Umami plan (which sets how long data is kept) or third-party services. The opt-out button must keep working.

## Resume

- Edit `resume/kamat_amey.tex`, rebuild with `tectonic resume/kamat_amey.tex`, and commit the source and PDF together.
- Keep it to one page and one column, with no phone number. Look at the PDF after rebuilding.

## Before calling a change done

There is no test suite in the repo. Check in a browser:

- Widths of 320, 390, 1000 and 1350 px, with no sideways scrolling and no console errors
- axe finds no accessibility problems, both at the top and after scrolling
- Pause button, reduced motion, and the page with WebGL unavailable
- No broken links, and tracking events still fire
- After a push, the live files match the repo
