# View 3D work

The 3D Work page is a gallery of 17 images. Clicking one opens a larger version.

## Sub-features

- `art-gallery` loads every thumbnail.
- `art-open` opens the larger image for each thumbnail.

## How to get to it (user POV)

- Click `3D Work` in the sidebar, or in the Menu on a phone.
- Open `/art`.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md).

- **Whole journey.** Run `verify.mjs check art`. Every line says `PASS`.
- **One image.** Run `verify.mjs goto art`, then `verify.mjs click link "Arena level"`. The command prints an address that ends in `/img/art-arena.jpg`.
- **Proof.** `art-gallery.png` shows the thumbnails, and `art-full-image.png` shows an opened image.

## Gotchas

- Thumbnails load only when they are near the window. Scroll before calling one broken.
- The image count is `ART` in `verify.mjs`. Update it when images are added.
