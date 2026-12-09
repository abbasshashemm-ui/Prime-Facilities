# Prime Facilities website

Bilingual (English / Arabic, RTL) one-page site for Prime Facilities, built on brand direction B, "One Point".

- Static site: a single `index.html`, with no build step.
- Fonts load from Google Fonts. GSAP 3.12.5 and ScrollTrigger load from cdnjs.
- Set the business contact details in the `CFG` object at the top of the page script:
  - `phone`: shown as written, e.g. `+961 …`
  - `wa`: digits only, used for wa.me links

## Before launch
- Replace the placeholder phone number (`CFG.phone`, `CFG.wa`).
- Have a native speaker proofread the Arabic copy.
- Confirm the service promises (photo updates, written quotations, return visits) and cut the areas list to the real launch areas.

## Deploy
Import this repository in Vercel. Set the framework preset to "Other" and leave the build command and output directory empty.
