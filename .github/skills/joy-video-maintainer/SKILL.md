---
name: joy-video-maintainer
description: Maintain and troubleshoot the Joy Karya Mandiri automated video app and GitHub Actions workflow.
---

# Joy Video Maintainer

Use this skill when modifying the automated video generator or its deployment.

## Repository layout

- `index.html` contains the browser application and production logic.
- `robot/buat.mjs` runs the application in Playwright for scheduled generation.
- `.github/workflows/video.yml` is the active workflow.
- `video.yml` and `buat.mjs` are compatibility copies and must stay synchronized with the workflow and robot scripts.
- `sw.js` and `manifest.json` are the PWA cache and installation metadata.

## Validation

1. Check JavaScript syntax with `node --check robot/buat.mjs`.
2. Check JavaScript syntax with `node --check buat.mjs`.
3. Confirm workflow YAML is valid.
4. Start a local static server and verify `index.html`, `manifest.json`, and `sw.js` return HTTP 200.
5. Do not print or commit Gemini or Cloudflare secrets.

## Workflow changes

- Keep `GEMINI_API_KEY`, `CF_ACCOUNT_ID`, and `CF_API_TOKEN` in GitHub Actions secrets.
- The scheduled workflow generates 3 videos; manual runs offer 3, 4, or 5 videos.
- Keep generation count capped at 5 in the runner script.
- Preserve history through `riwayat.json`; cache keys must use a unique run key with a stable restore prefix.
- Upload generated files only from `hasil/` and use `if-no-files-found: ignore`.
- Prefer Playwright from the checked-in workflow, and keep browser automation headless.
