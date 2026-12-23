# Find links and contact

The Links page has three buttons. The Contact page has a short bio, an email button and two icons. The home page has the same two icons.

## Sub-features

- `links-external` sends LinkedIn and GitHub to the right sites from all three pages.
- `links-home` returns from Links to the home page.
- `links-email` offers an email link on Contact.

## How to get to it (user POV)

- Click `Links` or `Contact` in the sidebar, or in the Menu on a phone.
- Scroll to the bottom of the home page for the icons.

## Driving it with verify.mjs

Preconditions:

- The baseline in [README.md](./README.md), with internet access.

- **Whole journey.** Run `verify.mjs check links`. Every line says `PASS`.
- **One link.** Run `verify.mjs goto links`, then `verify.mjs click link GitHub`. The command prints an address on `github.com`.
- **Proof.** `links-page.png` and `contact-page.png`.

## Gotchas

- LinkedIn blocks automated browsers and may show an error page. The check proves where the link goes, not that the profile loads.
- The email button is checked but not clicked, because a click would open a mail app.
- Links inside the project pages' text are not covered here.
