/**
 * Example 15: Multi-Agent Swarm — Node.js version
 */

import { Agent, tool } from '@strands-agents/sdk';
import type { JSONValue } from '@strands-agents/sdk';
import { Swarm } from '@strands-agents/sdk/multiagent';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

const calculatorTool = tool({
  name: 'calculator',
  description: 'Evaluate a math expression',
  inputSchema: z.object({ expression: z.string() }),
  callback: async (input): Promise<JSONValue> => {
    try {
      const result = new Function(`return (${input.expression})`)();
      return { result };
    } catch (e: any) {
      return { error: e.message };
    }
  },
});

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { console.error('Set ANTHROPIC_API_KEY'); process.exit(1); }

  const model = new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' });

  const triageAgent = new Agent({
    id: 'triage',
    model,
    systemPrompt: 'Route math questions to "math" agent, creative requests to "creative" agent. Be brief.',
  });

  const mathAgent = new Agent({
    id: 'math',
    model,
    tools: [calculatorTool],
    systemPrompt: 'Solve math problems with the calculator. Be precise.',
  });

  const creativeAgent = new Agent({
    id: 'creative',
    model,
    systemPrompt: 'Write creative text. Be imaginative but concise.',
  });

  const swarm = new Swarm({
    nodes: [triageAgent, mathAgent, creativeAgent],
    start: 'triage',
  });

  console.log('--- Multi-Agent Swarm (Node.js) ---\n');

  const result = await swarm.invoke('What is 42 * 17? Also write a haiku about it.');
  console.log('\n\n--- Swarm completed ---');
}

main().catch(console.error);
