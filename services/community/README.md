# Community worker

The existing LoopCut worker stores export receipts and serves previously published stickers. The web application ships separately on Vercel. Its AI and encoder run locally on the user's device. The worker accepts write requests signed with the existing production project's Vercel OIDC identity. Preview exports can run independently of the counter.

The original handler lives in `src/service.js`. The bundled entry is `worker/index.js`. The host binds an object-storage bucket as `BUCKET`. Build from this directory with Node 24 and npm.

```sh
npm ci
npm run build
npm run validate
```
