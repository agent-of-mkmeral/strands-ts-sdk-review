/**
 * # Weather Forecaster Agent (TypeScript Port)
 *
 * Port of: docs/examples/python/weather_forecaster.py
 *
 * Demonstrates HTTP request capabilities with the National Weather Service API.
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/05-weather-forecaster/src/index.ts
 * ```
 *
 * ## DevX Notes
 * - Python uses `from strands_tools import http_request`; TS uses vended httpRequest
 * - Vended tool import path: '@strands-agents/sdk/vended-tools/http-request'
 * - The TS httpRequest tool uses Zod schema validation - nicer DX
 * - Python version prints response directly; TS needs explicit text extraction
 */

import { Agent, BedrockModel, AgentResult } from '@strands-agents/sdk'
import { httpRequest } from '@strands-agents/sdk/vended-tools/http-request'

function extractText(result: AgentResult): string {
  return result.lastMessage.content.map((b) => ('text' in b ? b.text : '')).join('')
}

const WEATHER_SYSTEM_PROMPT = `You are a weather assistant with HTTP capabilities. You can:

1. Make HTTP requests to the National Weather Service API
2. Process and display weather forecast data
3. Provide weather information for locations in the United States

When retrieving weather information:
1. First get the coordinates or grid information using https://api.weather.gov/points/{latitude},{longitude}
2. Then use the returned forecast URL to get the actual forecast

When displaying responses:
- Format weather data in a human-readable way
- Highlight important information like temperature, precipitation, and alerts
- Handle errors appropriately
- Convert technical terms to user-friendly language

Always explain the weather conditions clearly and provide context for the forecast.`

async function main(): Promise<void> {
  console.log('\n🌤️ Weather Forecaster Agent (TypeScript)\n')

  const model = new BedrockModel({ maxTokens: 4096 })

  const weatherAgent = new Agent({
    model,
    systemPrompt: WEATHER_SYSTEM_PROMPT,
    tools: [httpRequest],
  })

  const queries = [
    "What's the weather like in San Francisco? (lat: 37.7749, lon: -122.4194)",
    'Will it rain tomorrow in Seattle? (lat: 47.6062, lon: -122.3321)',
  ]

  for (const query of queries) {
    console.log(`\n--- Query: ${query} ---`)
    const result = await weatherAgent.invoke(query)
    console.log('\n' + extractText(result))
    console.log('---')
  }
}

await main().catch(console.error)
