# Navigate

A sidebar with a photo and four links is on every page except Links. On phones the links sit behind a Menu button. Addresses from the old site still work.

## Sub-features

- `navigation-sidebar` opens Programming, 3D Work, Links and Contact.
- `navigation-photo` returns to the home page.
- `navigation-menu` shows and hides the links on a phone.
- `navigation-old` sends `/programming` and `/fiea` to the home page.

## How to get to it (user POV)

- Click a sidebar link or the photo in a window at least 768 pixels wide.
- Press `Menu` in a narrower window, then a link.
- Open an old bookmark.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md).

- **Whole journey.** Run `verify.mjs check navigation`. Every line says `PASS`.
- **Phone menu.** Run `verify.mjs goto pvz 390 844`, then `verify.mjs click checkbox Menu`, then `verify.mjs click link Contact`. The last command prints an address that ends in `/contact.html`.
- **Proof.** `navigation-menu-open.png` shows the open phone menu, and `navigation-redirected.png` shows the home page.

## Gotchas

- Menu is a checkbox with a label, because the site has no JavaScript. Its role is `checkbox`, not `button`.
- The Links page has no sidebar on purpose. Leave it with `Home Page`.
