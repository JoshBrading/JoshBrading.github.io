# joshbrading.com verification map

This is the maintained list of what visitors can do on the site and how to prove that it works. Read this first, then the file for the feature you changed.

## Baseline preconditions

- `verify.mjs launch` printed `READY`, and `verify.mjs doctor` shows no `FAIL`.
- The `videos` and `links` journeys, and one step of `projects`, need internet access.
- Never drive an instance that this run did not start.

## Driving conventions

- `verify.mjs` means `node .claude/skills/verify-joshbrading/verify.mjs`, run from the site's root folder.
- Find elements by role and accessible name, not by position or CSS class.
- The site stores nothing, so there is no data to restore.

## Proof and skip reporting

- Keep the journey's `.txt` file and its screenshots, and look at the screenshots.
- Name the journey and the page size with every result.
- Report a step you could not run, with the command and the reason.

## Feature entry contract

Each file has an H1, one paragraph, and four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.mjs`, `Gotchas`.

## Features

- [Browse projects](./projects.md) covers the home page cards and every project page.
- [Navigate](./navigation.md) covers the sidebar, the phone menu and old addresses.
- [Watch videos](./videos.md) covers the site's own videos and the YouTube embeds.
- [View 3D work](./art.md) covers the gallery and the full-size images.
- [Find links and contact](./links.md) covers the Links page, the Contact page and the icons.
- [Read at any window size](./layout.md) covers phone to wide screen, and centering.
