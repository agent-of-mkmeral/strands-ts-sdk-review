/**
 * # Multimodal Example (TypeScript Port)
 *
 * Port of: docs/examples/python/multimodal.py
 *
 * The Python version uses generate_image and image_reader tools from strands_tools.
 *
 * ## How to Run
 * ```bash
 * npx tsx examples/09-multimodal/src/index.ts
 * ```
 *
 * ## DevX Notes - CANNOT BE PORTED
 * - Python has `generate_image` and `image_reader` from strands_tools
 * - TS SDK has NO equivalent multimodal tools (no image generation, no image reading)
 * - TS SDK DOES support multimodal messages (ImageBlock, VideoBlock, DocumentBlock)
 *   but only for sending TO the model, not for generation
 * - This example demonstrates what IS possible: sending images to the model
 * - For full multimodal generation, you'd need external tools (DALL-E API, etc.)
 */

import { Agent, BedrockModel, ImageBlock, DocumentBlock } from '@strands-agents/sdk'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

async function imageAnalysisDemo(): Promise<void> {
  console.log('--- Image Analysis (sending image to model) ---\n')
  console.log('NOTE: TS SDK can analyze images but cannot generate them.\n')

  // Create a simple test image (1x1 red pixel PNG)
  // In a real app, you'd read an actual image file
  const testImagePath = '/tmp/test_image.png'

  // Minimal valid PNG (1x1 red pixel)
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
    'base64'
  )
  writeFileSync(testImagePath, pngBytes)

  const model = new BedrockModel({ maxTokens: 2048 })

  const agent = new Agent({
    model,
    printer: false,
    systemPrompt: 'You are an image analysis assistant. Describe images in detail.',
  })

  // Send image to the model using ImageBlock
  const imageData = readFileSync(testImagePath)
  const result = await agent.invoke([
    { text: 'Describe this image in detail:' },
    {
      image: {
        format: 'png',
        source: { bytes: imageData },
      },
    },
  ])

  console.log('Analysis result:', result.stopReason)
}

async function documentAnalysisDemo(): Promise<void> {
  console.log('\n--- Document Analysis ---\n')

  // Create a test document
  const docPath = '/tmp/test_doc.txt'
  writeFileSync(docPath, 'The quick brown fox jumps over the lazy dog. This is a test document for analysis.')

  const model = new BedrockModel({ maxTokens: 2048 })

  const agent = new Agent({
    model,
    printer: false,
    systemPrompt: 'You are a document analysis assistant.',
  })

  const docBytes = readFileSync(docPath)
  const result = await agent.invoke([
    { text: 'Summarize this document:' },
    {
      document: {
        format: 'txt',
        name: 'test_document',
        source: { bytes: docBytes },
      },
    },
  ])

  console.log('Document analysis:', result.stopReason)
}

async function main(): Promise<void> {
  console.log('\n🎨 Multimodal Example (TypeScript)\n')
  console.log('⚠️  Python strands_tools has generate_image & image_reader')
  console.log('⚠️  TS SDK has NO equivalent tools for image generation')
  console.log('✅ TS SDK CAN send images/documents to models for analysis\n')

  await imageAnalysisDemo()
  await documentAnalysisDemo()

  console.log('\nMultimodal examples completed.')
}

await main().catch(console.error)
