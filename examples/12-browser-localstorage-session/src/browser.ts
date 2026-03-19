/**
 * Example 12: LocalStorage Session Manager (Browser)
 *
 * Demonstrates implementing a custom SnapshotStorage backed by localStorage.
 * The agent's conversation state persists across page refreshes entirely
 * in the browser — no server-side storage needed.
 *
 * Key concept: The SDK's SessionManager accepts any SnapshotStorage implementation.
 * We implement it with localStorage for browser use.
 */

import { Agent, SessionManager, tool } from '@strands-agents/sdk';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';
import { LocalStorageStorage } from '../../../shared/browser/localstorage-storage';
import { formatBytes } from '../../../shared/browser/helpers';

// --- Browser-safe tools ---
const noteTool = tool({
  name: 'save_note',
  description: 'Save a note to the browser\'s localStorage for later reference',
  inputSchema: z.object({
    title: z.string().describe('Title of the note'),
    content: z.string().describe('Content of the note'),
  }),
  callback: async ({ title, content }) => {
    const notes = JSON.parse(localStorage.getItem('user_notes') ?? '[]');
    notes.push({ title, content, timestamp: new Date().toISOString() });
    localStorage.setItem('user_notes', JSON.stringify(notes));
    return { saved: true, totalNotes: notes.length };
  },
});

const readNotesTool = tool({
  name: 'read_notes',
  description: 'Read all saved notes from localStorage',
  inputSchema: z.object({}),
  callback: async () => {
    const notes = JSON.parse(localStorage.getItem('user_notes') ?? '[]');
    return { notes, count: notes.length };
  },
});

// --- UI Setup ---
const app = document.getElementById('app')!;
app.innerHTML = `
  <h1>💾 LocalStorage Session Persistence</h1>
  <p>This agent remembers your conversation across page refreshes using <code>localStorage</code>.</p>

  <div id="setup">
    <label>Anthropic API Key:</label>
    <input type="password" id="apiKey" placeholder="sk-ant-..." style="width: 400px; padding: 8px;" />
    <button id="startBtn" style="padding: 8px 16px; margin-left: 8px;">Start</button>
  </div>

  <div id="chat" style="display: none;">
    <div id="sessionInfo" style="padding: 8px; background: #e8f5e9; border-radius: 4px; margin-bottom: 12px; font-size: 13px;"></div>

    <div id="messages" style="border: 1px solid #ccc; padding: 12px; height: 350px; overflow-y: auto; font-family: monospace; white-space: pre-wrap;"></div>

    <div style="display: flex; gap: 8px; margin-top: 8px;">
      <input type="text" id="userInput" placeholder="Chat with the agent..." style="flex: 1; padding: 8px;" />
      <button id="sendBtn" style="padding: 8px 16px;">Send</button>
    </div>

    <div style="margin-top: 12px; display: flex; gap: 8px;">
      <button id="clearSession" style="padding: 6px 12px; background: #ffebee; border: 1px solid #ef9a9a;">🗑️ Clear Session</button>
      <button id="showStorage" style="padding: 6px 12px; background: #e3f2fd; border: 1px solid #90caf9;">📊 Show Storage</button>
    </div>
  </div>

  <div id="status" style="margin-top: 16px; padding: 12px; background: #f5f5f5; border-radius: 4px;"></div>
`;

const apiKeyInput = document.getElementById('apiKey') as HTMLInputElement;
const startBtn = document.getElementById('startBtn') as HTMLButtonElement;
const chatDiv = document.getElementById('chat') as HTMLDivElement;
const messagesDiv = document.getElementById('messages') as HTMLDivElement;
const userInput = document.getElementById('userInput') as HTMLInputElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
const sessionInfo = document.getElementById('sessionInfo') as HTMLDivElement;
const statusDiv = document.getElementById('status') as HTMLDivElement;

let agent: Agent | null = null;
let storage: LocalStorageStorage | null = null;

function log(msg: string) {
  statusDiv.textContent = msg;
}

function addMessage(role: string, text: string) {
  const line = document.createElement('div');
  line.style.marginBottom = '8px';
  const color = role === 'user' ? '#0066cc' : role === 'system' ? '#cc6600' : '#009933';
  line.innerHTML = `<strong style="color: ${color}">${role}:</strong> ${text}`;
  messagesDiv.appendChild(line);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function updateSessionInfo() {
  if (!storage) return;
  const keys = storage.getStorageKeyCount();
  const bytes = storage.getStorageSizeBytes();
  sessionInfo.innerHTML = `📍 Session: <code>browser-demo</code> | 🔑 Keys: ${keys} | 💾 Size: ${formatBytes(bytes)} | 🔄 Refresh the page to test persistence!`;
}

startBtn.addEventListener('click', async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) { log('⚠️ Enter API key'); return; }

  try {
    storage = new LocalStorageStorage({ prefix: 'strands-demo' });

    const sessionManager = new SessionManager({
      sessionId: 'browser-demo',
      storage: { snapshot: storage },
      saveLatestOn: 'invocation', // Save after each agent call
    });

    const model = new AnthropicModel({
      apiKey,
      modelId: 'claude-sonnet-4-20250514',
    });

    agent = new Agent({
      model,
      tools: [noteTool, readNotesTool],
      systemPrompt: `You are a helpful assistant with session persistence. The conversation is saved in localStorage and survives page refreshes. You can save and read notes using your tools. Always be concise.`,
      printer: false,
      plugins: [sessionManager],
    });

    // Wait for session restore
    await agent.initialize();

    const restored = agent.messages.length > 0;

    document.getElementById('setup')!.style.display = 'none';
    chatDiv.style.display = 'block';
    updateSessionInfo();

    if (restored) {
      addMessage('system', `🔄 Session restored! Found ${agent.messages.length} messages from previous session.`);
      // Show previous messages
      for (const msg of agent.messages) {
        const role = msg.role;
        const text = msg.content
          .map((b: any) => ('text' in b ? b.text : ''))
          .filter(Boolean)
          .join('');
        if (text) addMessage(role, text.substring(0, 200) + (text.length > 200 ? '...' : ''));
      }
      addMessage('system', '--- New messages below ---');
    } else {
      addMessage('system', '🆕 New session started. Your conversation will be saved in localStorage.');
    }

    log('✅ Ready! Chat with the agent. Refresh the page to test persistence.');
    userInput.focus();
  } catch (err: any) {
    log(`❌ ${err.message}`);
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
  log('⏳ Thinking...');

  try {
    let responseText = '';
    const responseDiv = document.createElement('div');
    responseDiv.style.marginBottom = '8px';
    responseDiv.innerHTML = '<strong style="color: #009933">assistant:</strong> ';
    const textSpan = document.createElement('span');
    responseDiv.appendChild(textSpan);
    messagesDiv.appendChild(responseDiv);

    for await (const event of agent.stream(text)) {
      if (event.type === 'modelStreamUpdateEvent' && event.event.type === 'modelContentBlockDeltaEvent' && event.event.delta.type === 'textDelta') {
        responseText += (event as any).event.delta.text;
        textSpan.textContent = responseText;
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
      }
    }

    updateSessionInfo();
    log('✅ Saved to localStorage automatically');
  } catch (err: any) {
    addMessage('system', `❌ ${err.message}`);
  } finally {
    userInput.disabled = false;
    sendBtn.disabled = false;
    userInput.focus();
  }
}

sendBtn.addEventListener('click', sendMessage);
userInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendMessage(); });

document.getElementById('clearSession')!.addEventListener('click', () => {
  if (storage) {
    storage.clearAll();
    localStorage.removeItem('user_notes');
    addMessage('system', '🗑️ Session cleared! Refresh to start fresh.');
    updateSessionInfo();
  }
});

document.getElementById('showStorage')!.addEventListener('click', () => {
  if (!storage) return;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('strands-demo')) {
      const val = localStorage.getItem(key) ?? '';
      keys.push(`  ${key} (${formatBytes(val.length * 2)})`);
    }
  }
  addMessage('system', `📊 Storage:\n${keys.join('\n') || '  (empty)'}`);
});
