/**
 * # Graph with Loops Example (TypeScript Port)
 *
 * Port of: docs/examples/python/graph_loops_example.py
 *
 * Demonstrates multi-agent graphs with feedback loops.
 * The Python version uses a custom QualityChecker node with conditional edges.
 * The TS SDK Graph doesn't support conditional edges or custom nodes (non-Agent),
 * so this port shows what IS possible with the current TS Graph API.
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/03-graph-loops/src/index.ts
 * ```
 *
 * ## DevX Notes
 * - TS Graph does NOT support conditional edges (Python does via `condition=fn`)
 * - TS Graph does NOT support custom non-Agent nodes (Python has MultiAgentBase)
 * - TS Graph does NOT have `set_max_node_executions` or `reset_on_revisit`
 * - This is a MAJOR feature gap vs Python SDK for graph-based workflows
 * - The Swarm pattern in TS partially fills this gap via model-driven routing
 */

import { Agent, BedrockModel, Graph, Swarm } from '@strands-agents/sdk'

async function linearGraphDemo(): Promise<void> {
  console.log('=== Linear Graph (writer -> reviewer -> finalizer) ===\n')

  const model = new BedrockModel({ maxTokens: 1024 })

  const writer = new Agent({
    model,
    printer: false,
    id: 'writer',
    systemPrompt: 'You are a content writer. Write concise content based on the task. Keep to 2-3 sentences.',
  })

  const reviewer = new Agent({
    model,
    printer: false,
    id: 'reviewer',
    systemPrompt:
      'You are a quality reviewer. Review the content and suggest one specific improvement. Keep feedback to 1-2 sentences.',
  })

  const finalizer = new Agent({
    model,
    printer: false,
    id: 'finalizer',
    systemPrompt: 'Polish the reviewed content into a final professional version with a title. Keep it concise.',
  })

  const graph = new Graph({
    nodes: [writer, reviewer, finalizer],
    edges: [
      ['writer', 'reviewer'],
      ['reviewer', 'finalizer'],
    ],
  })

  const result = await graph.invoke('Write a haiku about programming loops')
  console.log('Status:', result.status)
  console.log(
    'Output:',
    result.content.find((b) => b.type === 'textBlock')?.text
  )
  console.log('Nodes executed:', result.results.map((r) => r.nodeId).join(' -> '))
}

async function swarmLoopDemo(): Promise<void> {
  console.log('\n=== Swarm-based Loop (model-driven routing) ===\n')
  console.log('Note: Swarm pattern lets agents decide routing dynamically.\n')

  const model = new BedrockModel({ maxTokens: 1024 })

  const writer = new Agent({
    model,
    printer: false,
    id: 'writer',
    description: 'Writes or improves content based on feedback.',
    systemPrompt:
      'You are a content writer. Write or improve content based on the task. ' +
      'After writing, hand off to the checker agent for review.',
  })

  const checker = new Agent({
    model,
    printer: false,
    id: 'checker',
    description: 'Reviews content quality and decides if it needs more work.',
    systemPrompt:
      'You are a quality checker. Review the content. ' +
      'If the content needs improvement, hand off to the writer. ' +
      'If the content is good enough, hand off to the finalizer.',
  })

  const finalizer = new Agent({
    model,
    printer: false,
    id: 'finalizer',
    description: 'Polishes approved content into a final version.',
    systemPrompt: 'Polish the content into a professional final version. Do NOT hand off to another agent.',
  })

  const swarm = new Swarm({
    nodes: [writer, checker, finalizer],
    start: 'writer',
    maxSteps: 6,
  })

  const result = await swarm.invoke('Write a haiku about programming loops')
  console.log('Status:', result.status)
  console.log('Agents executed:', result.results.map((r) => r.nodeId).join(' -> '))
  console.log(
    'Output:',
    result.content.find((b) => b.type === 'textBlock')?.text
  )
}

async function main(): Promise<void> {
  console.log('\n🔄 Graph with Loops Example (TypeScript)\n')

  await linearGraphDemo()
  await swarmLoopDemo()
}

await main().catch(console.error)
