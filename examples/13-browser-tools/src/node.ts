/**
 * Example 13: Tools — Node.js version
 *
 * Same calculator and fetch tools, but running in Node.js.
 * Plus Node-specific tools (file system, process info).
 */

import { Agent, tool } from '@strands-agents/sdk';
import type { JSONValue } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

// Same calculator — works in both environments
const calculatorTool = tool({
  name: 'calculator',
  description: 'Evaluate a math expression',
  inputSchema: z.object({
    expression: z.string().describe('Math expression'),
  }),
  callback: async ({ expression }): Promise<JSONValue> => {
    try {
      let expr = expression
        .replace(/PI/g, String(Math.PI))
        .replace(/sqrt\(([^)]+)\)/g, (_, n) => String(Math.sqrt(parseFloat(n))));
      const result = new Function(`return (${expr})`)();
      return { expression, result };
    } catch (e: any) {
      return { error: e.message };
    }
  },
});

// Same fetch — works in both (Node 18+ has global fetch)
const fetchUrlTool = tool({
  name: 'fetch_url',
  description: 'Fetch a URL',
  inputSchema: z.object({ url: z.string() }),
  callback: async ({ url }): Promise<JSONValue> => {
    const res = await fetch(url);
    const text = await res.text();
    return { status: res.status, body: text.substring(0, 1000) };
  },
});

// Node-specific: process info
const processInfoTool = tool({
  name: 'process_info',
  description: 'Get Node.js process information',
  inputSchema: z.object({}),
  callback: async (): Promise<JSONValue> => ({
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    uptime: `${Math.floor(process.uptime())}s`,
  }),
});

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { console.error('Set ANTHROPIC_API_KEY'); process.exit(1); }

  const agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [calculatorTool, fetchUrlTool, processInfoTool],
    systemPrompt: 'You are a helpful assistant with calculator, fetch, and system info tools. Be concise.',
  });

  console.log('--- Tools Demo (Node.js) ---\n');
  const result = await agent.invoke('Calculate sqrt(144) + 17, then tell me the Node.js version');
  const text = result.lastMessage.content.map((b: any) => ('text' in b ? b.text : '')).join('');
  console.log('\n\nResult:', text);
}

main().catch(console.error);
