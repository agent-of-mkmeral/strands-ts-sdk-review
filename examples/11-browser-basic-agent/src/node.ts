/**
 * Example 11: Basic Agent — Node.js version
 *
 * Same agent logic as the browser version, but running in Node.js.
 * Uses environment variables for API keys (not hardcoded).
 */

import { Agent, tool } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

const currentTimeTool = tool({
  name: 'current_time',
  description: 'Returns the current date and time',
  inputSchema: z.object({}),
  callback: async () => ({
    time: new Date().toLocaleString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    timestamp: Date.now(),
  }),
});

const systemInfoTool = tool({
  name: 'system_info',
  description: 'Returns information about the current Node.js environment',
  inputSchema: z.object({}),
  callback: async () => ({
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    pid: process.pid,
    uptime: `${Math.floor(process.uptime())} seconds`,
    memoryUsage: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB`,
    cwd: process.cwd(),
  }),
});

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('Set ANTHROPIC_API_KEY environment variable');
    process.exit(1);
  }

  const model = new AnthropicModel({
    apiKey,
    modelId: 'claude-sonnet-4-20250514',
  });

  const agent = new Agent({
    model,
    tools: [currentTimeTool, systemInfoTool],
    systemPrompt: 'You are a helpful assistant running in Node.js. You can check the time and system info. Be concise.',
  });

  console.log('--- Basic Agent (Node.js) ---\n');

  const result = await agent.invoke('What time is it and what Node.js version am I running?');
  const text = result.lastMessage.content
    .map((b: any) => ('text' in b ? b.text : ''))
    .join('');
  console.log('\n\nResult:', text);
}

main().catch(console.error);
