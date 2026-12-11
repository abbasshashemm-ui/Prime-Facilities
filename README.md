# Prime Facilities website

Bilingual (English / Arabic, RTL) one-page site for Prime Facilities, built on brand direction B, "One Point".

- Static site: `index.html`, the 3D bundle and stills in `assets/`, plus icons (`favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`) and the share image `og.png`. Vercel needs no build step: the built files are committed.
- Fonts load from Google Fonts. GSAP 3.12.5 and ScrollTrigger load from cdnjs.
- Set the business contact details in the `CFG` object at the top of the page script:
  - `phone`: shown as written, e.g. `+961 …`
  - `wa`: digits only, used for wa.me links

## 3D
Two scenes are drawn with three.js, both from `tools/scene/scene.js`, bundled to `assets/scene.js` (about 140 KB gzipped):

- Materials are physically based (glass, water, panels and metal reflect a soft studio environment) under a warm low sun with soft shadows. Motion is kept calm: the model fades in and settles instead of building piece by piece.
- **Hero street model.** Every service has a part on the model: hotspots and taps open that service, and the job story (reported, booked, signed off) plays once on load.
- **Coverage map** in "Where we work". It mounts only when that section comes near.

Fallbacks:
- `assets/hero-d.webp` and `assets/hero-m.webp` are stills of the same model. They show before the 3D loads, and in its place when WebGL is missing, Data Saver is on or the script fails.
- Hotspots still work on the stills, using the positions in `POSE` in `index.html`.
- Without 3D the map is left out and the areas list stands alone.
- Reduced-motion users get the final state with no build-up or parallax.

To change the model or the map:

```
cd tools/scene
npm ci
npm run build        # writes assets/scene.js
npm run poster       # re-renders the stills and prints a new POSE line to paste into index.html (needs Playwright)
npm run map-data     # only if the border data changes: writes lebanon.json
```

Run `npm run poster` after any change to the model, its colours or its camera, or the stills and hotspots will drift from the live 3D.

The images in `assets/p` (services, Who calls us) and `assets/v` (job-thread photos) are generated model images, not renders of the 3D street. `assets/p` images are cut out of their navy background with rembg (`bria-rmbg` keeps the navy plinths; run one image per process, as a batch runs out of memory), then trimmed and centred on transparent 4:3 WebPs: 400x300 for services, 1200x900 for Who calls us. `assets/v` images keep their background: 960x720 WebP. The van photo is mirrored so the van is in the right-hand lane.

Map border: Natural Earth 1:10m (public domain), via the world-atlas package. Area posts sit at each governorate's main town (`AREA_LL` in `index.html`). Add coordinates there for any new area.

## Before launch
- Replace the placeholder phone number (`CFG.phone`, `CFG.wa`).
- Have a native speaker proofread the Arabic copy, including the hero story and hotspot lines.
- Confirm the service promises (photo updates, written quotations, return visits) and cut the areas list to the real launch areas.
- When a custom domain is connected, update `og:url`, `og:image` and the canonical link in `index.html`; they point at prime-facilities.vercel.app.

## Deploy
Import this repository in Vercel. Set the framework preset to "Other" and leave the build command and output directory empty. `tools/` holds build tooling only; Vercel does not run it.
