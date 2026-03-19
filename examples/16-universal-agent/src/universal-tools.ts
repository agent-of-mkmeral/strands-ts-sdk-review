/**
 * Example 16: Universal Tools
 *
 * Tools that detect the runtime environment and adapt accordingly.
 * Each tool works in both browser and Node.js.
 */

import { tool } from '@strands-agents/sdk';
import type { JSONValue } from '@strands-agents/sdk';
import { z } from 'zod';

const isBrowser = typeof window !== 'undefined';

/** Calculator — works identically in both environments */
export const calculatorTool = tool({
  name: 'calculator',
  description: 'Evaluate a math expression',
  inputSchema: z.object({ expression: z.string() }),
  callback: async ({ expression }): Promise<JSONValue> => {
    try {
      const result = new Function(`return (${expression.replace(/PI/g, String(Math.PI))})`)();
      return { result, type: typeof result };
    } catch (e: any) {
      return { error: e.message };
    }
  },
});

/** Environment info — adapts to runtime */
export const envInfoTool = tool({
  name: 'environment_info',
  description: 'Get information about the current runtime environment',
  inputSchema: z.object({}),
  callback: async (): Promise<JSONValue> => {
    if (isBrowser) {
      return {
        runtime: 'browser',
        userAgent: navigator.userAgent,
        language: navigator.language,
        screen: `${screen.width}x${screen.height}`,
        online: navigator.onLine,
        url: location.href,
      };
    } else {
      return {
        runtime: 'node',
        version: process.version,
        platform: process.platform,
        arch: process.arch,
        memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        cwd: process.cwd(),
      };
    }
  },
});

/** Storage — uses localStorage in browser, in-memory Map in Node */
const memoryStore = new Map<string, string>();

export const storageTool = tool({
  name: 'key_value_store',
  description: 'Store or retrieve key-value pairs. Uses localStorage in browser, memory in Node.',
  inputSchema: z.object({
    action: z.enum(['get', 'set', 'delete', 'list']),
    key: z.string().optional(),
    value: z.string().optional(),
  }),
  callback: async ({ action, key, value }): Promise<JSONValue> => {
    if (isBrowser) {
      const prefix = 'universal-agent:';
      switch (action) {
        case 'set':
          if (key && value) { localStorage.setItem(prefix + key, value); return { stored: true }; }
          return { error: 'key and value required' };
        case 'get':
          if (key) return { value: localStorage.getItem(prefix + key) };
          return { error: 'key required' };
        case 'delete':
          if (key) { localStorage.removeItem(prefix + key); return { deleted: true }; }
          return { error: 'key required' };
        case 'list': {
          const keys: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k?.startsWith(prefix)) keys.push(k.slice(prefix.length));
          }
          return { keys };
        }
      }
    } else {
      switch (action) {
        case 'set':
          if (key && value) { memoryStore.set(key, value); return { stored: true }; }
          return { error: 'key and value required' };
        case 'get':
          return { value: memoryStore.get(key ?? '') ?? null };
        case 'delete':
          memoryStore.delete(key ?? ''); return { deleted: true };
        case 'list':
          return { keys: [...memoryStore.keys()] };
      }
    }
  },
});

/** HTTP fetch — works in both (Node 18+ has fetch) */
export const fetchTool = tool({
  name: 'http_fetch',
  description: 'Fetch a URL and return response (limited to 1000 chars)',
  inputSchema: z.object({
    url: z.string(),
    method: z.string().optional(),
  }),
  callback: async ({ url, method }): Promise<JSONValue> => {
    try {
      const res = await fetch(url, { method: method ?? 'GET' });
      const text = await res.text();
      return {
        status: res.status,
        body: text.substring(0, 1000),
        truncated: text.length > 1000,
      };
    } catch (e: any) {
      return { error: e.message };
    }
  },
});
