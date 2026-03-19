/**
 * # Knowledge Base Agent (TypeScript Port)
 *
 * Port of: docs/examples/python/knowledge_base_agent.py
 *
 * The Python version uses strands_tools memory and use_llm tools.
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/10-knowledge-base-agent/src/index.ts
 * ```
 *
 * ## DevX Notes - CANNOT BE FULLY PORTED
 * - Python has `memory` tool (Bedrock Knowledge Base integration)
 * - Python has `use_llm` tool (sub-LLM calls within tool execution)
 * - TS SDK has NO equivalent knowledge base tools
 * - TS SDK has NO `use_llm` equivalent
 * - Workaround: Use notebook vended tool for in-memory storage
 * - For real KB integration, you'd need to create a custom tool wrapping
 *   @aws-sdk/client-bedrock-agent-runtime
 */

import { Agent, BedrockModel, tool } from '@strands-agents/sdk'
import { notebook } from '@strands-agents/sdk/vended-tools/notebook'
import { z } from 'zod'

// Simple in-memory knowledge store (simulating what Python memory tool does)
const knowledgeStore: Map<string, string> = new Map()

const storeKnowledge = tool({
  name: 'store_knowledge',
  description: 'Store information in the knowledge base for later retrieval.',
  inputSchema: z.object({
    content: z.string().describe('The information to store'),
    key: z.string().optional().describe('Optional key/category for the information'),
  }),
  callback: (input) => {
    const key = input.key ?? `entry_${knowledgeStore.size + 1}`
    knowledgeStore.set(key, input.content)
    return `Stored information with key "${key}". Total entries: ${knowledgeStore.size}`
  },
})

const retrieveKnowledge = tool({
  name: 'retrieve_knowledge',
  description: 'Retrieve information from the knowledge base. Search by keyword or list all entries.',
  inputSchema: z.object({
    query: z.string().describe('Search query to find relevant information'),
    list_all: z.boolean().optional().describe('If true, list all stored entries'),
  }),
  callback: (input) => {
    if (input.list_all) {
      if (knowledgeStore.size === 0) return 'No information stored yet.'
      const entries = Array.from(knowledgeStore.entries())
        .map(([key, value]) => `[${key}]: ${value}`)
        .join('\n')
      return `All stored entries (${knowledgeStore.size}):\n${entries}`
    }

    // Simple keyword search
    const query = input.query.toLowerCase()
    const matches = Array.from(knowledgeStore.entries())
      .filter(
        ([key, value]) =>
          key.toLowerCase().includes(query) || value.toLowerCase().includes(query)
      )
      .map(([key, value]) => `[${key}]: ${value}`)

    if (matches.length === 0) return `No information found matching "${input.query}".`
    return `Found ${matches.length} matches:\n${matches.join('\n')}`
  },
})

async function main(): Promise<void> {
  console.log('\n🧠 Knowledge Base Agent (TypeScript)\n')
  console.log('⚠️  Python uses strands_tools.memory (Bedrock KB integration)')
  console.log('⚠️  TS SDK has NO equivalent - using custom in-memory store')
  console.log('✅ For production, wrap @aws-sdk/client-bedrock-agent-runtime\n')

  const model = new BedrockModel({ maxTokens: 2048 })

  const agent = new Agent({
    model,
    systemPrompt: `You are a personal assistant that maintains context by remembering user details.

Capabilities:
- Store new information using store_knowledge tool
- Retrieve relevant information using retrieve_knowledge tool
- Use the notebook for temporary notes

Key Rules:
- Be conversational and natural
- Acknowledge stored information
- Only share relevant information`,
    tools: [storeKnowledge, retrieveKnowledge, notebook],
  })

  // Demo interactions
  const interactions = [
    'Remember that my name is Alex and I prefer tea over coffee.',
    'I have a dog named Max and I enjoy hiking.',
    "I'm planning a trip to Japan next spring.",
    'What do you know about me?',
    'What are my hobbies?',
    'Do I have any pets?',
  ]

  for (const interaction of interactions) {
    console.log(`\n> ${interaction}`)
    const result = await agent.invoke(interaction)
    console.log('---')
  }
}

await main().catch(console.error)
