/**
 * Example 14: Streaming — Node.js version
 *
 * Demonstrates `agent.stream()` with real-time token output in the terminal.
 */

import { Agent, tool } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

const timeTool = tool({
  name: 'get_time',
  description: 'Get current time',
  inputSchema: z.object({}),
  callback: async () => ({ time: new Date().toLocaleString() }),
});

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { console.error('Set ANTHROPIC_API_KEY'); process.exit(1); }

  const agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [timeTool],
    systemPrompt: 'Be helpful and concise.',
    printer: false,
  });

  console.log('--- Streaming Demo (Node.js) ---\n');

  let tokenCount = 0;
  const start = Date.now();

  process.stdout.write('Assistant: ');
  for await (const event of agent.stream('What time is it? Also write a haiku about streaming.')) {
    if (event.type === 'modelStreamUpdateEvent' && event.event.type === 'modelContentBlockDeltaEvent' && event.event.delta.type === 'textDelta') {
      process.stdout.write((event as any).event.delta.text);
      tokenCount++;
    }
    if (event.type === 'beforeToolCallEvent' && 'toolUse' in event) {
      process.stdout.write(`\n  🔧 [calling ${(event.toolUse as any).name}...]\n`);
    }
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`\n\n⏱️ ${elapsed}s | ~${tokenCount} tokens`);
}

main().catch(console.error);
