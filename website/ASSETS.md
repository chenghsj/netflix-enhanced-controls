# Website media

There are no drawn illustrations on the site. Everything pictured is footage or a capture of the extension.

- `video/platform.mp4` is "Train arriving to a subway station" from [Mixkit](https://mixkit.co/free-stock-video/train-arriving-to-a-subway-station-1622/) (clip 1622). Its page said "Free" (Mixkit Stock Video Free License) on 2026-12-25. Scaled to 1600 × 900, without sound; its 24 frames a second play as 30. It stays outside `assets/` so that the Worker serves it: Cloudflare's static assets ignore Range requests, which seeking needs.
- `platform-poster.webp` and `platform-empty.webp` are frames of that clip at 10.1 and 12.5 seconds. The demo starts at the first and stops when the platform is empty, so one press of the rewind key brings the train back.
- `change-key.webp` is a 2× capture of the real Record shortcut window in the settings of the English 0.8.0 extension, dark colours, with Rewind changed from the left arrow to Q.
- `share.jpg` is a 1200 × 630 browser rendering of the same platform with a Q key and the headline.
- `atkinson-next.woff2` is the Latin subset of Atkinson Hyperlegible Next, a typeface made to keep letters easy to tell apart. SIL Open Font License, see `atkinson-license.txt`.
- The extension mark and browser icons are from the repository.

Colours in `src/styles.css` are taken from the clip: tile in shadow, headlights and the line at the platform edge.
