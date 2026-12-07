/* Story threads — curated paths across dimensions, played in Story view.
   Each lists event ids in the order they are told (chronological). */
TL.threads = [
  { id: 'swarms', name: 'The road to agent swarms', blurb: 'From one artificial neuron to teams of agents that divide up work — the exact moments that made today’s agentic systems possible.',
    ids: ['mcculloch-pitts', 'perceptron', 'contract-net', 'backprop', 'lstm', 'word2vec', 'attention', 'transformer', 'rlhf-2017', 'gpt1', 'scaling-laws',
      'gpt3', 'cot', 'instructgpt', 'react', 'chatgpt', 'toolformer', 'autogpt', 'generative-agents', 'function-calling', 'autogen', 'o1', 'computer-use',
      'mcp', 'effective-agents', 'r1-zero', 'claude-code', 'metr-horizon', 'multi-agent-research', 'agent-skills', 'aaif', 'agent-teams', 'managed-agents',
      'multiagent-risks'] },
  { id: 'chatgpt', name: 'How ChatGPT happened', blurb: 'Two centuries of probability, three winters, one gaming chip and one paper about attention — the chain that ended in a chat window used by a billion people.',
    ids: ['bayes', 'markov', 'shannon', 'perceptron', 'perceptrons-book', 'backprop', 'lstm', 'cuda', 'alexnet', 'word2vec', 'seq2seq', 'attention',
      'transformer', 'rlhf-2017', 'ppo', 'ai-and-compute', 'gpt1', 'bert', 'gpt2', 'scaling-laws', 'gpt3', 'instructgpt', 'chatgpt'] },
  { id: 'eyes', name: 'From a cat’s cortex to world models', blurb: 'How vision went from edge detectors in a cat’s brain to models that generate explorable worlds.',
    ids: ['hubel-wiesel', 'neocognitron', 'lecun-1989', 'lenet5', 'cuda', 'imagenet', 'alexnet', 'vae', 'gan', 'diffusion-2015', 'resnet', 'stylegan', 'ddpm',
      'vit', 'clip', 'latent-diffusion', 'dalle2', 'stable-diffusion', 'sam', 'sora', 'veo3', 'genie3'] },
  { id: 'reward', name: 'Learning by reward → reasoning models', blurb: 'Reinforcement learning’s long road from Bellman’s equation to the RL-trained reasoning inside every frontier model.',
    ids: ['bellman', 'samuel-checkers', 'td-learning', 'q-learning', 'reinforce', 'td-gammon', 'dqn', 'alphago', 'rlhf-2017', 'ppo', 'alphazero', 'cot',
      'instructgpt', 'lets-verify', 'grpo', 'o1', 'rlvr', 'r1-zero', 'imo-gold', 'black-holes'] },
  { id: 'power', name: 'Power, chips and the state', blurb: 'Who funded, restricted, regulated and fought over AI — from the Lighthill report to the Pentagon and the post-quantum rush.',
    ids: ['lighthill', 'fifth-gen', 'strategic-computing', 'deepmind-acq', 'openai-founded', 'china-plan', 'export-controls', 'chatgpt', 'pause-letter',
      'eo14110', 'bletchley', 'altman-ouster', 'eu-ai-act', 'stargate', 'trump-ai-eo', 'deepseek-shock', 'ai-action-plan', 'pentagon-anthropic',
      'fable-directive', 'anthropic-ipo', 'pqc-statement'] }
];
