/**
 * Example 12: Session Persistence — Node.js version
 *
 * Uses FileStorage (built into the SDK) for session persistence.
 * Run this script multiple times to see the conversation continue.
 */

import { Agent, SessionManager, FileStorage, tool } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';
import * as fs from 'fs';
import * as readline from 'readline';

const noteTool = tool({
  name: 'save_note',
  description: 'Save a note to a local file',
  inputSchema: z.object({
    title: z.string(),
    content: z.string(),
  }),
  callback: async ({ title, content }) => {
    const notesFile = './session-data/notes.json';
    const notes = fs.existsSync(notesFile)
      ? JSON.parse(fs.readFileSync(notesFile, 'utf-8'))
      : [];
    notes.push({ title, content, timestamp: new Date().toISOString() });
    fs.mkdirSync('./session-data', { recursive: true });
    fs.writeFileSync(notesFile, JSON.stringify(notes, null, 2));
    return { saved: true, totalNotes: notes.length };
  },
});

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('Set ANTHROPIC_API_KEY');
    process.exit(1);
  }

  // FileStorage persists to disk — built into the SDK
  const sessionManager = new SessionManager({
    sessionId: 'node-demo',
    storage: { snapshot: new FileStorage('./session-data/sessions') },
    saveLatestOn: 'invocation',
  });

  const agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [noteTool],
    systemPrompt: 'You are a helpful assistant with persistent memory. Be concise.',
    plugins: [sessionManager],
  });

  await agent.initialize();

  const messageCount = agent.messages.length;
  if (messageCount > 0) {
    console.log(`\n🔄 Session restored! ${messageCount} messages from previous run.`);
    console.log('(The agent remembers your previous conversation)\n');
  } else {
    console.log('\n🆕 New session. Run this script again to see persistence.\n');
  }

  // Interactive REPL
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  const ask = () => {
    rl.question('You: ', async (input) => {
      if (input.trim() === 'quit') {
        console.log('Bye! Session saved. Run again to continue.');
        rl.close();
        return;
      }

      try {
        const result = await agent.invoke(input);
        const text = result.lastMessage.content
          .map((b: any) => ('text' in b ? b.text : ''))
          .join('');
        console.log(`\nAssistant: ${text}\n`);
      } catch (err: any) {
        console.error(`Error: ${err.message}`);
      }
      ask();
    });
  };

  ask();
}

main().catch(console.error);
