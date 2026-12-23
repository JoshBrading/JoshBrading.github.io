# Read at any window size

Every page fits and looks right from a small phone to an ultrawide monitor, and the Links page sits in the middle of the window.

## Sub-features

- `layout-fit` keeps content inside the window, with no overlapping or squeezed text, at 11 screen shapes and at each width where the style changes.
- `layout-centered` centers the Links page both ways.
- `layout-looks` is judged by eye from picture sheets.

## How to get to it (user POV)

- Open any page on a phone, tablet, laptop or large monitor.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md).

- **Whole journey.** Run `verify.mjs check layout`. Every line says `PASS`.
- **One size.** Run `verify.mjs goto dillos-dilemma 820 1180`, then `verify.mjs snap dillo-tablet`.
- **Looks.** Run `verify.mjs sheet all`, or name screens: `small-phone`, `phone`, `phone-landscape`, `tablet`, `tablet-landscape`, `old-4x3`, `laptop`, `desktop`, `tall-monitor`, `ultrawide`, `ultrawide-large`. Open each `sheet-<screen>-<number>.png`. Every page is there from top to bottom.
- **Proof.** The sheets, `layout.txt`, `layout-home-phone.png` and `layout-home-laptop.png`. A page that does not fit also gets `layout-FAIL-<page>-<screen>.png`.

## Gotchas

- The check does not find bad colors, odd spacing or empty areas, so look at the sheets too.
- YouTube videos below the first screen are blank in the sheets, because they were not scrolled into view. The `videos` journey proves that they play.
- Screens wider than 1920 pixels show the 1920 layout in the middle.
- Long code lines scroll inside their own box on purpose and are ignored.
- The widths where the style changes are in `EDGES` in `verify.mjs`. Update them when you add or move a rule in `style.css`.
