# Ban list

A short list of patterns that make any screen look careless or machine-made. What good looks like is in `style-guide.md`; this file only names the few things that are never right. Builders avoid them, and the critic checks for them in its last pass.

This list changes only with the owner's explicit say-so: a new ban through `parallax-domain-learn` after the user confirms it as a ban, and a retirement only when the owner asks, recorded under "Retired" with the date and reason. Project-specific additions belong in the brief's section 6, not here.

The "How the critic finds it" lines are search aids for existing bans, not extra bans. A grep hit is a lead to inspect, not automatically a violation.

## 1. Small dots that serve no purpose

**Banned:** small dots that serve no purpose. A dot is allowed only if it encodes a state that is also explained in text or a legend.

**Why:** Decorative dots (before list items, next to headings, "live" pulses with nothing behind them) read as status indicators, so users look for a meaning that isn't there. A real status dot that nobody explains is just as bad: colour alone fails colour-blind users and anyone looking at a washed-out projector.

**Instead:** use a text status label, or an icon paired with a label. If a dot earns its place, for example in a dense table column, pair it with a visible text label or a legend on the same screen.

**How the critic finds it:** grep for `rounded-full` with small fixed sizes (`w-1` to `w-3`, `h-1` to `h-3`), `border-radius: 50%` on elements under about 12px, `•`, `·` used as decoration, `animate-pulse`, `animate-ping`. For each dot found in a screenshot, find the text or legend that explains it.

## 2. Eyebrows without a real purpose

**Banned:** small labels above headings that repeat the heading, the section or the navigation, or that add nothing.

**Why:** An eyebrow such as "OVERVIEW" above "Overview" costs space and attention and says nothing new.

**Instead:** delete it. If the label carries information the heading doesn't, such as an order number above a customer name, keep it and style it as data.

**Not covered:** the letter-spacing of a logo or wordmark the human chose to keep, recorded as the brand mark in the brief's section 6.

**How the critic finds it:** look for small uppercase or letter-spaced text directly above a heading: grep for `uppercase` with `tracking-` classes, `letter-spacing` on small text, `eyebrow`, `overline`, `kicker`. Compare each one with its heading and the navigation.

## 3. Random italics

**Banned:** italics used for flair or emphasis. Italics appear only where an established convention requires them, or where the chosen reference look uses an italic display face on purpose and the brief says so.

**Why:** Italic text is harder to read at small sizes, and when it is used for mood without a plan it looks like styling for its own sake.

**Instead:** use weight, size or the accent colour for emphasis.

**How the critic finds it:** grep for `italic`, `font-style: italic`, `<em>`, `<i>` that wraps text rather than an icon. For each, find the convention or the look decision the brief names.

## 4. Fonts picked by the AI

**Banned:** any font the human didn't pick. The skill only suggests; the human chooses at the checkpoint.

**Why:** Left to itself, an AI reaches for the same few fashionable fonts every time, which is part of why AI-made work looks alike.

**Instead:** use only the families, weights and fallback stacks listed in the brief's section 6. Don't add web fonts, and don't let a component library load its own font.

**Not covered:** the font of a logo or wordmark the human chose to keep, recorded as the brand mark in the brief's section 6 and used for nothing else.

**How the critic finds it:** grep for `font-family`, `@font-face`, `fonts.googleapis`, `@fontsource`, `next/font`, `fontFamily` in Tailwind or theme config. In the running app, list the families actually rendered: `docs/parallax/page-checks.js` reports them as `fontFamiliesRendered` and `fontsLoaded`. Flag any family not named in the brief.

## Confirmed additions

Bans added through `parallax-domain-learn` after the user confirmed them. Each has the same parts as above, plus the event where it was learned.

## 5. Several things competing on one screen

**Banned:** a presentation screen (opening, proof or wow) with more than one element at top emphasis, or any screen with two or more separate features side by side.

**Why:** A judge glances. When three things fight for attention, none of them lands, and the screen reads as cluttered however good each part is.

**Instead:** one screen per feature, linked by entry points that each carry one telling number. The opening screen holds the one thing the sponsor asked to see.

**Not covered:** the working view's top emphasis on the one or two values its decision turns on, as `style-guide.md` section 4 allows, when both belong to the same decision.

**How the critic finds it:** in a quarter-size screenshot of each presentation screen, count what catches the eye. More than one is a violation. On the working view, more than the one or two decision values named in brief section 5 is a violation.

**Learned:** 2026-11-28..29 PromptHack 05, Viran challenge — the main screen held three separate things, and the owner still found it cluttered after the event.

## Retired

Bans that no longer apply everywhere, kept for their history.

- **Gradients and glow** and **Marketing-page layout on a tool** (hero sections, large centred headings). Retired 2026-11-30 at the owner's request: as blanket bans they made every screen flat and forgettable, and they forbade exactly what an opening screen and a wow screen need. They now apply only to the working view, as rules in `style-guide.md` section 4.
