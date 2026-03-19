/**
 * Example 16: Universal Agent — Browser entry point
 *
 * Uses the same shared tools that work in both browser and Node.
 * Demonstrates that the SAME tool code runs in both environments.
 */

import { Agent, SessionManager } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { calculatorTool, envInfoTool, storageTool, fetchTool } from './universal-tools';
import { LocalStorageStorage } from '../../../shared/browser/localstorage-storage';

const app = document.getElementById('app')!;
app.innerHTML = `
  <h1>🌍 Universal Agent</h1>
  <p>Same tools run in <strong>both browser and Node.js</strong>. This is the browser version with localStorage session persistence.</p>

  <div id="setup">
    <label>Anthropic API Key:</label>
    <input type="password" id="apiKey" placeholder="sk-ant-..." style="width: 400px; padding: 8px;" />
    <button id="startBtn" style="padding: 8px 16px; margin-left: 8px;">Start</button>
  </div>

  <div id="chat" style="display: none;">
    <div style="display: flex; gap: 12px; margin-bottom: 12px;">
      <div style="flex: 1; padding: 8px; background: #e8f5e9; border-radius: 4px; font-size: 13px;">
        🌐 Runtime: <strong>Browser</strong> | Storage: <strong>localStorage</strong>
      </div>
    </div>

    <div id="messages" style="border: 1px solid #ccc; padding: 12px; height: 350px; overflow-y: auto; font-family: monospace; white-space: pre-wrap;"></div>
    <div style="display: flex; gap: 8px; margin-top: 8px;">
      <input type="text" id="userInput" style="flex: 1; padding: 8px;" placeholder="Try: 'What environment am I in?' or 'Calculate 2^10' or 'Store my name as Alice'" />
      <button id="sendBtn" style="padding: 8px 16px;">Send</button>
    </div>
    <p style="font-size: 12px; color: #666; margin-top: 4px;">
      Universal tools: <code>calculator</code> <code>environment_info</code> <code>key_value_store</code> <code>http_fetch</code>
    </p>
  </div>

  <div id="status" style="margin-top: 12px; padding: 8px; background: #f5f5f5; border-radius: 4px;"></div>
`;

let agent: Agent | null = null;
const messagesDiv = document.getElementById('messages')!;
const statusDiv = document.getElementById('status')!;

document.getElementById('startBtn')!.addEventListener('click', async () => {
  const apiKey = (document.getElementById('apiKey') as HTMLInputElement).value.trim();
  if (!apiKey) { statusDiv.textContent = '⚠️ Enter API key'; return; }

  const storage = new LocalStorageStorage({ prefix: 'universal-session' });
  const session = new SessionManager({
    sessionId: 'universal-browser',
    storage: { snapshot: storage },
  });

  agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [calculatorTool, envInfoTool, storageTool, fetchTool],
    systemPrompt: 'You are a universal agent that runs in both browser and Node.js. You have tools for math, environment detection, key-value storage (localStorage in browser), and HTTP fetch. Always be concise.',
    printer: false,
    plugins: [session],
  });

  await agent.initialize();

  document.getElementById('setup')!.style.display = 'none';
  document.getElementById('chat')!.style.display = 'block';

  if (agent.messages.length > 0) {
    const line = document.createElement('div');
    line.style.cssText = 'color: #666; font-style: italic; margin-bottom: 8px;';
    line.textContent = `🔄 Restored ${agent.messages.length} messages from previous session`;
    messagesDiv.appendChild(line);
  }

  statusDiv.textContent = '✅ Ready!';
  (document.getElementById('userInput') as HTMLInputElement).focus();
});

async function send() {
  if (!agent) return;
  const input = document.getElementById('userInput') as HTMLInputElement;
  const text = input.value.trim();
  if (!text) return;
  input.value = '';

  const userDiv = document.createElement('div');
  userDiv.innerHTML = `<strong style="color:#0066cc">user:</strong> ${text}`;
  userDiv.style.marginBottom = '8px';
  messagesDiv.appendChild(userDiv);

  statusDiv.textContent = '⏳ Thinking...';

  try {
    let responseText = '';
    const respDiv = document.createElement('div');
    respDiv.style.marginBottom = '8px';
    respDiv.innerHTML = '<strong style="color:#009933">assistant:</strong> ';
    const span = document.createElement('span');
    respDiv.appendChild(span);
    messagesDiv.appendChild(respDiv);

    for await (const event of agent.stream(text)) {
      if (event.type === 'modelStreamUpdateEvent' && event.event.type === 'modelContentBlockDeltaEvent' && event.event.delta.type === 'textDelta') {
        responseText += (event as any).event.delta.text;
        span.textContent = responseText;
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
      }
    }
    statusDiv.textContent = '✅ Done';
  } catch (e: any) {
    statusDiv.textContent = `❌ ${e.message}`;
  }
}

document.getElementById('sendBtn')!.addEventListener('click', send);
document.getElementById('userInput')!.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
