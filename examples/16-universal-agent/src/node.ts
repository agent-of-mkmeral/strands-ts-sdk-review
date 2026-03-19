/**
 * Example 16: Universal Agent — Node.js entry point
 *
 * Uses the SAME shared tools as the browser version.
 * Demonstrates that tool code is truly cross-platform.
 */

import { Agent, SessionManager, FileStorage } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { calculatorTool, envInfoTool, storageTool, fetchTool } from './universal-tools';

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { console.error('Set ANTHROPIC_API_KEY'); process.exit(1); }

  const session = new SessionManager({
    sessionId: 'universal-node',
    storage: { snapshot: new FileStorage('./session-data/universal') },
  });

  const agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [calculatorTool, envInfoTool, storageTool, fetchTool],
    systemPrompt: 'You are a universal agent. Same tools work in browser and Node. Be concise.',
    plugins: [session],
  });

  await agent.initialize();

  console.log('--- Universal Agent (Node.js) ---');
  if (agent.messages.length > 0) {
    console.log(`🔄 Restored ${agent.messages.length} messages\n`);
  } else {
    console.log('🆕 New session\n');
  }

  const result = await agent.invoke('What environment am I in? Calculate 2^10. Store the result under key "power".');
  const text = result.lastMessage.content.map((b: any) => ('text' in b ? b.text : '')).join('');
  console.log('\n\nResult:', text);
}

main().catch(console.error);
