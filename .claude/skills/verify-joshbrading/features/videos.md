# Watch videos

Thirteen clips on six project pages, and three YouTube videos on two pages, start by themselves without sound.

## Sub-features

- `videos-local` plays the site's own clips.
- `videos-youtube` plays the embeds on Custom Game Engine and Drop King.

## How to get to it (user POV)

- Open a project page and scroll to the video.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with internet access for YouTube.

- **Whole journey.** Run `verify.mjs check videos`. Each video's time moves, `paused` is false and `muted` is true.
- **One page.** Run `verify.mjs goto cge`, then `verify.mjs snap cge`.
- **Proof.** `videos-<page>.png` for each page with clips, and `videos-<page>-<number>.png` for each YouTube video.

## Gotchas

- Chrome pauses muted videos that are off screen or in a background tab. Scroll to a video before judging it.
- YouTube shows Error 153 when a page is opened as a file. Always use the launched address.
- YouTube can show a sign-in or bot check to automated browsers. Report that as a failure with the screenshot, then check the page in a normal browser.
- The Steam box on Dillo's Dilemma is an embed from another site. Its presence is only visible in a screenshot.
