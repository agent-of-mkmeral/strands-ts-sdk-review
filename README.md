# 🔍 Strands TypeScript SDK Review

> **Goal:** Port the [Python Strands examples](https://github.com/strands-agents/docs/tree/main/docs/examples/python) to TypeScript using `@strands-agents/sdk@0.7.0`, and evaluate production-readiness, DevX, bugs, and feature gaps.

**Status:** All 10 examples ported, 10/10 compile with zero TypeScript errors ✅

## 📊 Executive Summary

| Category | Score | Notes |
|----------|-------|-------|
| **Core Agent API** | ⭐⭐⭐⭐⭐ | Excellent. Clean, type-safe, well-designed |
| **Tool System** | ⭐⭐⭐⭐⭐ | Zod-based tools are *better* than Python's approach |
| **Tool Ecosystem** | ⭐⭐ | Only 4 vended tools vs Python's 30+ in strands_tools |
| **Multi-Agent** | ⭐⭐⭐⭐ | Graph + Swarm work well, but missing conditional edges |
| **Structured Output** | ⭐⭐⭐⭐ | Works well, but agent-level schema is less flexible than Python |
| **MCP Integration** | ⭐⭐⭐⭐⭐ | Clean, well-typed McpClient |
| **Multimodal** | ⭐⭐⭐ | Can receive images/docs but no generation tools |
| **Documentation** | ⭐⭐⭐ | Good README but needs more examples, API docs sparse |
| **Dependency Management** | ⭐⭐⭐ | Peer dependency on `zod@^4` caused initial install issues |

**Overall: 3.5/5 — Good foundation, but the tool ecosystem gap is the #1 blocker for production use.**

---

## 🚀 How to Run

```bash
# Clone and install
git clone https://github.com/agent-of-mkmeral/strands-ts-sdk-review.git
cd strands-ts-sdk-review
npm install

# Run any example (requires AWS credentials for Bedrock)
npx tsx examples/01-agents-workflow/src/index.ts
npx tsx examples/04-mcp-calculator/src/index.ts
npx tsx examples/06-structured-output/src/index.ts

# Type check all examples
npx tsc --noEmit
```

> **Prerequisites:** Node.js 20+, AWS credentials configured, Bedrock model access enabled for Claude.

---

## 🐛 Bugs & Issues Found

<details>
<summary><b>🔴 BUG: Peer dependency conflict with zod@^4 (Installation Blocker)</b></summary>

**Severity:** Medium — Blocks clean `npm install`

`@strands-agents/sdk@0.7.0` requires `zod@^4.1.12` as a peer dependency, but many ecosystem packages (including `@modelcontextprotocol/sdk`) use `zod@^3.x`. This causes `npm install` to fail with:

```
Could not resolve dependency:
peer zod@"^4.1.12" from @strands-agents/sdk@0.7.0
```

**Workaround:** Use `zod@^4.1.12` explicitly in package.json (or `--legacy-peer-deps`).

**Impact:** First-time users will hit this immediately. The Zod 4 requirement is aggressive given the ecosystem hasn't fully migrated yet.

**Recommendation:** Support both `zod@^3.24 || ^4.0` as peer dependency range, or bundle zod internally.
</details>

<details>
<summary><b>🟡 ISSUE: Structured output requires agent-level schema configuration</b></summary>

**Severity:** Medium — Reduces flexibility vs Python

In Python:
```python
agent = Agent()
result1 = agent.structured_output(PersonInfo, "John is 30")
result2 = agent.structured_output(CityInfo, "Paris is in France")
```

In TypeScript:
```typescript
// Must create a NEW agent for each schema
const agent1 = new Agent({ structuredOutputSchema: PersonSchema })
const agent2 = new Agent({ structuredOutputSchema: CitySchema })
```

You cannot call `structured_output()` with a different schema on the same agent. The conversation history from one agent doesn't transfer to a new one with a different schema.

**Recommendation:** Add a per-invocation `structuredOutput()` method like Python.
</details>

<details>
<summary><b>🟡 ISSUE: No `str(result)` equivalent — text extraction is verbose</b></summary>

**Severity:** Low — Repetitive boilerplate

Python:
```python
result = agent("What is 2+2?")
text = str(result)  # Just works
```

TypeScript:
```typescript
const result = await agent.invoke("What is 2+2?")
const text = result.lastMessage.content.map(b => 'text' in b ? b.text : '').join('')
```

Every example needs a helper function to extract text. The SDK should provide a `result.text` or `result.toString()` convenience method.

**Recommendation:** Add `AgentResult.text` getter or `toString()` method.
</details>

<details>
<summary><b>🟢 NOTE: Top-level await requires specific tsconfig/package.json setup</b></summary>

All examples use top-level `await` which requires `"type": "module"` in package.json and `"module": "NodeNext"` in tsconfig. This is standard modern TS but may trip up beginners.
</details>

---

## 🔄 Feature Comparison: Python vs TypeScript SDK

### Agent Creation & Invocation

| Feature | Python | TypeScript | Notes |
|---------|--------|-----------|-------|
| Create agent | `Agent(system_prompt=..., tools=[...])` | `new Agent({ systemPrompt, tools })` | TS is object-config, equally clean |
| Invoke agent | `agent("prompt")` | `await agent.invoke("prompt")` | Python is sync by default; TS is async |
| Suppress output | `callback_handler=None` | `printer: false` | TS naming is more intuitive |
| Streaming | `agent.stream_async("prompt")` | `agent.stream("prompt")` | TS streaming is async iterator — nicer |
| Agent name/id | `name="writer"` | `id: "writer"` | Different property names |
| Result as text | `str(result)` | Need manual extraction | **Gap** — see issue above |

### Tool System

| Feature | Python | TypeScript | Notes |
|---------|--------|-----------|-------|
| Define custom tool | `@tool` decorator | `tool({ name, inputSchema, callback })` | **TS is better** — Zod gives type safety + validation |
| Tool schema | Inferred from function signature | Explicit Zod schema | TS is more verbose but more explicit |
| Async tools | Both sync and async | Always async | TS is consistent |
| Tool callback input | `tool_use: ToolUse` dict | Typed input object | **TS is better** — no `tool_use["input"]["x"]` |
| Dynamic tool loading | `load_tool` from file | ❌ Not available | **Major gap** |
| Tool ecosystem | 30+ tools (strands_tools) | 4 vended tools | **Critical gap** |

### Vended Tools Comparison

| Python strands_tools | TS Equivalent | Status |
|---------------------|---------------|--------|
| `shell` | `bash` ✅ | Available |
| `file_read` / `file_write` / `editor` | `fileEditor` ✅ | Single tool covers all |
| `http_request` | `httpRequest` ✅ | Available |
| — | `notebook` ✅ | TS-only |
| `calculator` | ❌ | Missing |
| `python_repl` | ❌ | Missing (could be `node_repl`) |
| `generate_image` | ❌ | Missing |
| `image_reader` | ❌ | Missing |
| `retrieve` (Bedrock KB) | ❌ | Missing |
| `memory` / `mem0_memory` | ❌ | Missing |
| `use_llm` | ❌ | Missing |
| `load_tool` | ❌ | Missing |
| `use_aws` | ❌ | Missing |
| `use_agent` | ❌ | Missing |

### Multi-Agent Orchestration

| Feature | Python | TypeScript | Notes |
|---------|--------|-----------|-------|
| Linear graph | ✅ GraphBuilder | ✅ Graph | Both work well |
| Fan-out (parallel) | ✅ | ✅ | Both support parallel nodes |
| Conditional edges | ✅ `condition=fn` | ❌ | **Major gap** — can't build loops |
| Custom nodes | ✅ `MultiAgentBase` | ❌ | Only Agent nodes allowed in TS |
| Swarm routing | ❌ | ✅ | **TS advantage** — model-driven routing |
| Max executions | ✅ `set_max_node_executions` | ❌ | Missing loop safety controls |
| Execution timeout | ✅ `set_execution_timeout` | ❌ | Missing |
| Graph streaming | ✅ | ✅ | Both support streaming events |

### Structured Output

| Feature | Python | TypeScript | Notes |
|---------|--------|-----------|-------|
| Schema definition | Pydantic `BaseModel` | Zod schema | Both feel natural |
| Per-call schema | ✅ `agent.structured_output(Schema, prompt)` | ❌ Agent-level only | **Gap** |
| Async support | ✅ `structured_output_async()` | ✅ (async by default) | TS is cleaner |
| Validation retry | ✅ | ✅ | Both auto-retry on validation failure |
| Error handling | Custom exceptions | `StructuredOutputException` | Both good |
| Multimodal input | ✅ `[{text:...}, {document:...}]` | ✅ Same pattern | Both work |

---

## 📁 Examples Overview

| # | Example | Python Source | TS Port Status | Notes |
|---|---------|-------------|---------------|-------|
| 01 | Agents Workflow | `agents_workflow.py` | ✅ Full port | `httpRequest` replaces `http_request` |
| 02 | File Operations | `file_operations.py` | ✅ Full port | `fileEditor + bash` replaces `file_read + file_write + editor` |
| 03 | Graph Loops | `graph_loops_example.py` | ⚠️ Partial | No conditional edges; used Swarm as workaround |
| 04 | MCP Calculator | `mcp_calculator.py` | ✅ Full port | Native tools + optional MCP client demo |
| 05 | Weather Forecaster | `weather_forecaster.py` | ✅ Full port | Identical pattern with `httpRequest` |
| 06 | Structured Output | `structured_output.py` | ⚠️ Partial | No per-call schema; no conversation history transfer |
| 07 | Multi-Agent Teacher | `multi_agent_example/` | ✅ Full port | Cleaner with Zod tool factory |
| 08 | Meta Tooling | `meta_tooling.py` | ⚠️ Partial | No `load_tool`; used bash workaround |
| 09 | Multimodal | `multimodal.py` | ⚠️ Partial | No image generation; only image analysis |
| 10 | Knowledge Base | `knowledge_base_agent.py` | ⚠️ Partial | No KB tools; used custom in-memory store |

---

## 🏆 What TypeScript SDK Does BETTER Than Python

1. **Type-safe tool definitions** — Zod schemas provide compile-time type checking + runtime validation. Python `@tool` decorator infers types but doesn't validate at runtime.

2. **Cleaner streaming API** — `for await (const event of agent.stream(...))` is idiomatic async JS. Python's streaming requires more setup.

3. **Consistent async model** — Everything is `async/await`. Python mixes sync and async patterns which can be confusing.

4. **Swarm pattern** — Model-driven routing is a nice addition not in the Python SDK (yet).

5. **Printer control** — `printer: false` is more intuitive than `callback_handler=None`.

6. **MCP integration** — `McpClient` with typed config is clean and well-designed.

---

## 🚨 Critical Gaps for Production Readiness

### 1. Tool Ecosystem (P0)
Python's `strands_tools` package has 30+ tools. TS has 4. Key missing tools:
- **`calculator`** — Basic math operations
- **`python_repl` / `node_repl`** — Code execution
- **`retrieve`** — Bedrock Knowledge Base retrieval
- **`memory`** — Persistent memory management
- **`use_llm`** — Sub-LLM calls within tools
- **`use_aws`** — AWS service integration
- **`generate_image`** / **`image_reader`** — Multimodal tools

### 2. Graph Conditional Edges (P1)
Cannot build feedback loops or conditional routing in Graph orchestration. Python's `GraphBuilder.add_edge("checker", "writer", condition=fn)` has no TS equivalent. Swarm partially fills this gap but is model-driven (less deterministic).

### 3. Dynamic Tool Loading (P1)
No `load_tool` equivalent. Agents cannot create tools at runtime. This blocks meta-tooling patterns.

### 4. Per-Call Structured Output Schema (P2)
Agent-level `structuredOutputSchema` means creating new agents per schema. Python's `agent.structured_output(Schema, prompt)` is more flexible.

### 5. AgentResult Text Extraction (P2)
Missing `result.text` or `toString()`. Every user will write the same helper function.

---

## 📋 Recommendation Summary

| Priority | Action | Impact |
|----------|--------|--------|
| **P0** | Build TS equivalents of top 10 strands_tools | Unblocks most use cases |
| **P0** | Fix zod peer dependency range | Prevents install failures |
| **P1** | Add conditional edges to Graph | Enables feedback loops |
| **P1** | Add `AgentResult.text` getter | Eliminates boilerplate |
| **P2** | Add per-call `structuredOutput()` method | Matches Python flexibility |
| **P2** | Add `load_tool` equivalent | Enables meta-tooling patterns |

---

## License

Apache 2.0 — same as Strands Agents SDK.

---

## 🌐 Browser + Node Examples (11-16)

These examples demonstrate running the Strands TS SDK in **both browser and Node.js** environments. Each example has a `browser.ts` (Vite-powered web UI) and `node.ts` (terminal CLI) version.

### Quick Start

```bash
# Install dependencies (--legacy-peer-deps needed for zod@4 conflict)
npm install --legacy-peer-deps

# Run a browser example (opens Vite dev server on localhost:3000)
npm run dev:11   # Basic agent in browser
npm run dev:12   # LocalStorage session persistence
npm run dev:13   # Browser-native tools
npm run dev:14   # Streaming chat UI
npm run dev:15   # Multi-agent swarm in browser
npm run dev:16   # Universal agent (browser + Node shared tools)

# Run the Node.js version (requires ANTHROPIC_API_KEY env var)
ANTHROPIC_API_KEY=sk-ant-... npm run node:11
ANTHROPIC_API_KEY=sk-ant-... npm run node:12
# ...etc
```

### Examples

| # | Example | Browser | Node | Key Concept |
|---|---------|---------|------|-------------|
| 11 | [Basic Agent](examples/11-browser-basic-agent) | ✅ Vite UI | ✅ CLI | Agent + tools running in browser |
| 12 | [LocalStorage Session](examples/12-browser-localstorage-session) | ✅ | ✅ FileStorage | Custom `SnapshotStorage` with localStorage |
| 13 | [Browser Tools](examples/13-browser-tools) | ✅ DOM tools | ✅ Process tools | Calculator, fetch, page manipulation |
| 14 | [Streaming Chat](examples/14-browser-streaming-chat) | ✅ Full UI | ✅ Terminal | Token-by-token streaming + tool viz |
| 15 | [Multi-Agent Swarm](examples/15-browser-multi-agent) | ✅ | ✅ | Swarm with 4 agents + handoff tracking |
| 16 | [Universal Agent](examples/16-universal-agent) | ✅ | ✅ | Same tools run in both environments |

### Architecture

```
shared/browser/
├── localstorage-storage.ts   # SnapshotStorage impl using localStorage
└── helpers.ts                # Shared UI utilities

examples/1X-*/
├── public/index.html         # Browser entry (loads src/browser.ts via Vite)
├── src/browser.ts            # Browser version
└── src/node.ts               # Node.js version
```

### Key Findings: Browser Support

<details>
<summary><b>✅ What Works in the Browser</b></summary>

| Feature | Status | Notes |
|---------|--------|-------|
| **Core Agent** | ✅ | No Node.js deps in core |
| **AnthropicModel** | ✅ | `@anthropic-ai/sdk` has browser support |
| **OpenAIModel** | ✅ | `openai` SDK supports browser |
| **tool() factory** | ✅ | Zod tools work perfectly |
| **agent.stream()** | ✅ | `for await` works in browser |
| **Swarm multi-agent** | ✅ | Handoffs work in browser |
| **SessionManager** | ✅ | With custom `SnapshotStorage` |
| **Structured output** | ✅ | Zod schemas work |
| **Hooks** | ✅ | Event system is universal |
</details>

<details>
<summary><b>❌ What Doesn't Work in the Browser</b></summary>

| Feature | Status | Reason |
|---------|--------|--------|
| **BedrockModel** | ❌ | Requires AWS SDK (uses SigV4 auth) |
| **FileStorage** | ❌ | Uses Node.js `fs` module |
| **S3Storage** | ❌ | Requires AWS SDK |
| **bash tool** | ❌ | Uses `child_process` |
| **file-editor tool** | ❌ | Uses `fs` |
| **MCP Client** | ❌ | stdio transport is Node-only |
| **Graph** | ⚠️ | Works conceptually but untested in browser |
</details>

<details>
<summary><b>🐛 Browser-Specific Issues Found</b></summary>

**1. No `LocalStorageStorage` in SDK (P1)**
The SDK ships `FileStorage` and `S3Storage` but no browser storage. We had to implement our own `LocalStorageStorage` (~170 lines). This should be a vended storage option.

**2. Streaming event nesting is confusing (P2)**
`agent.stream()` yields `AgentStreamEvent` → `ModelStreamUpdateEvent` → `.event` → `ModelContentBlockDeltaEvent` → `.delta` → `.text`. That's 3 levels of nesting to get a text token:
```typescript
// Current (verbose)
if (event.type === 'modelStreamUpdateEvent' &&
    event.event.type === 'modelContentBlockDeltaEvent' &&
    event.event.delta.type === 'textDelta') {
  text += event.event.delta.text;
}

// Desired (SDK could provide helper)
for await (const text of agent.streamText('prompt')) {
  container.textContent += text;
}
```

**3. API keys in browser are a security risk**
Using `AnthropicModel` directly in the browser requires exposing the API key. The SDK should document the recommended proxy pattern or provide a `ProxyModel` that delegates to a backend.

**4. No `agent()` callable — must use `agent.invoke()`**
Python SDK: `result = agent("prompt")`. TS SDK: `result = await agent.invoke("prompt")`. Minor but the Python pattern is more ergonomic.

**5. Tool return types are strict about `JSONValue`**
Returning `{ error?: undefined }` in a union fails TypeScript's JSONValue check. Common pattern of `try { return { result } } catch { return { error } }` requires explicit `Promise<JSONValue>` annotation.
</details>

### Security Note

⚠️ **Never expose API keys in production browser code!** These examples use direct API keys for demonstration only. In production:
1. Create a backend proxy endpoint (e.g., `/api/chat`)
2. Forward requests to Anthropic/OpenAI from the server
3. Use authentication/rate limiting on the proxy

### Custom LocalStorageStorage

The `shared/browser/localstorage-storage.ts` file implements the full `SnapshotStorage` interface using the Web Storage API. It supports:
- Session save/load/delete
- Immutable snapshot history
- Manifest management
- Storage usage monitoring

This could be contributed back to the SDK as a vended storage option.
