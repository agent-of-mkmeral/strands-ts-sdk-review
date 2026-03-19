/**
 * # Multi-Agent Teacher's Assistant (TypeScript Port)
 *
 * Port of: docs/examples/python/multi_agent_example/
 *
 * Demonstrates agents-as-tools pattern for routing queries to specialists.
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/07-multi-agent-teacher/src/index.ts
 * ```
 *
 * ## DevX Notes
 * - Python uses @tool decorator to wrap agents as tools; TS uses tool() factory
 * - Python @tool has automatic schema inference from function signature
 * - TS tool() requires explicit Zod schema (more verbose but more type-safe)
 * - Python can import sub-agents from separate files naturally
 * - TS equivalent works the same with ESM imports
 * - The "agents-as-tools" pattern is cleaner in TS thanks to typed tool factory
 * - Python sub-agents use strands_tools (calculator, python_repl, etc.)
 *   which have NO TS equivalents - significant tool ecosystem gap
 */

import { Agent, AgentResult, BedrockModel, tool } from '@strands-agents/sdk'
import { httpRequest } from '@strands-agents/sdk/vended-tools/http-request'
import { z } from 'zod'

function extractText(result: AgentResult): string {
  return result.lastMessage.content.map((b) => ('text' in b ? b.text : '')).join('')
}

const model = new BedrockModel({ maxTokens: 2048 })

// Math Assistant (Python uses strands_tools.calculator - no TS equivalent)
const mathAssistant = tool({
  name: 'math_assistant',
  description: 'Handle mathematical calculations, problems, and concepts.',
  inputSchema: z.object({
    query: z.string().describe('A mathematical question or problem'),
  }),
  callback: async (input) => {
    console.log('  → Routed to Math Assistant')
    const agent = new Agent({
      model,
      printer: false,
      systemPrompt:
        'You are a math tutor. Solve problems step-by-step and explain your reasoning clearly. ' +
        'Show detailed work for all calculations.',
    })
    const result = await agent.invoke(input.query)
    return extractText(result)
  },
})

// English Assistant (Python uses file_read, file_write, editor)
const englishAssistant = tool({
  name: 'english_assistant',
  description: 'Help with writing, grammar, literature, and composition.',
  inputSchema: z.object({
    query: z.string().describe('An English or writing question'),
  }),
  callback: async (input) => {
    console.log('  → Routed to English Assistant')
    const agent = new Agent({
      model,
      printer: false,
      systemPrompt:
        'You are an English tutor. Help with grammar, writing, literature analysis, and composition. ' +
        'Provide clear explanations with examples.',
    })
    const result = await agent.invoke(input.query)
    return extractText(result)
  },
})

// Computer Science Assistant (Python uses python_repl, shell - no TS equivalent)
const computerScienceAssistant = tool({
  name: 'computer_science_assistant',
  description: 'Answer questions about programming, algorithms, and data structures.',
  inputSchema: z.object({
    query: z.string().describe('A computer science or programming question'),
  }),
  callback: async (input) => {
    console.log('  → Routed to Computer Science Assistant')
    const agent = new Agent({
      model,
      printer: false,
      systemPrompt:
        'You are a computer science tutor. Explain programming concepts, algorithms, ' +
        'and data structures clearly with examples.',
    })
    const result = await agent.invoke(input.query)
    return extractText(result)
  },
})

// Language Assistant (Python uses http_request for translation APIs)
const languageAssistant = tool({
  name: 'language_assistant',
  description: 'Handle translation and foreign language learning queries.',
  inputSchema: z.object({
    query: z.string().describe('A translation or language learning request'),
  }),
  callback: async (input) => {
    console.log('  → Routed to Language Assistant')
    const agent = new Agent({
      model,
      printer: false,
      tools: [httpRequest],
      systemPrompt:
        'You are a language translation and learning assistant. ' +
        'Provide accurate translations with cultural context.',
    })
    const result = await agent.invoke(input.query)
    return extractText(result)
  },
})

// General Assistant (fallback)
const generalAssistant = tool({
  name: 'general_assistant',
  description: 'Handle general knowledge questions outside specialized subject areas.',
  inputSchema: z.object({
    query: z.string().describe('A general knowledge question'),
  }),
  callback: async (input) => {
    console.log('  → Routed to General Assistant')
    const agent = new Agent({
      model,
      printer: false,
      systemPrompt:
        'You are a helpful general assistant. Answer questions clearly and concisely. ' +
        'Begin by acknowledging you are not an expert in the specific area.',
    })
    const result = await agent.invoke(input.query)
    return extractText(result)
  },
})

async function main(): Promise<void> {
  console.log("\n📚 Teacher's Assistant (TypeScript)\n")

  const teacher = new Agent({
    model,
    systemPrompt: `You are TeachAssist, an educational orchestrator that routes student queries to specialists:
- Math questions → math_assistant
- Writing, grammar, literature → english_assistant
- Programming, algorithms, CS → computer_science_assistant
- Translation, languages → language_assistant
- Everything else → general_assistant

Always select the most appropriate tool based on the student's query.`,
    tools: [mathAssistant, englishAssistant, computerScienceAssistant, languageAssistant, generalAssistant],
  })

  const questions = [
    'What is the time complexity of merge sort and why?',
    'Explain the difference between a metaphor and a simile with examples',
    'What is 15 factorial?',
    'Translate "Hello, how are you?" to Japanese',
  ]

  for (const question of questions) {
    console.log(`\n--- Question: ${question} ---`)
    const result = await teacher.invoke(question)
    console.log('\nAnswer:', extractText(result).substring(0, 200) + '...')
    console.log('---')
  }
}

await main().catch(console.error)
