---
name: verify-joshbrading
description: Launches and drives the joshbrading.com static website in a real headless Chrome and captures proof. Use after any change to its HTML, CSS, images, videos or links, before pushing it, or when asked to verify, test or screenshot the site.
---

# Verify joshbrading.com

The app is a folder of plain HTML pages with one `style.css`. It has no build step and no JavaScript. GitHub Pages will host it. The user surface is the pages in a browser, at phone, tablet and desktop sizes.

`verify.mjs`, next to this file, does everything. It needs Node 22 or later and Chrome (or Edge), and no packages. Set `CHROME` if Chrome is in an unusual place. Run every command from the site's root folder.

## Launch

```
node .claude/skills/verify-joshbrading/verify.mjs launch
```

It prints `READY http://localhost:<port>` and the evidence folder. By then the server answers and a Chrome tab is open. There is no seed data. The server reads files from disk on each request, so edits show on the next page load without a relaunch.

Two runs can work side by side. Add `--run <name>` to every command of the second run. Each run has its own ports, Chrome profile and evidence folder. A run stops itself after 30 minutes.

The server copies two GitHub Pages rules: `/cge` serves `cge.html`, and file names are case-sensitive.

## Doctor

```
node .claude/skills/verify-joshbrading/verify.mjs doctor
```

It changes nothing. It checks the Node version, that the server belongs to this run and serves this checkout, and that our Chrome tab is alive. If any line says `FAIL`, run `stop`, then `launch`. Exit code 1 means a failure.

## Drive

Before a push, run everything. This takes about 90 seconds and needs no `launch` or `stop`. It opens four browsers at a time and cleans up after itself.

```
node .claude/skills/verify-joshbrading/verify.mjs full
```

It runs every journey and makes picture sheets of every page at 11 screen shapes. Then open the `sheet-<screen>-<number>.png` files and look at them. That is the only check of whether the site looks good.

During work, launch once and run only what matches your change:

```
node .claude/skills/verify-joshbrading/verify.mjs sheet phone tablet ultrawide
node .claude/skills/verify-joshbrading/verify.mjs check videos layout
```

The journeys are `projects`, `navigation`, `videos`, `art`, `links` and `layout`. Each has a file in [features/](features/README.md). `check all` takes about three minutes, so prefer `full`. Each check prints `PASS` or `FAIL`, and exit code 1 means a failure.

Drive one step at a time with these. The tab keeps its page and size between commands.

```
node .claude/skills/verify-joshbrading/verify.mjs goto pvz 390 844       # page, width, height
node .claude/skills/verify-joshbrading/verify.mjs click checkbox Menu    # role, accessible name
node .claude/skills/verify-joshbrading/verify.mjs click link Contact
node .claude/skills/verify-joshbrading/verify.mjs aria                   # what is on the page, by role and name
node .claude/skills/verify-joshbrading/verify.mjs snap after-click       # <name>.png and <name>.aria.txt
```

`click` presses the real mouse on one visible element. It matches the whole name, or else the start of it, and refuses if several match.

Do not run two commands against the same run at once. They share one tab.

## Evidence

Each launch, and each `full`, makes `.claude/skills/verify-joshbrading/evidence/<UTC time>-<run>/`. It holds `<journey>.txt` with every result, plus screenshots and `.aria.txt` files. Git ignores the folder.

- Reach pages by clicking what a visitor clicks. Use `goto` for a start page or an address people have bookmarked.
- Capture the state before and after an action.
- Open the screenshots and look at them. A passing check does not prove that a page looks right.
- A video counts as playing only when its time moves. An `autoplay` attribute proves nothing.
- Report what you skipped and why. Do not weaken a check to make it pass. If the site changed on purpose, update the check and its feature file.

A local pass does not cover the real host. After a push, these still need a check on the live address: the Pages build, the custom domain, HTTPS, and DNS.

## Cleanup

```
node .claude/skills/verify-joshbrading/verify.mjs stop
```

It stops only the server and Chrome that this run started, and deletes the run's temporary folder. Evidence stays. Run it after failed attempts too. Never kill Chrome by process name, because the user's own browser would close.
