# AI Timeline — every thread that led here

**Live site:** https://divine-benevolence.github.io/timeline/

An interactive history of artificial intelligence, woven across nine dimensions. Each moment links to the earlier
moments it was built on, so you can pick anything a frontier lab shipped this year and trace it back to the ideas
underneath it: from Bayes in 1763, through the perceptron, backprop, AlexNet, attention and RLHF, to the agent
swarms of 2026.

370 moments · 586 lineage links · 9 dimensions · 14 superpowers · 5 story threads · edition of December 2026.

## Five ways to read it

| View | What it shows |
| --- | --- |
| **Loom** | Each dimension is a lane across an *accelerating* time axis: each step back in time is compressed, so the crowded last decade gets the room it needs. Lineage threads cross between lanes. Click a moment to light up everything it was built on and everything it led to. Drag to travel, scroll or pinch to zoom; the mini-map shows where you are. |
| **Spiral** | Time winds outward from 1763 at the centre to today at the rim, one coloured strand per dimension. Each turn covers less time than the one inside it. |
| **Story** | History played one moment at a time: curated threads (*The road to agent swarms*, *How ChatGPT happened*, *From a cat’s cortex to world models*, *Learning by reward → reasoning models*, *Power, chips and the state*), the landmarks of any dimension, or **How we got here**: the ancestry of any moment you pick. |
| **Chronicle** | The full record, grouped by period and then by year: every moment’s what, why, lineage and source. Also the accessible table view. |
| **Superpowers** | Fourteen abilities (seeing, coding, reasoning, using tools, operating computers, long-horizon autonomy, teamwork and swarms, scientific discovery, hacking and defending, acting in the physical world …), each tracked from *Absent* to *Frontier*: a year-by-year matrix, a stepped line per power, and where each stands now. |

## The nine dimensions (tabs)

| Dimension | Lanes |
| --- | --- |
| Frontier Models | OpenAI · Anthropic · Google · Meta & open West · China · xAI, Mistral & others |
| Agents & Swarms | Planning & reasoning loops · Tools & actions · Frameworks, harnesses & evals · Protocols & standards · Products · Multi-agent & swarms |
| Language & LLMs | Words to vectors · Architecture · Scale · Reasoning & memory · Efficiency · Speech · Interpretability & safety |
| Vision & CNNs | Convnets · Detection & segmentation · Transformers & multimodal · Generative media · Datasets & contests |
| Reinforcement Learning | Foundations · Deep RL · Games · Learning from feedback · Out in the world |
| Machine Learning | Mathematical roots · Neural networks · Classical learners · Training & optimisation · Symbolic AI & landmarks |
| Science & Cyber | Biology & medicine · Maths & algorithms · Physics & planet · Cyber · Recognition |
| Compute & Chips | Chips · Software stack · Scale & capital |
| Politics & Power | United States · Europe & UK · China · Global · Labs & capital |

Each dimension has its own colour *and* its own mark shape (circle, square, triangle, diamond, hexagon, pill, star,
chip, cross), so the loom stays readable without colour. The appearance menu (the palette icon) offers nine themes,
eight accents, three text sizes and three motion settings, saved in your browser.

Links into the timeline use the hash: `#models`, `#agents` … open a tab; `#e-transformer`, `#e-claude-code` … open a moment.
Keyboard: `/` or `Ctrl K` searches; in the loom, `←` `→` step through moments, `Enter` opens one, `+` `−` zoom; `Esc` closes.

## Run it locally

No build step and no dependencies: it is a static site.

```bash
python3 -m http.server 8000     # then open http://localhost:8000/
```

## Add or fix a moment

Every moment is one object in `assets/data/d-<dimension>.js`:

```js
{ id: 'transformer', d: '2017-06-12', t: 'The Transformer — “Attention Is All You Need”',
  who: 'Vaswani, Shazeer, Parmar … Google', lane: 'arch', k: 'paper', w: 3,
  s: 'What happened, in one or two sentences.',
  y: 'Why it mattered.',
  from: ['attention', 'resnet', 'adam'],          // earlier moments it was built on
  src: 'https://arxiv.org/abs/1706.03762' }        // the source it was checked against
```

`d` is `YYYY`, `YYYY-MM` or `YYYY-MM-DD`; `w` is the weight (3 = landmark); `k` is a kind from `TL.kinds` in
`assets/data/meta.js`. Superpowers live in `assets/data/powers.js`, story threads in `assets/data/threads.js`.
Then regenerate and check:

```bash
node tools/build.js      # regenerates sources.html (Sources & Further Reading) and llms.txt
node tools/check.js      # ids, dates, lanes, lineage order, superpowers, threads, page rules
node tools/test.js       # core functions: time scales, ticks, lineage, packing, labels, search
node tools/smoke.js      # every view and tab in a headless browser (needs Playwright)
```

The same checks run in CI (`.github/workflows/check.yml`).

## Files

```
index.html                 the app shell
sources.html               Sources & Further Reading (generated; the last page)
llms.txt                   the whole timeline as text, for agents (generated)
assets/data/meta.js        dimensions, lanes, eras, kinds
assets/data/d-*.js         the moments, one file per dimension
assets/data/powers.js      the fourteen superpowers and their levels over time
assets/data/threads.js     the curated story threads
assets/js/tl-core.js       pure functions: time scales, ticks, lineage, layout, search (tested)
assets/js/tl-views.js      the five views
assets/js/tl-ui.js         tabs, drawer, search, routing
assets/js/tl-prefs.js      the appearance menu, shared by both pages
assets/css/tl.css          themes and layout
tools/                     build, check, test, smoke
```

## Sources

Every source is listed on the [Sources & Further Reading](https://divine-benevolence.github.io/timeline/sources.html)
page. Inspired by [ai-timeline.org](https://ai-timeline.org/) and the projects credited there.

Part of the guides at [divine-benevolence.github.io](https://divine-benevolence.github.io/).
