# MixScope AI

MixScope AI is a browser-based audio analysis project for people learning to mix music. I’m building it as part of my coursework to explore how measurements can help you decide what to listen for when comparing your mix with a reference track.

Take the low end, for example. If your mix has more energy below 250 Hz than the reference, should you turn down the bass? It depends on the arrangement. A useful next step is to listen to the kick and bass separately, then together, and compare the two tracks at a similar volume.

That’s the kind of feedback I want MixScope to give. The goal is to connect each measurement to something you can try in FL Studio and check by ear.

## Design goals

- Keep audio in the browser. Use the Web Audio API for decoding and playback and run the analysis in a Web Worker.
- Compare the mix with a reference track or a genre profile. Treat both as context, not a target.
- Make the full report available without AI. Let an optional local model help select relevant explanations.

The [project specification](docs/PRODUCT.md) covers the measurement methods, accuracy targets, and privacy requirements in more detail. It’s written in Russian.

## Local development

Use Node.js 24.x and npm. From the project root, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Press Ctrl+C to stop the server.

### Running checks

Install Chromium once for the Playwright browser tests, then run the full set of checks.

```sh
npx playwright install chromium
npm run verify
```

This runs the tooling checks, ESLint, TypeScript, the production build, and the application tests. To run just the application tests, use `npm test`.

### Previewing the production build

```sh
npm run build
npm run preview
```

Vite writes the static files to `dist/` and serves them locally for preview.
