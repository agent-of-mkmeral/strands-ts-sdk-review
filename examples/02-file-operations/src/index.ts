/**
 * # File Operations Agent (TypeScript Port)
 *
 * Port of: docs/examples/python/file_operations.py
 *
 * Demonstrates a specialized file operations agent with:
 * - fileEditor: Read/write/edit files
 * - bash: Execute shell commands for additional file operations
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/02-file-operations/src/index.ts
 * ```
 */

import { Agent, BedrockModel } from '@strands-agents/sdk'
import { fileEditor } from '@strands-agents/sdk/vended-tools/file-editor'
import { bash } from '@strands-agents/sdk/vended-tools/bash'

const FILE_SYSTEM_PROMPT = `You are a file operations specialist. You help users read, 
write, search, and modify files. Focus on providing clear information about file 
operations and always confirm when files have been modified.

Key Capabilities:
1. Read files with various options (full content, line ranges, search)
2. Create and write to files
3. Edit existing files with precision using file_editor
4. Execute shell commands for advanced file operations using bash
5. Report file information and statistics

Always specify the full file path in your responses for clarity.`

async function main(): Promise<void> {
  console.log('\n📁 File Operations Strands Agent (TypeScript) 📁\n')

  const model = new BedrockModel({ maxTokens: 4096 })

  // Create agent with file tools
  const fileAgent = new Agent({
    model,
    systemPrompt: FILE_SYSTEM_PROMPT,
    tools: [fileEditor, bash],
  })

  // Create test file
  const testFile = '/tmp/strands_test_file.txt'
  const { writeFileSync } = await import('node:fs')
  writeFileSync(
    testFile,
    [
      'This is a test file created by Strands File Operations example.',
      'You can read, edit, or modify this file using the agent.',
      'Try commands like:',
      '1. Read this file',
      '2. Add a new line to this file',
      "3. Replace 'test' with 'sample' in this file",
    ].join('\n')
  )
  console.log(`Created a test file at: ${testFile}`)

  // Demo: Read the test file
  console.log('\n--- Demo: Reading test file ---')
  const readResult = await fileAgent.invoke(`Read the file at ${testFile}`)
  console.log('\nResult:', readResult.stopReason)

  // Demo: Add a new line
  console.log('\n--- Demo: Adding a new line ---')
  const writeResult = await fileAgent.invoke(
    `Add a new line at the end of ${testFile} that says "Added by TypeScript agent!"`
  )
  console.log('\nResult:', writeResult.stopReason)

  // Demo: Read again to verify
  console.log('\n--- Demo: Verifying changes ---')
  const verifyResult = await fileAgent.invoke(`Read ${testFile} and show me the contents`)
  console.log('\nResult:', verifyResult.stopReason)
}

await main().catch(console.error)
