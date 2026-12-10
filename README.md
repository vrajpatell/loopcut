# LoopCut Sticker Studio

LoopCut turns public X clips, GIFs, videos and images into static or animated stickers. Editing and foreground segmentation run in the browser, including on uploads. The WhatsApp preset keeps the complete source on a 512 × 512 transparent canvas. No account, phone number, API subscription or GPU server is required.

[Public production studio](https://loopcut-sticker-studio.vercel.app) · [Implementation and release notes](docs/RELEASE.md) · [Licenses](docs/MODELS.md)

| Source portrait | Person segmentation | Animated export |
| --- | --- | --- |
| <img src="docs/examples/source.jpg" width="150" alt="Original photograph of Grace Hopper"> | <img src="docs/examples/portrait.webp" width="150" alt="Foreground after segmentation"> | <img src="docs/examples/animation.webp" width="150" alt="Moving subject in a transparent WebP"> |

## Use the studio

1. Upload a file, paste an image, choose a sample, or load an accessible public link.
2. Trim the clip, turn on **Remove background (AI)**, and select the subjects to keep. Preview the original to compare. Additional controls handle transforms, color, captions and playback.
3. Choose the WhatsApp canvas or a custom WebP size and select **Create sticker**. Review the result. `lib/send.ts` shows the route WhatsApp turns into a real sticker on each device: on iPhone the result is shown as a GIF so press-and-hold **Copy** and paste sends it as a sticker (moving stickers keep their frames); on Android and computers, **Download sticker** and WhatsApp's **Create** sticker maker, because browsers hand shared or pasted files to WhatsApp as photos.
4. To keep a sticker on this device, select **Save to my library**. Saved items can be renamed, grouped, favorited, searched, exported as a ZIP or deleted. Multiple-file conversion is available under the import controls.
5. **Sticker outline** adds a die-cut border in any color. It is computed per frame from the subject's alpha, so it follows animated subjects.
6. **Make a sticker pack** in My library turns one collection into a WhatsApp `.wastickers` file (3–30 stickers at 512 × 512, all static or all animated, with a generated 96 × 96 tray icon) or a Telegram ZIP of numbered files, a 100 × 100 icon and @Stickers instructions. Packs are checked against each platform's limits before download.
7. Install the studio as an app. On Android it registers as a **share target**, so a video, GIF, photo or X post link shared from another app opens in the editor. Shared files are handed over in Cache Storage on the device and are not uploaded. After the first visit the editor and models work offline.

WhatsApp determines how a browser clipboard item or a shared file enters a conversation. The studio has no verified direct native-sticker paste integration. A collection ZIP is an archive. A `.wastickers` pack is the archive layout read by sticker-maker apps, which pass packs to WhatsApp; WhatsApp itself only accepts packs from installed apps. Telegram does not accept animated WebP, so animated stickers go into a Telegram download as still PNGs. See the [official sticker-pack integration](https://github.com/WhatsApp/stickers) for the native app interfaces.

## Run locally

Use Node 24 and npm. The first build or development start downloads two pinned models from Google's model distribution, checks their SHA-256 digests, and stages them with the WASM runtime. Inference subsequently reads same-origin assets.

```sh
npm ci
npm run dev
```

Open the local address printed by Next.js. For a production build, run `npm run build` followed by `npm start`.

## Verify a change

```sh
npm test
npm run lint
npm run build
npm run typecheck
npm audit
```

To run the browser integration against the local production server, install Python packages `playwright` and `Pillow`, install browsers with `python -m playwright install --with-deps chromium firefox webkit`, then run:

```sh
npm start -- --hostname 127.0.0.1 --port 3045
# In a second terminal
python tests/browser.py --browser chromium
python tests/browser.py --browser firefox
python tests/browser.py --browser webkit
```

The browser test imports the supplied public-domain portrait and a moving GIF derived from it, runs the real models, downloads and independently decodes each WebP, checks transparency on every frame, tests local deduplication, and reads the downloaded ZIP. `--evidence DIR` writes the outputs and screenshots.

## Architecture

```mermaid
flowchart TD
  A["Upload, paste or public URL"] --> B["Browser decoder"]
  A --> C["Next.js public media relay"]
  C --> B
  B --> D["Timeline and canvas editor"]
  D --> E["Optional local MediaPipe inference"]
  E --> F["WebP encoder"]
  D --> F
  F --> G["Byte validation"]
  G --> H["Download, clipboard or share"]
  G --> I["Opt-in IndexedDB library"]
  G --> J["Anonymous export receipt"]
  J --> K["Community worker and object storage"]
```

| Path | Contents |
| --- | --- |
| `app/` | Next.js pages, editor UI, local collections, batch export and public API routes |
| `lib/` | Segmentation providers, component tracking, transformations, X discovery, storage and relay checks |
| `public/media.js`, `public/validate.mjs` | Decoders, full-frame animated WebP muxing, compression and container checks |
| `lib/outline.ts`, `lib/packs.ts`, `lib/share.ts` | Outline distance transform, WhatsApp/Telegram pack rules and layout, share-target link parsing |
| `app/manifest.ts`, `public/sw.js`, `app/share-target/` | Install manifest, offline caching and the share target (with a text-only server fallback) |
| `scripts/model-assets.mjs` | Reproducible model staging |
| `services/community/` | Source, bundle and build configuration of the existing independent counter and legacy sharing service |
| `tests/`, `docs/examples/` | Unit and browser tests, independently decoded outputs and mobile screenshots |
