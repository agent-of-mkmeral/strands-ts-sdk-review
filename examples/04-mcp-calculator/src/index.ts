/**
 * # MCP Calculator Example (TypeScript Port)
 *
 * Port of: docs/examples/python/mcp_calculator.py
 *
 * Demonstrates MCP (Model Context Protocol) integration:
 * - Python spins up a FastMCP server in a thread, connects via streamable HTTP
 * - TS uses McpClient with StdioClientTransport or StreamableHTTPClientTransport
 *
 * ## How to Run
 * ```bash
 * # Option 1: With a stdio MCP server (simpler setup)
 * npx tsx examples/04-mcp-calculator/src/index.ts
 *
 * # Option 2: Start your own MCP server first, then connect
 * # (requires a running MCP calculator server on localhost:8000)
 * MCP_CALCULATOR_URL=http://localhost:8000/mcp/ npx tsx examples/04-mcp-calculator/src/index.ts
 * ```
 *
 * ## DevX Notes
 * - Python: `with streamable_http_mcp_client:` context manager auto-connects/disconnects
 * - TS: Must manually call `disconnect()` - no auto-cleanup pattern
 * - Python FastMCP server can be embedded in same process; TS needs external server
 * - TS MCP integration is cleaner with typed McpClient class
 * - Import path for transport: '@modelcontextprotocol/sdk/client/streamableHttp.js'
 */

import { Agent, McpClient, BedrockModel, tool } from '@strands-agents/sdk'
import { z } from 'zod'

// Since we can't easily embed an MCP server in the same process like Python,
// we'll create native tools that act as a calculator to demonstrate the pattern
const add = tool({
  name: 'add',
  description: 'Add two numbers together',
  inputSchema: z.object({
    x: z.number().describe('First number'),
    y: z.number().describe('Second number'),
  }),
  callback: (input) => input.x + input.y,
})

const subtract = tool({
  name: 'subtract',
  description: 'Subtract one number from another',
  inputSchema: z.object({
    x: z.number().describe('Number to subtract from'),
    y: z.number().describe('Number to subtract'),
  }),
  callback: (input) => input.x - input.y,
})

const multiply = tool({
  name: 'multiply',
  description: 'Multiply two numbers together',
  inputSchema: z.object({
    x: z.number().describe('First number'),
    y: z.number().describe('Second number'),
  }),
  callback: (input) => input.x * input.y,
})

const divide = tool({
  name: 'divide',
  description: 'Divide one number by another',
  inputSchema: z.object({
    x: z.number().describe('Numerator'),
    y: z.number().describe('Denominator (must not be zero)'),
  }),
  callback: (input) => {
    if (input.y === 0) throw new Error('Cannot divide by zero')
    return input.x / input.y
  },
})

async function runWithNativeTools(): Promise<void> {
  console.log('--- Running with native Zod-based tools ---\n')

  const model = new BedrockModel({ maxTokens: 2048 })

  const agent = new Agent({
    model,
    systemPrompt: `You are a helpful calculator assistant. Use the calculator tools to perform arithmetic.
When asked to perform calculations, use the appropriate tool rather than calculating yourself.`,
    tools: [add, subtract, multiply, divide],
  })

  const questions = [
    'What is 42 + 17?',
    'What is 100 divided by 7?',
    'Calculate (15 * 8) - 23',
  ]

  for (const question of questions) {
    console.log(`\nQuestion: ${question}`)
    const result = await agent.invoke(question)
    console.log('Stop reason:', result.stopReason)
    console.log('---')
  }
}

async function runWithMcpClient(): Promise<void> {
  const mcpUrl = process.env['MCP_CALCULATOR_URL']
  if (!mcpUrl) {
    console.log('\n--- Skipping MCP client demo ---')
    console.log('Set MCP_CALCULATOR_URL=http://localhost:8000/mcp/ to enable')
    return
  }

  console.log(`\n--- Running with MCP client (${mcpUrl}) ---\n`)

  const { StreamableHTTPClientTransport } = await import(
    '@modelcontextprotocol/sdk/client/streamableHttp.js'
  )

  const mcpClient = new McpClient({
    transport: new StreamableHTTPClientTransport(new URL(mcpUrl)),
  })

  const model = new BedrockModel({ maxTokens: 2048 })

  const agent = new Agent({
    model,
    systemPrompt: 'You are a helpful calculator. Use the MCP calculator tools for arithmetic.',
    tools: [mcpClient],
  })

  const result = await agent.invoke('What is 42 + 17?')
  console.log('Result:', result.stopReason)

  await mcpClient.disconnect()
}

async function main(): Promise<void> {
  console.log('\n🧮 MCP Calculator Agent (TypeScript)\n')

  await runWithNativeTools()
  await runWithMcpClient()
}

await main().catch(console.error)
