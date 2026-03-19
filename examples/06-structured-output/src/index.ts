/**
 * # Structured Output Example (TypeScript Port)
 *
 * Port of: docs/examples/python/structured_output.py
 *
 * Demonstrates structured output using Zod schemas (TS) vs Pydantic models (Python).
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/06-structured-output/src/index.ts
 * ```
 *
 * ## DevX Notes
 * - Python uses Pydantic BaseModel; TS uses Zod schemas - both feel natural
 * - Python: `agent.structured_output(Model, prompt)` returns Model instance
 * - TS: Agent configured with `structuredOutputSchema`, result has `.structuredOutput`
 * - TS approach requires creating a NEW agent per schema (less flexible) OR
 *   using the schema at agent construction time
 * - Python can call `structured_output()` with different models on same agent
 * - TS uses agent-level config, not per-call schema specification
 * - Python has `structured_output_async()` for async; TS is async by default
 * - Both handle nested models well
 * - Python Optional[int] = None maps to z.number().optional() in Zod
 */

import { Agent, BedrockModel, StructuredOutputException } from '@strands-agents/sdk'
import { z } from 'zod'

async function basicExample(): Promise<void> {
  console.log('\n--- Basic Example ---')

  const PersonInfo = z.object({
    name: z.string().describe('Name of the person'),
    age: z.number().describe('Age of the person'),
    occupation: z.string().describe('Occupation of the person'),
  })

  const agent = new Agent({
    structuredOutputSchema: PersonInfo,
    printer: false,
  })

  const result = await agent.invoke('John Smith is a 30-year-old software engineer')

  const person = result.structuredOutput as z.infer<typeof PersonInfo>
  console.log(`Name: ${person.name}`)
  console.log(`Age: ${person.age}`)
  console.log(`Job: ${person.occupation}`)
}

async function conversationHistoryExample(): Promise<void> {
  console.log('\n--- Conversation History Example ---')

  // Build up conversation context first (no structured output)
  const chatAgent = new Agent({ printer: false })
  console.log('Building conversation context...')
  await chatAgent.invoke('What do you know about Paris, France?')
  await chatAgent.invoke('Tell me about the weather there in spring.')

  // Now extract structured data from context
  // NOTE: TS SDK requires creating a NEW agent with structuredOutputSchema
  // You can't call structured_output() on an existing agent with conversation history
  // This is a significant DX gap vs Python
  const CityInfo = z.object({
    city: z.string(),
    country: z.string(),
    population: z.number().optional(),
    climate: z.string(),
  })

  const extractAgent = new Agent({
    structuredOutputSchema: CityInfo,
    printer: false,
  })

  console.log('Extracting structured information...')
  const result = await extractAgent.invoke(
    'Extract structured information about Paris, France. Climate is mild in spring.'
  )

  const city = result.structuredOutput as z.infer<typeof CityInfo>
  console.log(`City: ${city.city}`)
  console.log(`Country: ${city.country}`)
  console.log(`Population: ${city.population ?? 'N/A'}`)
  console.log(`Climate: ${city.climate}`)
}

async function complexNestedModelExample(): Promise<void> {
  console.log('\n--- Complex Nested Model Example ---')

  const Address = z.object({
    street: z.string(),
    city: z.string(),
    country: z.string(),
    postal_code: z.string().optional(),
  })

  const Contact = z.object({
    email: z.string().optional(),
    phone: z.string().optional(),
  })

  const Person = z.object({
    name: z.string().describe('Full name of the person'),
    age: z.number().describe('Age in years'),
    address: Address.describe('Home address'),
    contacts: z.array(Contact).describe('Contact methods'),
    skills: z.array(z.string()).describe('Professional skills'),
  })

  const agent = new Agent({
    structuredOutputSchema: Person,
    printer: false,
  })

  const result = await agent.invoke(
    'Extract info: Jane Doe, a systems admin, 28, lives at 123 Main St, New York, USA. Email: jane@example.com'
  )

  const person = result.structuredOutput as z.infer<typeof Person>
  console.log(`Name: ${person.name}`)
  console.log(`Age: ${person.age}`)
  console.log(`Street: ${person.address.street}`)
  console.log(`City: ${person.address.city}`)
  console.log(`Country: ${person.address.country}`)
  if (person.contacts.length > 0) {
    console.log(`Email: ${person.contacts[0]?.email ?? 'N/A'}`)
  }
  console.log(`Skills: ${person.skills.join(', ')}`)
}

async function errorHandlingExample(): Promise<void> {
  console.log('\n--- Error Handling Example ---')

  const StrictSchema = z.object({
    name: z.string(),
    age: z.number().int().min(0).max(150),
  })

  const agent = new Agent({
    structuredOutputSchema: StrictSchema,
    printer: false,
  })

  try {
    const result = await agent.invoke('John Smith is 30 years old')
    const data = result.structuredOutput as z.infer<typeof StrictSchema>
    console.log(`Parsed: ${data.name}, age ${data.age}`)
  } catch (error) {
    if (error instanceof StructuredOutputException) {
      console.error('Validation failed:', error.message)
    } else {
      throw error
    }
  }
}

async function main(): Promise<void> {
  console.log('Structured Output Examples (TypeScript)\n')

  await basicExample()
  await conversationHistoryExample()
  await complexNestedModelExample()
  await errorHandlingExample()

  console.log('\nExamples completed.')
}

await main().catch(console.error)
