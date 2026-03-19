/**
 * # Agentic Workflow: Research Assistant (TypeScript Port)
 *
 * Port of: docs/examples/python/agents_workflow.py
 *
 * Demonstrates a three-agent research pipeline:
 * 1. Researcher Agent: Gathers web information using HTTP tools
 * 2. Analyst Agent: Verifies facts and synthesizes findings
 * 3. Writer Agent: Creates final report
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/01-agents-workflow/src/index.ts
 * ```
 */

import { Agent, AgentResult, BedrockModel } from '@strands-agents/sdk'
import { httpRequest } from '@strands-agents/sdk/vended-tools/http-request'

function extractText(result: AgentResult): string {
  return result.lastMessage.content.map((b) => ('text' in b ? b.text : '')).join('')
}

async function runResearchWorkflow(userInput: string): Promise<string> {
  console.log(`\nProcessing: '${userInput}'`)

  const model = new BedrockModel({ maxTokens: 4096 })

  // Step 1: Researcher Agent with HTTP capabilities
  console.log('\nStep 1: Researcher Agent gathering web information...')

  const researcherAgent = new Agent({
    model,
    printer: false,
    systemPrompt:
      'You are a Researcher Agent that gathers information from the web. ' +
      '1. Determine if the input is a research query or factual claim ' +
      '2. Use your research tools (http_request) to find relevant information ' +
      '3. Include source URLs and keep findings under 500 words',
    tools: [httpRequest],
  })

  const researcherResponse = await researcherAgent.invoke(
    `Research: '${userInput}'. Use your available tools to gather information from reliable sources. ` +
      `Focus on being concise and thorough, but limit web requests to 1-2 sources.`
  )

  const researchFindings = extractText(researcherResponse)
  console.log('Research complete')
  console.log('Passing research findings to Analyst Agent...\n')

  // Step 2: Analyst Agent to verify facts
  console.log('Step 2: Analyst Agent analyzing findings...')

  const analystAgent = new Agent({
    model,
    printer: false,
    systemPrompt:
      'You are an Analyst Agent that verifies information. ' +
      '1. For factual claims: Rate accuracy from 1-5 and correct if needed ' +
      '2. For research queries: Identify 3-5 key insights ' +
      '3. Evaluate source reliability and keep analysis under 400 words',
  })

  const analystResponse = await analystAgent.invoke(
    `Analyze these findings about '${userInput}':\n\n${researchFindings}`
  )

  const analysis = extractText(analystResponse)
  console.log('Analysis complete')
  console.log('Passing analysis to Writer Agent...\n')

  // Step 3: Writer Agent to create report (printer enabled - shows output)
  console.log('Step 3: Writer Agent creating final report...')

  const writerAgent = new Agent({
    model,
    systemPrompt:
      'You are a Writer Agent that creates clear reports. ' +
      '1. For fact-checks: State whether claims are true or false ' +
      '2. For research: Present key insights in a logical structure ' +
      '3. Keep reports under 500 words with brief source mentions',
  })

  const finalReport = await writerAgent.invoke(
    `Create a report on '${userInput}' based on this analysis:\n\n${analysis}`
  )

  console.log('Report creation complete')
  return extractText(finalReport)
}

async function main(): Promise<void> {
  console.log('\nAgentic Workflow: Research Assistant (TypeScript)\n')
  console.log('This demo shows Strands agents in a workflow with web research.')

  const demoQuery = 'Thomas Edison invented the light bulb'
  const report = await runResearchWorkflow(demoQuery)
  console.log('\n=== Final Report ===')
  console.log(report)
}

await main().catch(console.error)
