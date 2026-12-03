<!--
README template for a judged build. Structure modelled on the README of Morpheus (bede-lau/Morpheus,
1st place claimed at the OpenAI DevDay Exchange Community Hackathon, London, 2026), merged with what the
judging criteria need. Fill every <...>; delete a section only if the project has nothing for it.
Every number here must trace to a file in evidence/ or a committed data file (docs/CLAIMS.md).
Delete these comments when you fill it in.
-->

<p align="center"><img src="docs/media/logo.png" width="420" alt="<project name> logo" /></p>

<p align="center">
  <b><award or event line: "Built for <challenge> @ <event>, <city>" or, after the result, "🏆 1st place @ <event>"></b><br/>
  <sub><date> · <built in N hours/days> · <one fact about the event or the team></sub>
</p>

<p align="center">
  <b><One sentence: what it does, in the user's words.></b><br/>
  <sub><input> → <step> → <step> → <output, with the honest qualifier></sub>
</p>

<p align="center">
  <!-- One badge per real thing: stack versions, the models used, test counts. Shields.io, flat-square. -->
  <img alt="<library>" src="https://img.shields.io/badge/<library>-<version>-111?style=flat-square"/>
  <img alt="Tests" src="https://img.shields.io/badge/tests-<n>%20passing-19c37d?style=flat-square"/>
</p>

<p align="center">
  <img src="docs/media/hero.jpg" alt="<what the hero image shows, with the real record in it>" width="100%"/>
</p>

---

## ▍The problem

<Two short paragraphs. First: the question the user really has, and why today's answer fails ("spec sheets can't answer that"). Second: what this does about it, end to end, in plain words.>

| Result | Value | Source |
| --- | --- | --- |
| <the sponsor's own metric, first> | <number> | [`evidence/<file>`](evidence/<file>) |

## ▍For the judges

| Criterion, as written | Where to see it | Evidence |
| --- | --- | --- |
| <criterion and weight, word for word> | <screen or section> | <file or test> |

## ▍The pipeline at a glance

<!-- Mermaid renders on GitHub. Keep the four node styles: input (dark, green edge), stage (white),
     model/AI (black), output (green). Numbered subgraphs read as a story: 01 · INPUT → THING. -->
```mermaid
flowchart LR
    classDef input fill:#0b0f0e,stroke:#19c37d,color:#e8f3ec,stroke-width:1.5px
    classDef stage fill:#ffffff,stroke:#111,color:#111,stroke-width:1px
    classDef model fill:#111,stroke:#111,color:#fff,stroke-width:1px
    classDef output fill:#19c37d,stroke:#0b3d31,color:#04120d,stroke-width:1.5px

    IN[("<input><br/><size or format>")]:::input

    subgraph S1["01 · <STAGE NAME>"]
      direction TB
      A1["<step><br/><detail with a number>"]:::stage
      A2["<AI step><br/><what it decides>"]:::model
      A1 --> A2
    end

    subgraph S2["02 · <STAGE NAME>"]
      direction TB
      B1["<step>"]:::stage
      B2["<step>"]:::stage
      B1 --> B2
    end

    IN --> S1 --> S2
    S2 --> OUT{{"<the output a user acts on>"}}:::output
```

| Stage | Model or method | What it decides |
| --- | --- | --- |
| **<stage>** | `<model or algorithm>` | <the decision, in one line> |

---

## ▍The demo

<One sentence on how the app opens, and one that every number on screen is read from committed data.>

<table>
<tr>
<td width="50%"><img src="docs/media/00-<step>.jpg" alt="<alt>"/><br/><sub><b>00 · <STEP>.</b> <What happens, with a real number or record.></sub></td>
<td width="50%"><img src="docs/media/01-<step>.jpg" alt="<alt>"/><br/><sub><b>01 · <STEP>.</b> <...></sub></td>
</tr>
<tr>
<td><img src="docs/media/02-<step>.jpg" alt="<alt>"/><br/><sub><b>02 · <STEP>.</b> <...></sub></td>
<td><img src="docs/media/03-<step>.jpg" alt="<alt>"/><br/><sub><b>03 · <WOW SCREEN>.</b> <...></sub></td>
</tr>
</table>

**Controls:** `<key>` <action> · `<key>` <action>.

---

## ▍Architecture

<!-- Generate with: python docs/diagrams/architecture.py docs/diagrams/architecture.json docs/media -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/architecture-dark.svg">
  <img src="docs/media/architecture.svg" width="1200" alt="<one sentence: what calls what, and what reads which files>">
</picture>

<Two or three sentences: what each service does, and what runs offline.>

**Committed state the client reads:** `<path>` (<count>) · `<path>` (<count>).

<!-- Optional: one more Mermaid flowchart for the hardest part, with ok (green) and no (amber) outcomes:
     classDef ok fill:#19c37d,stroke:#0b3d31,color:#04120d
     classDef no fill:#f0a429,stroke:#7a4d06,color:#1d1200 -->

| <Thing compared> | <property> | <property> | Result |
| --- | --- | --- | --- |
| **<case>** | | | ✅ <result> |
| **<case>** | | | ⚠️ <partial, and why> |

---

## ▍Run it

Requirements: <runtime versions>, <browser>.

```sh
git clone <repo url> && cd <repo>
<install command>
<fetch-data command, if data is not committed>   # <what it fetches, checksummed>
```

```sh
<run command>                                    # <url>
```

| URL | What |
| --- | --- |
| `/` | <the demo: what a judge sees first> |
| `/?view=<view>` | <the working view> |

**No key needed to run the demo.** <What is committed so it runs offline.> Keys only matter for producing new data:

```sh
# .env
<KEY_NAME>=...      # <what it is used for, and nothing else>
```

### Tests

```sh
<test command>                                   # <n> tests
```

<One sentence on what the tests cover.>

---

## ▍Repository map

```
<repo>/
├── <folder>/            <one line: what is in it>
├── evidence/            measured results, one file per run
└── docs/                <contracts, demo script, assets>
```

| Doc | |
| --- | --- |
| [docs/DEMO.md](docs/DEMO.md) | <90-second demo script with talking points> |
| [docs/ASSETS.md](docs/ASSETS.md) | Provenance and licence of every asset |

---

## ▍What this is, and isn't

We'd rather be precise than impressive.

- <What is synthetic, sampled or assumed, and what is real.>
- <What was measured or recorded, and what is a scripted preview, with a link to the details.>
- <What a person decided by hand, and that the UI says so.>
- <What is not validated.>
- <Any allowance or threshold you declared, and where it is shown.>

## ▍Credits

| | |
| --- | --- |
| <what it is used for> | [<library or asset>](<url>) (<licence>) |
| Models | <model names and the APIs they were called through> |

<p align="center"><sub>Built in <time> at <event>, <city>, <date>, with <tools>.</sub></p>
