/**
 * Example 14: Full Streaming Chat UI
 *
 * A polished chat interface demonstrating real-time token streaming,
 * tool call visualization, and thinking/reasoning display in the browser.
 */

import { Agent, tool } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

// --- Tools ---
const webSearchTool = tool({
  name: 'web_search',
  description: 'Search the web (simulated). Returns mock results for demonstration.',
  inputSchema: z.object({ query: z.string().describe('Search query') }),
  callback: async ({ query }) => ({
    results: [
      { title: `Result for "${query}"`, snippet: `This is a simulated search result for the query "${query}". In a real app, this would call a search API.`, url: 'https://example.com' },
      { title: `More about ${query}`, snippet: `Additional information about ${query} from another source.`, url: 'https://example.org' },
    ],
  }),
});

const timeTool = tool({
  name: 'get_time',
  description: 'Get the current date and time',
  inputSchema: z.object({}),
  callback: async () => ({
    datetime: new Date().toISOString(),
    local: new Date().toLocaleString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }),
});

// --- CSS ---
const style = document.createElement('style');
style.textContent = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f7f7f8; }
  #app { max-width: 900px; margin: 0 auto; height: 100vh; display: flex; flex-direction: column; }
  .header { padding: 16px 20px; background: white; border-bottom: 1px solid #e5e5e5; }
  .header h1 { font-size: 18px; }
  .header p { font-size: 13px; color: #666; margin-top: 4px; }
  #setup { padding: 20px; background: white; }
  #setup input { padding: 10px; font-size: 14px; width: 400px; border: 1px solid #ccc; border-radius: 6px; }
  #setup button { padding: 10px 20px; font-size: 14px; background: #0066cc; color: white; border: none; border-radius: 6px; cursor: pointer; margin-left: 8px; }
  .chat-container { flex: 1; overflow-y: auto; padding: 20px; }
  .msg { margin-bottom: 16px; display: flex; flex-direction: column; }
  .msg-user { align-items: flex-end; }
  .msg-assistant { align-items: flex-start; }
  .msg-bubble { max-width: 80%; padding: 12px 16px; border-radius: 12px; white-space: pre-wrap; word-wrap: break-word; line-height: 1.5; }
  .msg-user .msg-bubble { background: #0066cc; color: white; border-bottom-right-radius: 4px; }
  .msg-assistant .msg-bubble { background: white; border: 1px solid #e5e5e5; border-bottom-left-radius: 4px; }
  .msg-label { font-size: 11px; color: #999; margin-bottom: 4px; }
  .tool-call { background: #fff8e1; border: 1px solid #ffe082; border-radius: 8px; padding: 8px 12px; margin: 4px 0; font-size: 13px; }
  .tool-call .tool-name { font-weight: 600; color: #f57c00; }
  .input-area { padding: 16px 20px; background: white; border-top: 1px solid #e5e5e5; display: flex; gap: 8px; }
  .input-area input { flex: 1; padding: 12px; font-size: 14px; border: 1px solid #ccc; border-radius: 8px; }
  .input-area button { padding: 12px 24px; font-size: 14px; background: #0066cc; color: white; border: none; border-radius: 8px; cursor: pointer; }
  .input-area button:disabled { background: #ccc; }
  .typing { display: inline-block; }
  .typing::after { content: '▊'; animation: blink 0.7s infinite; }
  @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
  .stats { font-size: 11px; color: #999; padding: 4px 20px; text-align: center; }
`;
document.head.appendChild(style);

// --- UI Structure ---
const app = document.getElementById('app')!;
app.innerHTML = `
  <div class="header">
    <h1>💬 Strands Streaming Chat</h1>
    <p>Real-time token streaming with tool call visualization</p>
  </div>
  <div id="setup">
    <input type="password" id="apiKey" placeholder="Anthropic API Key (sk-ant-...)" />
    <button id="startBtn">Start Chat</button>
  </div>
  <div class="chat-container" id="chatContainer" style="display: none;"></div>
  <div class="stats" id="stats" style="display: none;"></div>
  <div class="input-area" id="inputArea" style="display: none;">
    <input type="text" id="userInput" placeholder="Type a message..." />
    <button id="sendBtn">Send</button>
  </div>
`;

let agent: Agent | null = null;
const chatContainer = document.getElementById('chatContainer')!;
const stats = document.getElementById('stats')!;

document.getElementById('startBtn')!.addEventListener('click', () => {
  const apiKey = (document.getElementById('apiKey') as HTMLInputElement).value.trim();
  if (!apiKey) return;

  agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [webSearchTool, timeTool],
    systemPrompt: 'You are a friendly, helpful assistant. Be concise. You can search the web and check the time.',
    printer: false,
  });

  document.getElementById('setup')!.style.display = 'none';
  chatContainer.style.display = 'block';
  stats.style.display = 'block';
  document.getElementById('inputArea')!.style.display = 'flex';
  (document.getElementById('userInput') as HTMLInputElement).focus();
});

function addUserMessage(text: string) {
  const div = document.createElement('div');
  div.className = 'msg msg-user';
  div.innerHTML = `<div class="msg-label">You</div><div class="msg-bubble">${text}</div>`;
  chatContainer.appendChild(div);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function createAssistantMessage(): { container: HTMLElement; textEl: HTMLElement; addToolCall: (name: string, input: string) => void } {
  const div = document.createElement('div');
  div.className = 'msg msg-assistant';
  div.innerHTML = `<div class="msg-label">Assistant</div>`;

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  const textEl = document.createElement('span');
  textEl.className = 'typing';
  bubble.appendChild(textEl);
  div.appendChild(bubble);
  chatContainer.appendChild(div);

  return {
    container: div,
    textEl,
    addToolCall: (name: string, input: string) => {
      const toolDiv = document.createElement('div');
      toolDiv.className = 'tool-call';
      toolDiv.innerHTML = `🔧 <span class="tool-name">${name}</span>(<code>${input.substring(0, 100)}</code>)`;
      bubble.insertBefore(toolDiv, textEl);
    },
  };
}

async function send() {
  if (!agent) return;
  const input = document.getElementById('userInput') as HTMLInputElement;
  const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
  const text = input.value.trim();
  if (!text) return;

  input.value = '';
  input.disabled = true;
  sendBtn.disabled = true;
  addUserMessage(text);

  const startTime = Date.now();
  let tokenCount = 0;
  let responseText = '';

  const msg = createAssistantMessage();

  try {
    for await (const event of agent.stream(text)) {
      if (event.type === 'modelStreamUpdateEvent' && event.event.type === 'modelContentBlockDeltaEvent') {
        if (event.event.delta.type === 'textDelta') {
          responseText += (event as any).event.delta.text;
          tokenCount++;
          msg.textEl.textContent = responseText;
          chatContainer.scrollTop = chatContainer.scrollHeight;
        }
      }
      // Show tool calls
      if (event.type === 'beforeToolCallEvent' && 'toolUse' in event) {
        const tu = event.toolUse as any;
        msg.addToolCall(tu.name, JSON.stringify(tu.input));
      }
    }

    msg.textEl.classList.remove('typing');
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    stats.textContent = `⏱️ ${elapsed}s | 📝 ~${tokenCount} tokens | 💬 ${agent.messages.length} messages in context`;
  } catch (e: any) {
    msg.textEl.textContent = `❌ Error: ${e.message}`;
    msg.textEl.classList.remove('typing');
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

document.getElementById('sendBtn')!.addEventListener('click', send);
document.getElementById('userInput')!.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
