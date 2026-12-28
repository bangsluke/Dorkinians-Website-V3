# Animation lab

Prototypes behind the "Dorkinians animation ideas" gallery. Nothing here is part of the site or its build. Each scene is a mock-up of a site page with an animation on it, filmed frame by frame into a short clip.

## Run it

Needs Node, `ffmpeg`, Python with Pillow and NumPy, and Playwright.

```bash
cd scripts/animation-lab
npm install
ln -s ../../public pub
python3 bg.py
node render.mjs still card-pack
node render.mjs video 'w0*' 'w1*'
```

Stills go to `stills/`, clips to `out/`. With any static server running in this folder, `rig.html?scene=card-pack&live` plays a scene in the browser.

## What is where

- `scenes/` - the scenes, grouped by page. `wrapped.js` has one per Wrapped slide (`w01` to `w12`).
- `scenes/lib.js`, `rig.js`, `three-kit.js` - shared page mock-ups, sparks, confetti and the 3D crest.
- `gallery/ideas.js` - every idea: what happens, when it plays, how big a job it is, and which to start with.
- `scenes/volley.js` - "Mix 1", the combined opener. Combined demos go in `MIXES` in `gallery/ideas.js`, so ideas 1 to 90 keep their numbers.
- `gallery/build.mjs`, `pack.py` - build the gallery page from finished clips. `w-full` is `w01` to `w12` joined with ffmpeg.
- `scenes/more1.js`, `more2.js`, `gallery/ideas-more.js` - the second gallery, ideas 101 onwards, for sections that did not move yet. `cd gallery && node collect-more.mjs` gathers the clips and builds it into `gallery2/`.
- `scenes/more3.js`, `more4.js`, `gallery/ideas-three.js` - the third gallery, ideas 201 onwards plus the two maybes (101 and 132). `node collect-more.mjs three` builds it into `gallery3/`.
- `scenes/more5.js`, `more6.js`, `gallery/ideas-four.js` - the fourth gallery, ideas 301 onwards: penalties, the picture for players without a photo, and graphics that still had nothing. `node collect-more.mjs four` builds it into `gallery4/`.
- `scenes/more7.js`, `more8.js`, `gallery/ideas-five.js` - the fifth gallery, ideas 401 onwards: Top 5, stat icons, records, searching and filtering, empty pages and pop-ups. `node collect-more.mjs five` builds it into `gallery5/`.

## Before building any of these in the site

- Follow the version gating steps in `AGENTS.md`.
- Use Framer Motion, which the site already has. GSAP is only here for filming.
- Respect reduced motion, let any tap finish the animation, and play each entrance once per visit.
- Season replay needs a league table saved each week. The site only has final tables, so the game-by-game path in the clip is made up.
- The player card rating is a placeholder and needs a formula.
- Wrapped sharing takes a picture of the slide, so it must jump to the finished state first. Pause should freeze the animation.
- Players other than Luke are made up and most numbers are samples.
