# Style guide: what good looks like

The standard for every screen a judge sees is the craft of the best sites on Awwwards. Those sites are judged by a jury on four weighted criteria ([awwwards.com/about-evaluation](https://www.awwwards.com/about-evaluation)): **design 40 %, usability 30 %, creativity 20 %, content 10 %**. Design and usability are 70 % of the score, so the look is won on fundamentals (type, space, hierarchy, speed), and the showpiece adds the rest.

This guide replaces most of the old ban list. A list of bans only says what to remove, and a screen with everything removed is flat and forgettable. The rules below say what to put in.

## 1. Pull references first

Before any look is proposed, open real winners and take the look from them, not from memory. Memory gives the average of everything, which is the generic AI look.

1. Open Awwwards and browse the current winners: [Sites of the Day](https://www.awwwards.com/websites/sites_of_the_day/), plus the collections that fit the project, for example [three.js](https://www.awwwards.com/websites/three-js/), [WebGL](https://www.awwwards.com/websites/webgl/), [data visualization](https://www.awwwards.com/websites/data-visualization/), [typography](https://www.awwwards.com/websites/typography/) and [3D](https://www.awwwards.com/websites/3d/). If the site can't be opened, search for "Awwwards Site of the Day" with the subject and the current year, and say at the checkpoint that the references came from search results.
2. Pick **three reference sites**: one for the opening screen (type and composition), one for the proof screen (how it presents numbers or a story), one for the wow screen (the kind of showpiece). Open each one and look at it; a listing thumbnail is not enough.
3. For each, write down what is actually on the screen: the largest type size relative to the viewport, how many elements are visible, the number of colours, how much of the screen is empty, what moves and when. These observations, with the site's link, go into the brief's section 6. For the wow reference, also write down what you can do in it in the first 20 seconds and what you would tell someone about it afterwards.
4. **Save one screenshot of each** at the demo laptop's viewport to `docs/parallax/references/opening.png`, `proof.png` and `wow.png`. Wait until the intro animation has finished and real content is on screen; a loader or a cookie banner is not a reference. Every builder, the judge and the critic compare against these files, so they all see the same thing even if the live site changes or loads slowly. If a site can't be captured, say so in the brief and keep its link.
5. Borrow the structure and the proportions. Never copy a site's content, artwork, name or brand.

The human sees the three references at the checkpoint and can swap any of them.

## 2. Rules for presentation screens

Presentation screens are the opening, the proof and the wow screen. They are read in seconds by someone who has never seen the project.

The sizes and counts below are starting values, not measurements. What you observed on the three references corrects them for this project.

- **Not a landing page.** Awwwards winners are mostly marketing sites; take their craft, not their content. The opening screen shows the tool's real output: a sentence computed from the data and a real record, never a slogan, a feature list or a "get started" button. A sponsor who wants to see the tool must see it working on the first screen.

- **One point per screen.** One sentence, one number or one object carries the screen. Everything else supports it or leaves.
- **Type does the work.** The main line is large: as a starting point, 6 to 10 % of the viewport width for a short headline, with tight line height (about 1.0 to 1.1) and a clear step down to the next level (at least 3 to 1 in size). Two type sizes and two weights are usually enough on one screen.
- **Space is a material.** At least half of a presentation screen is empty. Wide margins and one clear alignment axis read as confidence; filling the screen reads as a dashboard.
- **A small palette.** A near-black or near-white ground, one neutral for secondary text, and one accent colour used in very few places. A gradient, a glow or a texture is fine when it is part of the composition and there is one of it, not one per card.
- **Motion with a job.** Things arrive in order: the main line first, then the support, then the way onward. Durations of about 0.4 to 0.9 s with an ease-out curve. A number counts up once. Nothing loops for decoration, and everything respects `prefers-reduced-motion`.
- **Real content, large.** A real record, a real quote from the data, a real map or object from the project, shown big. Never stock imagery or placeholder illustrations.
- **An obvious way onward.** One primary action, large enough to hit without aiming, that goes to the next screen on the judge path.
- **Finish.** Aligned edges, consistent spacing steps, no orphaned words in the headline, no layout shift when fonts load, a sharp favicon and page title. Judges read finish as skill.

## 3. Rules for the wow screen

The wow screen is a showpiece built to be remembered. It does not have to be the working product.

- **It is remembered by one sentence.** Before building, write the sentence a judge would use an hour later to describe it to another judge. It names the project's subject: "you fly over the harbour and every ship that triggered a tender lights up with its date". A sentence that fits any entry ("a nice 3D globe") means the idea is not yet tied tightly enough to this project.
- It is something a judge can **move through or play with**: a 3D world to walk around, a live simulation of the city, plant, network or market the project is about, a replay of the real system at work, a model that reacts.
- **3D is in scope, with or without a starter,** and is often the strongest choice. It is assembled from a recipe in `wow-kit.md`, the 3D starter kit, which also holds its plan, its budget, its rungs and its finish gate.
- **Polish is what is judged, so it is never left for last:** each rung is finished and polished before the next starts, and the build ships the highest finished rung, never a half-built one.
- It looks **hard to build** and is polished: lighting, shadows, camera easing, sound if it fits, a loading state that is part of the experience.
- It is tied to the project's subject, and the strongest ones run on its real data, so the answer to "what does this have to do with the product" is one sentence.
- Under `prefers-reduced-motion` it still renders and responds to input, with camera moves cut instead of eased; it is judged with motion on.
- It works with a mouse and with touch, starts within about 3 seconds on the demo laptop, and has a 20-second path that needs no explanation. "Starts" means something on screen is moving and responds to input; heavy assets may keep streaming in after that, behind a loading state that is part of the experience.
- Other typical tools: a physics or character controller, GSAP for timelines, licensed or CC0 models and textures with credits recorded.

## 4. Rules for the working view

The working view is the one screen that shows the tool doing its job, in the form the domain's real tools use (queue, table, map, timeline). The domain's vocabulary, units, codes and view type come from the research, so a professional recognises it.

It uses the same type family, palette and spacing steps as the presentation screens, so the product feels like one thing. What differs:

- Colour signals state. Most of the view is neutral, each status colour has one meaning, and the meaning is also carried by text or an icon.
- No decoration that competes with the data: no gradient or glow on cards, rows or borders, and no marketing copy such as "AI-powered". Say what the system did in the domain's words.
- At most three levels of emphasis, with the top level on the one or two values the decision turns on.
- Density is set by what a judge can take in during a demo, not by what a shift worker tolerates. When in doubt, show fewer rows and columns, larger.

## 5. The checks

Every presentation screen passes these before the judge and the critic run. The count and empty-space checks apply to the opening and proof screens only: a wow screen that is a full-screen world is judged by the start, smoothness and memory checks instead. `docs/parallax/page-checks.js` measures the count, the empty space, the type sizes, contrast and target sizes; the thumbnail, five-second, reference and memory checks need a person's or an agent's eyes.

| Check | Pass |
| --- | --- |
| Thumbnail | In a quarter-size screenshot, exactly one thing catches the eye, and it is the screen's point |
| Five seconds | Someone who has never seen the project says what the screen is telling them after five seconds |
| Count | No more than about seven visible elements, counting a headline, a number, a button or an image as one each |
| Empty space | At least half the screen is ground |
| Reference | Side by side with its reference site, it looks like it belongs to the same class of work |
| Usability | Text contrast at least 4.5:1, targets at least 44 px, works at every viewport in the brief, no horizontal scroll |
| Memory | Asked an hour later, a judge could describe the wow screen in one sentence, and the sentence names the project's subject. The cold judge (`parallax-judge`) is the test |
