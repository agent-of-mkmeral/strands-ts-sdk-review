/**
 * # Meta Tooling Example (TypeScript Port)
 *
 * Port of: docs/examples/python/meta_tooling.py
 *
 * Demonstrates dynamic tool creation at runtime.
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/08-meta-tooling/src/index.ts
 * ```
 *
 * ## DevX Notes - MAJOR DIFFERENCES
 * - Python has `load_tool` which dynamically loads .py files as tools at runtime
 * - TS SDK has NO equivalent of `load_tool` - cannot dynamically load tools
 * - Python meta-tooling creates .py files and loads them into the agent
 * - TS would need to use eval/dynamic import which is fragile and unsafe
 * - This is a FUNDAMENTAL capability gap in the TS SDK
 * - Workaround: Use the bash/fileEditor tools + manual code execution
 * - The concept of "agent writes code, then loads it as a tool" doesn't
 *   translate well to TypeScript due to compilation requirements
 */

import { Agent, BedrockModel, tool } from '@strands-agents/sdk'
import { bash } from '@strands-agents/sdk/vended-tools/bash'
import { fileEditor } from '@strands-agents/sdk/vended-tools/file-editor'
import { z } from 'zod'

// Demonstrate what IS possible: pre-defined tool creation patterns
// The agent can use bash to execute generated scripts

const createAndRunScript = tool({
  name: 'create_and_run_script',
  description:
    'Create a JavaScript/TypeScript script file and execute it with Node.js. ' +
    'Use this to dynamically create and run code.',
  inputSchema: z.object({
    filename: z.string().describe('Name of the script file (e.g., "reverse.js")'),
    code: z.string().describe('JavaScript code to write to the file'),
    args: z.string().optional().describe('Optional arguments to pass to the script'),
  }),
  callback: async (input) => {
    const { writeFileSync } = await import('node:fs')
    const { execSync } = await import('node:child_process')

    const filepath = `/tmp/${input.filename}`
    writeFileSync(filepath, input.code)

    try {
      const result = execSync(`node ${filepath} ${input.args ?? ''}`, {
        encoding: 'utf-8',
        timeout: 10000,
      })
      return `Script executed successfully:\n${result}`
    } catch (error) {
      return `Script execution failed: ${error instanceof Error ? error.message : String(error)}`
    }
  },
})

async function main(): Promise<void> {
  console.log('\n🔧 Meta-Tooling Demonstration (TypeScript)\n')
  console.log('NOTE: TS SDK lacks Python\'s `load_tool` for dynamic tool loading.')
  console.log('This demo shows the workaround: create scripts and execute them.\n')

  const model = new BedrockModel({ maxTokens: 4096 })

  const agent = new Agent({
    model,
    systemPrompt: `You are an agent that can create and run JavaScript tools dynamically.

When asked to create a tool or utility:
1. Write the JavaScript code using create_and_run_script
2. Execute it to verify it works
3. Report the results

You can also use bash for shell commands and file_editor for file operations.

Examples of what you can create:
- String manipulation utilities
- Mathematical calculators
- Data processing scripts
- File processing tools`,
    tools: [createAndRunScript, bash, fileEditor],
  })

  const tasks = [
    'Create a tool that reverses a string and test it with "hello world"',
    'Create a tool that calculates the fibonacci sequence up to n=10',
  ]

  for (const task of tasks) {
    console.log(`\n--- Task: ${task} ---`)
    const result = await agent.invoke(task)
    console.log('Stop reason:', result.stopReason)
    console.log('---')
  }
}

await main().catch(console.error)
