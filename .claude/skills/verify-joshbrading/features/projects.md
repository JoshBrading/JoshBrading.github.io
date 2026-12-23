# Browse projects

The home page shows nine project cards. Eight open a page on the site, and Plants Vs Stroggs opens GitHub.

## Sub-features

- `projects-cards` shows all nine cards with their images.
- `projects-open` opens each project page with its heading and images.
- `projects-external` sends Plants Vs Stroggs to its GitHub repository.
- `projects-unlisted` opens 3D Tower Defense by address only.

## How to get to it (user POV)

- Open the home page and click anywhere on a card.
- Open a project's address, such as `/pvz` or `/pvz.html`.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md).

- **Whole journey.** Run `verify.mjs check projects`. Every line says `PASS`.
- **One card.** Run `verify.mjs goto index.html`, then `verify.mjs click link "Drop King"`. The command prints an address that ends in `/drop-king.html`.
- **Proof.** `projects-home.png` shows the cards, and `projects-opened.png` shows Dillo's Dilemma after the click.

## Gotchas

- A card's accessible name is its title plus its description, so `click` matches on the title.
- The gold "Highlighted Project" borders on Dillo's Dilemma and Custom Game Engine must be visible. Excitebike, Plants Vs Zombies and Drop King are cropped on purpose.
- 3D Tower Defense is not on the home page on purpose.
- The card list is in `CARDS` in `verify.mjs`. Update it when a project is added.
