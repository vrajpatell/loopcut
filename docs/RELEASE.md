# Engineering and release notes

## Starting point

The existing Vercel production snapshot was a Next.js 16 app with a browser media engine, GIF samples, link resolver, local preview, and an OIDC-backed export counter. It had no source connection to the newly supplied GitHub repository, whose main branch held a single README. The feature branch imports the production source and layers the upgrade over it. The existing community service uses an object-storage bucket. There is no dedicated Render inference service.

The public production site loaded in desktop Chrome without signing in. Baseline conversion of the default Cool Cat animation took approximately 1.75 seconds. This was a single interactive observation on a different input from the segmentation benchmarks.

## Implemented

- Self-hosted DeepLab and Selfie Segmenter inference, lazy-loaded when enabled. Original, main region, multiple selected regions, people, animals, recognized objects and category selection. Preview original, colored replacement and per-frame alpha compositing.
- Component matching by class, centroid and area, mask-change detection and selective temporal smoothing. Fast, Balanced and High quality affect category/confidence and smoothing behavior; the person provider always uses its confidence mask. Lost tracking reports an error.
- Timeline thumbnails, seek/play/pause, trim bounds, motion-ranked clip suggestions and nearest thumbnail endpoints for loops. Fitted rotation, zoom, padding, flips, brightness, contrast, saturation, speed, reverse, still extraction, captions, emoji, text color/size, undo, redo and reset.
- Fixed canvas and byte limits for the WhatsApp preset. Transparent margin, adaptive frame rate and quality, duplicate-frame coalescing, and checks of RIFF length, image dimensions, frame count, timing and alpha metadata. Custom sizes remain available. Longer selections require user adjustment.
- Batch conversion with cancellation, per-file progress, duplicate suppression, and ZIP metadata. Local-only opt-in library, favorites, collection labels, search, rename, delete and ZIP export. Copy and share are feature-detected. Export receipts count generated files separately from native imports.
- Same-origin relay with HTTPS-only public DNS validation, connection pinning, per-hop redirect checks, streaming byte limit, timeouts and instance-local rate limits. The import decoder recognizes supported signatures. Uploads are processed in memory and never sent to an inference backend. Legacy public links remain readable. The UI has no route to publish new private uploads.
- SEO metadata, guide, privacy and use terms, sitemap, robots and security headers. Sample assets and third-party notices are included.

## HTTP surface

| Route | Purpose |
| --- | --- |
| GET /api/source?post=ID | Returns a resolved public X MP4 URL or a structured error. Depends on public upstream availability. |
| GET /api/source?url=URL | Relays a validated public media stream with a 32 MiB cap. Errors include 413, 422 and 429. |
| GET /api/community/count | Reads the existing aggregate export count. |
| POST /api/community/exports/UUID | Same-origin receipt, forwarded using server-side Vercel OIDC. Production worker deduplicates UUIDs. |
| GET /s/UUID and GET /api/community/stickers/UUID | Read-only compatibility for previously published stickers. |

## Configuration, preview and rollback

Basic editing and inference require no application secrets. Build-time outbound access is needed for npm and the checksum-pinned Google model files. Vercel supplies its OIDC identity and platform variables. The production canonical URL may use VERCEL_PROJECT_PRODUCTION_URL. The optional worker needs the BUCKET binding and trusts the original production project's issuer, audience, subject and project ID. Local and preview exports can succeed without writing to production analytics.

Build from the repository root as Next.js with Node 24. In the existing Vercel project deploy the feature branch as a protected Preview. Confirm that the result is a Preview, load the models, run the export matrix and verify the public production address separately. After maintainer approval, merge and promote the reviewed deployment. To roll back, reassign the production alias to the previous known-good deployment in Vercel and revert or fix the change through a PR. The prior deployment at audit was dpl_8MT5PterWSBU3eVxEWhE5mpyTSGf. The independently deployed worker needs no update to serve existing public links or production receipts.

## Evidence and release gaps

The checked-in evidence comes from the actual local production build and browser export. Chromium ran at an emulated 390 × 844 viewport; the same test checked overflow at 412 × 915, 768 × 1024 and 1440 × 900. The browser environment used CPU inference and software graphics. Pillow independently decoded every resulting frame and confirmed both transparent and opaque pixels. Timings measure a single export click to the result dialog, with the model already available for preview. They are not hardware performance targets.

| Fixture | Frames | Dimensions | Duration | File bytes | Export |
| --- | ---: | --- | ---: | ---: | ---: |
| Portrait JPEG, person model | 1 | 512 × 512 | still | 21,982 | 2.05 s |
| Moving portrait GIF, DeepLab | 5 | 512 × 512 | 600 ms | 111,646 | 3.27 s |

WebKit 26.5 also passed both model exports, per-frame alpha checks, opt-in library persistence within the session, duplicate checks and ZIP extraction. Its outputs measured 22,558 and 113,318 bytes. An initial WebKit run exposed a blank-canvas serialization issue; the final encoder draws the inset directly and reads the pixels before encoding. IndexedDB now stores bytes portably and can read previously saved blobs. In this Linux headless Firefox environment, the AI provider could not initialize. Firefox 153 passed the original-background export, alpha, collection and ZIP flow. Actual iOS Safari and WhatsApp remain untested.

Screenshot evidence: [portrait](examples/portrait-mobile.png) and [animated](examples/animation-mobile.png). The photo is the US Navy portrait of Grace Hopper distributed in Matplotlib sample data. The GIF fixture translates that portrait; these measurements do not establish accuracy on independent subjects or real occlusions.

Open work before a full 2.0 production release includes optical flow and longer occlusion reacquisition, arbitrary instance tracking, hair/fur ground-truth evaluation, exact coded-frame navigation for variable-frame-rate videos, manual erase/restore, outlines, image backgrounds, auto-framing, more animation effects, richer reaction suggestions and native pack export. Named collections currently export as generic archives. A native companion remains a separate option. Global abuse quotas, comprehensive privacy analytics, installable offline PWA, a real-device and codec compatibility matrix, peak RAM, model cold starts and sustained throughput also remain open. Inference runs on the client and can cause main-thread pauses on older phones. Browser validation checks encoded structure; independent decoder coverage is in the regression suite. Actual iOS/Android WhatsApp import has not been verified.
