/**
 * Example 15: Multi-Agent Swarm in the Browser
 *
 * Demonstrates the Swarm pattern with multiple specialized agents
 * that can hand off to each other — all running in the browser.
 *
 * Agents: Triage → Math | Creative | Factual
 */

import { Agent, tool } from '@strands-agents/sdk';
import type { JSONValue } from '@strands-agents/sdk';
import { Swarm } from '@strands-agents/sdk/multiagent';
import { AnthropicModel } from '@strands-agents/sdk/anthropic';
import { z } from 'zod';

// --- Shared tools ---
const calculatorTool = tool({
  name: 'calculator',
  description: 'Evaluate a math expression',
  inputSchema: z.object({ expression: z.string() }),
  callback: async (input): Promise<JSONValue> => {
    try {
      const expr = input.expression
        .replace(/PI/g, String(Math.PI))
        .replace(/sqrt\(([^)]+)\)/g, (_: string, n: string) => String(Math.sqrt(parseFloat(n))));
      const result = new Function(`return (${expr})`)();
      return { result };
    } catch (e: any) {
      return { error: e.message };
    }
  },
});

// --- UI ---
const app = document.getElementById('app')!;
app.innerHTML = `
  <h1>🐝 Multi-Agent Swarm — Browser</h1>
  <p>Three specialist agents hand off to each other: <strong>Math</strong>, <strong>Creative</strong>, and <strong>Factual</strong>.</p>

  <div id="setup">
    <label>Anthropic API Key:</label>
    <input type="password" id="apiKey" placeholder="sk-ant-..." style="width: 400px; padding: 8px;" />
    <button id="startBtn" style="padding: 8px 16px; margin-left: 8px;">Start Swarm</button>
  </div>

  <div id="chat" style="display: none;">
    <div id="agentStatus" style="padding: 8px; background: #e3f2fd; border-radius: 4px; margin-bottom: 12px; font-size: 13px;">
      Agents: 🧮 Math | ✍️ Creative | 📚 Factual
    </div>
    <div id="messages" style="border: 1px solid #ccc; padding: 12px; height: 350px; overflow-y: auto; font-family: monospace; white-space: pre-wrap;"></div>
    <div style="display: flex; gap: 8px; margin-top: 8px;">
      <input type="text" id="userInput" style="flex: 1; padding: 8px;" placeholder="Try: 'What is 42 * 17?' or 'Write a haiku about code' or 'Who invented the internet?'" />
      <button id="sendBtn" style="padding: 8px 16px;">Send</button>
    </div>
  </div>

  <div id="status" style="margin-top: 12px; padding: 8px; background: #f5f5f5; border-radius: 4px;"></div>
`;

let swarm: Swarm | null = null;
const messagesDiv = document.getElementById('messages')!;
const statusDiv = document.getElementById('status')!;
const agentStatusDiv = document.getElementById('agentStatus')!;

function addMsg(role: string, text: string) {
  const div = document.createElement('div');
  div.style.marginBottom = '8px';
  const color = role === 'user' ? '#0066cc' : '#009933';
  div.innerHTML = `<strong style="color: ${color}">${role}:</strong> ${text}`;
  messagesDiv.appendChild(div);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

document.getElementById('startBtn')!.addEventListener('click', () => {
  const apiKey = (document.getElementById('apiKey') as HTMLInputElement).value.trim();
  if (!apiKey) { statusDiv.textContent = '⚠️ Enter API key'; return; }

  const model = new AnthropicModel({ apiKey, modelId: 'claude-sonnet-4-20250514' });

  // Swarm requires Agent instances passed as an array
  const triageAgent = new Agent({
    id: 'triage',
    model,
    systemPrompt: 'You are a triage agent. Route queries to the right specialist:\n- Math/calculation → hand off to "math"\n- Creative writing/poetry → hand off to "creative"\n- Facts/knowledge → hand off to "factual"\nBriefly acknowledge and hand off.',
    printer: false,
  });

  const mathAgent = new Agent({
    id: 'math',
    model,
    tools: [calculatorTool],
    systemPrompt: 'You are a math specialist. Solve problems using the calculator. Be precise and concise.',
    printer: false,
  });

  const creativeAgent = new Agent({
    id: 'creative',
    model,
    systemPrompt: 'You are a creative writing specialist. Write poems, stories, and creative text. Be imaginative but concise.',
    printer: false,
  });

  const factualAgent = new Agent({
    id: 'factual',
    model,
    systemPrompt: 'You are a knowledge specialist. Answer factual questions clearly and concisely.',
    printer: false,
  });

  swarm = new Swarm({
    nodes: [triageAgent, mathAgent, creativeAgent, factualAgent],
    start: 'triage',
  });

  document.getElementById('setup')!.style.display = 'none';
  document.getElementById('chat')!.style.display = 'block';
  statusDiv.textContent = '✅ Swarm ready with 4 agents!';
  (document.getElementById('userInput') as HTMLInputElement).focus();
});

async function send() {
  if (!swarm) return;
  const input = document.getElementById('userInput') as HTMLInputElement;
  const text = input.value.trim();
  if (!text) return;
  input.value = '';

  addMsg('user', text);
  statusDiv.textContent = '⏳ Swarm processing...';

  try {
    let currentAgent = 'triage';
    let responseText = '';
    const respDiv = document.createElement('div');
    respDiv.style.marginBottom = '8px';
    const span = document.createElement('span');
    respDiv.appendChild(span);
    messagesDiv.appendChild(respDiv);

    for await (const event of swarm.stream(text)) {
      // Track handoffs
      if (event.type === 'multiAgentHandoffEvent' && 'targetNode' in event) {
        currentAgent = (event as any).targetNode?.id ?? currentAgent;
        const emoji = currentAgent === 'math' ? '🧮' : currentAgent === 'creative' ? '✍️' : currentAgent === 'factual' ? '📚' : '🔀';
        agentStatusDiv.innerHTML = `Active: ${emoji} <strong>${currentAgent}</strong>`;
        const handoffDiv = document.createElement('div');
        handoffDiv.style.cssText = 'color: #666; font-size: 12px; margin: 4px 0; font-style: italic;';
        handoffDiv.textContent = `→ Handed off to ${currentAgent}`;
        messagesDiv.appendChild(handoffDiv);
      }

      // Stream text from inner agent events
      if (event.type === 'nodeStreamUpdateEvent' && 'innerEvent' in event) {
        const inner = (event as any).innerEvent;
        if (inner?.type === 'modelStreamUpdateEvent') {
          const modelEvent = inner.event;
          if (modelEvent?.type === 'modelContentBlockDeltaEvent' && modelEvent?.delta?.type === 'textDelta') {
            responseText += modelEvent.delta.text;
            span.innerHTML = `<strong style="color: #009933">assistant [${currentAgent}]:</strong> ${responseText}`;
            messagesDiv.scrollTop = messagesDiv.scrollHeight;
          }
        }
      }
    }

    statusDiv.textContent = '✅ Done';
  } catch (e: any) {
    addMsg('system', `❌ ${e.message}`);
    statusDiv.textContent = `❌ ${e.message}`;
  }
}

document.getElementById('sendBtn')!.addEventListener('click', send);
document.getElementById('userInput')!.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
