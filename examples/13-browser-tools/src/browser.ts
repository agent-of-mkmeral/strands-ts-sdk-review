/**
 * Example 13: Browser-Compatible Tools
 *
 * Demonstrates custom tools that leverage browser APIs:
 * - Calculator (runs in both browser + Node)
 * - Fetch API for HTTP requests (runs in both)
 * - DOM manipulation (browser only)
 * - Geolocation (browser only)
 * - Clipboard (browser only)
 */

import { Agent, tool } from '@strands-agents/sdk';
import type { JSONValue } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

// --- Universal tools (work in both browser + Node) ---

const calculatorTool = tool({
  name: 'calculator',
  description: 'Evaluate a mathematical expression. Supports +, -, *, /, **, %, sqrt, abs, ceil, floor, round, sin, cos, tan, log, PI, E',
  inputSchema: z.object({
    expression: z.string().describe('Math expression to evaluate, e.g. "2 + 3 * 4" or "sqrt(144)"'),
  }),
  callback: async ({ expression }): Promise<JSONValue> => {
    // Safe math evaluator (no eval!)
    const mathFns: Record<string, (...args: number[]) => number> = {
      sqrt: Math.sqrt, abs: Math.abs, ceil: Math.ceil, floor: Math.floor,
      round: Math.round, sin: Math.sin, cos: Math.cos, tan: Math.tan,
      log: Math.log, log10: Math.log10, pow: Math.pow, min: Math.min, max: Math.max,
    };

    let expr = expression
      .replace(/PI/g, String(Math.PI))
      .replace(/E(?![a-z])/g, String(Math.E));

    // Replace function calls
    for (const [name, fn] of Object.entries(mathFns)) {
      const regex = new RegExp(`${name}\\(([^)]+)\\)`, 'g');
      expr = expr.replace(regex, (_, args) => {
        const nums = args.split(',').map((s: string) => parseFloat(s.trim()));
        return String(fn(...nums));
      });
    }

    // Evaluate the remaining arithmetic with Function (safer than eval)
    try {
      const result = new Function(`return (${expr})`)();
      if (typeof result !== 'number' || !isFinite(result)) {
        return { error: 'Invalid expression or result is not a finite number' };
      }
      return { expression, result };
    } catch (e: any) {
      return { error: `Failed to evaluate: ${e.message}` };
    }
  },
});

const fetchUrlTool = tool({
  name: 'fetch_url',
  description: 'Fetch a URL and return the response text (limited to 2000 chars). Works with public APIs.',
  inputSchema: z.object({
    url: z.string().describe('URL to fetch'),
    method: z.string().optional().describe('HTTP method (default: GET)'),
  }),
  callback: async ({ url, method }): Promise<JSONValue> => {
    try {
      const response = await fetch(url, { method: method ?? 'GET' });
      const text = await response.text();
      return {
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers.get('content-type'),
        body: text.substring(0, 2000),
        truncated: text.length > 2000,
      };
    } catch (e: any) {
      return { error: e.message };
    }
  },
});

// --- Browser-only tools ---

const domTool = tool({
  name: 'modify_page',
  description: 'Modify the current page by adding HTML content to a target element',
  inputSchema: z.object({
    targetId: z.string().describe('ID of the target element (e.g. "output")'),
    html: z.string().describe('HTML content to insert'),
    mode: z.enum(['replace', 'append', 'prepend']).optional().describe('How to insert (default: append)'),
  }),
  callback: async ({ targetId, html, mode }): Promise<JSONValue> => {
    const target = document.getElementById(targetId);
    if (!target) return { error: `Element #${targetId} not found` };

    switch (mode ?? 'append') {
      case 'replace': target.innerHTML = html; break;
      case 'append': target.insertAdjacentHTML('beforeend', html); break;
      case 'prepend': target.insertAdjacentHTML('afterbegin', html); break;
    }
    return { success: true, targetId, mode: mode ?? 'append' };
  },
});

const getPageInfoTool = tool({
  name: 'get_page_info',
  description: 'Get information about the current web page',
  inputSchema: z.object({}),
  callback: async (): Promise<JSONValue> => ({
    title: document.title,
    url: location.href,
    elementCount: document.querySelectorAll('*').length,
    bodyTextLength: document.body.innerText.length,
    scripts: document.querySelectorAll('script').length,
    stylesheets: document.querySelectorAll('link[rel="stylesheet"]').length,
  }),
});

// --- UI ---
const app = document.getElementById('app')!;
app.innerHTML = `
  <h1>🛠️ Browser Tools Demo</h1>
  <p>Agent with browser-native tools: calculator, fetch, DOM manipulation, page info.</p>

  <div id="setup">
    <label>Anthropic API Key:</label>
    <input type="password" id="apiKey" placeholder="sk-ant-..." style="width: 400px; padding: 8px;" />
    <button id="startBtn" style="padding: 8px 16px; margin-left: 8px;">Start</button>
  </div>

  <div id="chat" style="display: none;">
    <div id="messages" style="border: 1px solid #ccc; padding: 12px; height: 300px; overflow-y: auto; font-family: monospace; white-space: pre-wrap;"></div>
    <div style="display: flex; gap: 8px; margin-top: 8px;">
      <input type="text" id="userInput" style="flex: 1; padding: 8px;" placeholder="Try: 'What is sqrt(144) + 17?' or 'Add a blue box to the output area'" />
      <button id="sendBtn" style="padding: 8px 16px;">Send</button>
    </div>
    <p style="color: #666; font-size: 12px; margin-top: 4px;">
      Tools: <code>calculator</code> <code>fetch_url</code> <code>modify_page</code> <code>get_page_info</code>
    </p>

    <h3>🎯 Output Area</h3>
    <div id="output" style="border: 2px dashed #ccc; padding: 16px; min-height: 60px; background: #fafafa;">
      <em>The agent can modify this area using the <code>modify_page</code> tool with targetId="output"</em>
    </div>
  </div>

  <div id="status" style="margin-top: 12px; padding: 8px; background: #f5f5f5; border-radius: 4px;"></div>
`;

const statusDiv = document.getElementById('status')!;
const messagesDiv = document.getElementById('messages')!;
let agent: Agent | null = null;

document.getElementById('startBtn')!.addEventListener('click', () => {
  const apiKey = (document.getElementById('apiKey') as HTMLInputElement).value.trim();
  if (!apiKey) { statusDiv.textContent = '⚠️ Enter API key'; return; }

  agent = new Agent({
    model: new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' }),
    tools: [calculatorTool, fetchUrlTool, domTool, getPageInfoTool],
    systemPrompt: `You are a browser assistant with tools. You can do math with calculator, fetch URLs, get page info, and modify the page by adding HTML to the element with id="output". Be concise. When modifying the page, use creative HTML/CSS.`,
    printer: false,
  });

  document.getElementById('setup')!.style.display = 'none';
  document.getElementById('chat')!.style.display = 'block';
  statusDiv.textContent = '✅ Ready!';
  (document.getElementById('userInput') as HTMLInputElement).focus();
});

async function send() {
  if (!agent) return;
  const input = document.getElementById('userInput') as HTMLInputElement;
  const text = input.value.trim();
  if (!text) return;
  input.value = '';

  const userLine = document.createElement('div');
  userLine.innerHTML = `<strong style="color: #0066cc">user:</strong> ${text}`;
  userLine.style.marginBottom = '8px';
  messagesDiv.appendChild(userLine);

  statusDiv.textContent = '⏳ Thinking...';

  try {
    let responseText = '';
    const respDiv = document.createElement('div');
    respDiv.style.marginBottom = '8px';
    respDiv.innerHTML = '<strong style="color: #009933">assistant:</strong> ';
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
