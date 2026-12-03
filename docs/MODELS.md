# Models, runtime and assets

The browser uses the Apache-2.0 MediaPipe Tasks Vision package (pinned to 0.10.32) and locally served Google MediaPipe TFLite weights. The build verifies exact bytes before serving them. Upstream metadata and the Apache license text are linked below. Retain notices when redistributing model or runtime assets.

| Weight | Role | Redistribution reference |
| --- | --- | --- |
| DeepLab v3, float32 v1 | General 21-class semantic masks used for categories and component tracking | [Model card and license](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-DeepLab-V3) |
| Selfie segmenter, float16 v1 | Person foreground probability | [Google model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf) |
| MediaPipe Tasks Vision | CPU inference with WASM | [MediaPipe](https://github.com/google-ai-edge/mediapipe) |

Exact download URLs and SHA-256 checks are in [the build script](../scripts/model-assets.mjs). [Apache License 2.0](licenses/Apache-2.0.txt). DeepLab recognizes a fixed vocabulary. A same-class connected component can represent more than one touching subject. The temporal match is a heuristic. Neither model identifies individuals.

BiRefNet, U²-Net, IS-Net, rembg, ONNX Runtime, SAM 2 and Robust Video Matting are outside this release. The browser pipeline avoids a server inference dependency. Candidate weights for an alternative provider need separate checkpoint-specific license and quality review before distribution.

Vendor notices for gifenc, gifuct, schema-parser, jSquash and libwebp are retained in public/vendor. The bundled DM Sans license is in public/fonts. Other npm dependencies and their exact versions are recorded in the lockfiles; installed packages include their own license metadata and texts. No project-wide open-source license has been selected for the original application code.
