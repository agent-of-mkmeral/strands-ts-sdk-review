/**
 * Example 11: Basic Agent in the Browser
 *
 * Demonstrates running a Strands agent directly in the browser using
 * the Anthropic or OpenAI model provider (both support browser environments).
 *
 * ⚠️ SECURITY NOTE: In production, NEVER expose API keys in client-side code.
 * Use a backend proxy to forward requests to the model provider.
 * This example uses direct API keys for demonstration purposes only.
 */

import { Agent, tool } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

// --- Browser-safe tool: current time ---
const currentTimeTool = tool({
  name: 'current_time',
  description: 'Returns the current date and time in the user\'s timezone',
  inputSchema: z.object({}),
  callback: async () => {
    return {
      time: new Date().toLocaleString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      timestamp: Date.now(),
    };
  },
});

// --- Browser-safe tool: browser info ---
const browserInfoTool = tool({
  name: 'browser_info',
  description: 'Returns information about the current browser environment',
  inputSchema: z.object({}),
  callback: async () => {
    return {
      userAgent: navigator.userAgent,
      language: navigator.language,
      platform: navigator.platform,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      colorDepth: window.screen.colorDepth,
      online: navigator.onLine,
      cookiesEnabled: navigator.cookieEnabled,
    };
  },
});

// --- UI Setup ---
const app = document.getElementById('app')!;
app.innerHTML = `
  <h1>🌐 Strands Agent — Browser</h1>
  <p>This agent runs entirely in your browser using the Anthropic API.</p>

  <div id="setup">
    <label for="apiKey">Anthropic API Key:</label>
    <input type="password" id="apiKey" placeholder="sk-ant-..." style="width: 400px; padding: 8px;" />
    <button id="startBtn" style="padding: 8px 16px; margin-left: 8px;">Start Agent</button>
  </div>

  <div id="chat" style="display: none;">
    <div id="messages" style="border: 1px solid #ccc; padding: 12px; height: 400px; overflow-y: auto; margin: 12px 0; font-family: monospace; white-space: pre-wrap;"></div>
    <div style="display: flex; gap: 8px;">
      <input type="text" id="userInput" placeholder="Ask me anything..." style="flex: 1; padding: 8px;" />
      <button id="sendBtn" style="padding: 8px 16px;">Send</button>
    </div>
    <p style="color: #666; font-size: 12px; margin-top: 8px;">
      Tools available: <code>current_time</code>, <code>browser_info</code>
    </p>
  </div>

  <div id="status" style="margin-top: 16px; padding: 12px; background: #f5f5f5; border-radius: 4px;"></div>
`;

const apiKeyInput = document.getElementById('apiKey') as HTMLInputElement;
const startBtn = document.getElementById('startBtn') as HTMLButtonElement;
const chatDiv = document.getElementById('chat') as HTMLDivElement;
const messagesDiv = document.getElementById('messages') as HTMLDivElement;
const userInput = document.getElementById('userInput') as HTMLInputElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
const statusDiv = document.getElementById('status') as HTMLDivElement;

let agent: Agent | null = null;

function log(msg: string) {
  statusDiv.textContent = msg;
  console.log(msg);
}

function addMessage(role: string, text: string) {
  const line = document.createElement('div');
  line.style.marginBottom = '8px';
  line.innerHTML = `<strong style="color: ${role === 'user' ? '#0066cc' : '#009933'}">${role}:</strong> ${text}`;
  messagesDiv.appendChild(line);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

startBtn.addEventListener('click', () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    log('⚠️ Please enter your Anthropic API key');
    return;
  }

  try {
    const model = new AnthropicModel({
      apiKey,
      modelId: 'claude-sonnet-4-20250514',
    });

    agent = new Agent({
      model,
      tools: [currentTimeTool, browserInfoTool],
      systemPrompt: 'You are a helpful assistant running in the user\'s browser. You have access to tools that can check the current time and get browser information. Be concise.',
      printer: false, // No console printing in browser
    });

    log('✅ Agent created successfully! Try asking "What time is it?" or "What browser am I using?"');
    document.getElementById('setup')!.style.display = 'none';
    chatDiv.style.display = 'block';
    userInput.focus();
  } catch (err: any) {
    log(`❌ Failed to create agent: ${err.message}`);
  }
});

async function sendMessage() {
  if (!agent) return;

  const text = userInput.value.trim();
  if (!text) return;

  userInput.value = '';
  userInput.disabled = true;
  sendBtn.disabled = true;
  addMessage('user', text);
  log('⏳ Agent is thinking...');

  try {
    // Use streaming to show tokens as they arrive
    let responseText = '';
    const responseDiv = document.createElement('div');
    responseDiv.style.marginBottom = '8px';
    responseDiv.innerHTML = '<strong style="color: #009933">assistant:</strong> ';
    const textSpan = document.createElement('span');
    responseDiv.appendChild(textSpan);
    messagesDiv.appendChild(responseDiv);

    for await (const event of agent.stream(text)) {
      if (
        event.type === 'modelStreamUpdateEvent' &&
        event.event.type === 'modelContentBlockDeltaEvent' &&
        event.event.delta.type === 'textDelta'
      ) {
        responseText += (event as any).event.delta.text;
        textSpan.textContent = responseText;
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
      }
    }

    if (!responseText) {
      textSpan.textContent = '(empty response)';
    }

    log(`✅ Response complete (${responseText.length} chars)`);
  } catch (err: any) {
    addMessage('system', `❌ Error: ${err.message}`);
    log(`❌ ${err.message}`);
  } finally {
    userInput.disabled = false;
    sendBtn.disabled = false;
    userInput.focus();
  }
}

sendBtn.addEventListener('click', sendMessage);
userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendMessage();
});
