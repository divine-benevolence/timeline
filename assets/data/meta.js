/* The Loom — shared definitions: dimensions, lanes, eras.
   Every event lives in exactly one dimension and one lane of it. Events are added by the
   d-*.js files with TL.add(dim, [...]). Superpowers and story threads live in powers.js and
   threads.js. tools/check.js validates all of it (ids, links, dates, sources). */
(function (g) {
  'use strict';
  var TL = g.TL = g.TL || {};
  TL.events = TL.events || [];
  TL.add = function (dim, list) {
    list.forEach(function (e) { e.dim = dim; TL.events.push(e); });
  };

  TL.edition = 'December 2026';
  TL.now = 2026.93; /* the right edge of the loom: early December 2026 */

  /* Dimensions, in loom order (top to bottom in the "All threads" view).
     `slot` is the categorical colour slot (1–8, never reassigned); ml is the neutral root thread.
     `glyph` is the second, colour-independent channel: each thread has its own mark shape. */
  TL.dims = [
    { id: 'ml', name: 'Machine Learning', short: 'ML', slot: 0, glyph: 'circle',
      blurb: 'The roots: statistics, the first neurons, classical learners and the training tricks that everything else still uses.',
      lanes: [['math', 'Mathematical roots'], ['neural', 'Neural networks'], ['learners', 'Classical learners'], ['training', 'Training & optimisation'], ['symbolic', 'Symbolic AI & landmarks']] },
    { id: 'vision', name: 'Vision & CNNs', short: 'Vision', slot: 7, glyph: 'square',
      blurb: 'From a cat’s visual cortex to convnets, detectors, vision transformers and the generators that now paint, film and simulate worlds.',
      lanes: [['convnets', 'Convnets'], ['detect', 'Detection & segmentation'], ['multimodal', 'Transformers & multimodal'], ['gen', 'Generative media'], ['data', 'Datasets & contests']] },
    { id: 'rl', name: 'Reinforcement Learning', short: 'RL', slot: 6, glyph: 'triangle',
      blurb: 'Learning from reward: from Bellman and TD learning to AlphaGo, RLHF, and the RL-trained reasoning that powers today’s frontier models.',
      lanes: [['found', 'Foundations'], ['deep', 'Deep RL'], ['games', 'Games'], ['feedback', 'Learning from feedback'], ['world', 'Out in the world']] },
    { id: 'llm', name: 'Language & LLMs', short: 'LLMs', slot: 3, glyph: 'diamond',
      blurb: 'How machines learned language: word vectors, attention, the Transformer, scaling laws, reasoning, efficiency and looking inside the network.',
      lanes: [['repr', 'Words to vectors'], ['arch', 'Architecture'], ['scale', 'Scale'], ['reason', 'Reasoning & memory'], ['eff', 'Efficiency'], ['speech', 'Speech'], ['interp', 'Interpretability & safety']] },
    { id: 'agents', name: 'Agents & Swarms', short: 'Agents', slot: 2, glyph: 'hex',
      blurb: 'The working techniques behind agentic systems: reasoning loops, tool use, harnesses, protocols, products, and teams of agents working together.',
      lanes: [['prompt', 'Planning & reasoning loops'], ['tools', 'Tools & actions'], ['frame', 'Frameworks, harnesses & evals'], ['proto', 'Protocols & standards'], ['prod', 'Products'], ['swarm', 'Multi-agent & swarms']] },
    { id: 'models', name: 'Frontier Models', short: 'Models', slot: 1, glyph: 'pill',
      blurb: 'Which model shipped when, lab by lab: the releases that moved the frontier.',
      lanes: [['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['google', 'Google'], ['meta', 'Meta & open West'], ['china', 'China'], ['others', 'xAI, Mistral & others']] },
    { id: 'science', name: 'Science & Cyber', short: 'Science', slot: 8, glyph: 'star',
      blurb: 'AI that discovers and defends: protein folding, olympiad maths, new materials, open physics problems — and finding the flaws in the software the world runs on.',
      lanes: [['bio', 'Biology & medicine'], ['math', 'Maths & algorithms'], ['phys', 'Physics & planet'], ['cyber', 'Cyber'], ['honors', 'Recognition']] },
    { id: 'compute', name: 'Compute & Chips', short: 'Compute', slot: 4, glyph: 'chip',
      blurb: 'The hardware and software stack — and the capital — that turned ideas into trained models.',
      lanes: [['chips', 'Chips'], ['stack', 'Software stack'], ['scale', 'Scale & capital']] },
    { id: 'politics', name: 'Politics & Power', short: 'Politics', slot: 5, glyph: 'cross',
      blurb: 'Funding winters, export controls, executive orders, summits, boardroom coups, lawsuits and listings: who decided what AI could become.',
      lanes: [['us', 'United States'], ['eu', 'Europe & UK'], ['china', 'China'], ['global', 'Global'], ['labs', 'Labs & capital']] }
  ];

  /* Eras shade the background of the loom. Years are decimal (2022.91 ≈ 30 Nov 2022). */
  TL.eras = [
    { a: 1763, b: 1943, name: 'Mathematical roots' },
    { a: 1943, b: 1956, name: 'Cybernetics' },
    { a: 1956, b: 1974, name: 'Symbolic optimism' },
    { a: 1974, b: 1980, name: 'First AI winter', cold: true },
    { a: 1980, b: 1987, name: 'Expert systems boom' },
    { a: 1987, b: 1993, name: 'Second AI winter', cold: true },
    { a: 1993, b: 2012.75, name: 'Statistical learning' },
    { a: 2012.75, b: 2017.45, name: 'Deep learning' },
    { a: 2017.45, b: 2022.91, name: 'Transformers & scale' },
    { a: 2022.91, b: 2024.7, name: 'The chat era' },
    { a: 2024.7, b: 2027.5, name: 'Reasoning & agents' }
  ];

  TL.kinds = {
    paper: 'Paper', model: 'Model', product: 'Product', policy: 'Policy', event: 'Event', hardware: 'Hardware',
    idea: 'Idea', dataset: 'Dataset', milestone: 'Milestone', org: 'Organisation', software: 'Software', standard: 'Standard'
  };
})(typeof window !== 'undefined' ? window : globalThis);
