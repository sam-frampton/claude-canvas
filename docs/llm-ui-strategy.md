# LLM-Powered UI Strategy: Events Over Generation

A pattern for building LLM-powered interfaces that minimizes token cost, reduces latency, and eliminates rendering bugs.

## Core Principle

**LLMs emit typed data events. Pre-built components render them.**

```
LLM → Structured Events (JSON) → UI Component Registry → Rendered Interface
```

The LLM never generates UI code. It acts as an intelligent dispatcher that:
1. Interprets user intent
2. Selects the appropriate component type
3. Emits minimal structured data

## Why This Matters

| Approach | Tokens | Latency | Reliability |
|----------|--------|---------|-------------|
| LLM generates JSX/HTML | 500-2000+ | High | Error-prone |
| LLM emits typed events | 50-200 | Low | Deterministic |

**10x fewer tokens = faster responses + lower cost**

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        LLM Layer                            │
│  - Intent detection                                         │
│  - Data gathering                                           │
│  - Event emission                                           │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼ Typed Events (JSON)
┌─────────────────────────────────────────────────────────────┐
│                     Transport Layer                         │
│  - WebSocket / SSE / Tool calls                             │
│  - Event validation                                         │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Component Registry                       │
│  { calendar: Calendar, chart: Chart, document: Document }   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Pre-built Components                      │
│  - Tested, styled, accessible                               │
│  - Handle all rendering logic                               │
│  - Emit user interactions back                              │
└─────────────────────────────────────────────────────────────┘
```

## Event Schema Design

Keep events minimal and typed:

```typescript
interface UIEvent {
  type: string;       // Component to render
  action: string;     // show | update | close
  id: string;         // Instance identifier
  data: unknown;      // Component-specific payload
}

// Examples
{ type: "calendar", action: "show", id: "cal-1", data: { events: [...] } }
{ type: "chart", action: "update", id: "chart-1", data: { series: [...] } }
{ type: "form", action: "show", id: "form-1", data: { fields: [...] } }
```

## Streaming Benefits

Progressive rendering reduces perceived latency:

```
Without streaming:
  User asks → LLM thinks (2s) → Full response → Render UI
  Total perceived wait: 2+ seconds

With streaming:
  User asks → LLM emits first event (200ms) → UI appears
           → LLM emits updates → UI updates progressively
  Perceived wait: 200ms
```

## Bidirectional Communication

User interactions flow back as events:

```
User clicks calendar slot
  → { type: "user_action", source: "calendar", data: { selected: "2024-01-15T10:00" } }
  → LLM receives selection
  → LLM responds or emits next UI event
```

## Component Library Strategy

Build a registry of reusable components:

| Component | Use Case | LLM Provides |
|-----------|----------|--------------|
| Calendar | Scheduling, availability | Events, highlighted slots |
| Chart | Data visualization | Series data, labels |
| Document | Text display/editing | Content, highlights, cursor |
| Form | Data collection | Field definitions, validation |
| Table | Structured data | Rows, columns, sorting |
| Map | Location-based | Markers, routes, bounds |

## Implementation Checklist

1. **Define event schema** — Type all events, validate at runtime
2. **Build component registry** — Map event types to React components
3. **Set up transport** — SSE for server→client, fetch/WebSocket for client→server
4. **Handle state** — Track active components by ID, support updates/close
5. **Design interactions** — Define how user actions flow back to LLM

## Anti-Patterns to Avoid

- **LLM generating markup** — Tokens wasted, bugs introduced
- **Untyped events** — Runtime errors, hard to debug
- **Monolithic components** — Hard to extend, poor reuse
- **Polling for updates** — Use streaming instead
- **Coupling LLM logic to UI** — Keep separation clean

## Example: Calendar Flow

```
User: "Find me a meeting time with Alice next week"

1. LLM interprets intent → meeting scheduling
2. LLM gathers data → fetches both calendars
3. LLM emits event:
   {
     type: "calendar",
     action: "show",
     id: "meeting-picker",
     data: {
       view: "week",
       calendars: [userCal, aliceCal],
       mode: "select-slot"
     }
   }
4. React renders Calendar component with overlay view
5. User clicks available slot
6. Client sends: { type: "slot_selected", data: { time: "..." } }
7. LLM confirms booking, emits close event
```

## Token Cost Comparison

**Generating a calendar UI:**
```jsx
// ~800 tokens for LLM to generate
<div className="grid grid-cols-7 gap-1 p-4">
  <div className="text-center font-semibold">Mon</div>
  <div className="text-center font-semibold">Tue</div>
  {/* ... 200+ more lines */}
</div>
```

**Emitting a calendar event:**
```json
// ~60 tokens
{"type":"calendar","action":"show","id":"c1","data":{"view":"week","events":[...]}}
```

**Result: 13x fewer tokens**

## Intent Classification Strategies

Handling multiple or ambiguous intents is the hardest part of this architecture.

### Two Levels of Intent

**Level 1: Goal Intents** — What the user wants to accomplish
```
plan | analyze | transact | create | review | communicate
```

**Level 2: Component Intents** — Which UI to render
```
calendar | chart | document | form | table | map
```

Goal intents are **stable across products**. Component intents are **specific to your UI library**.

```
┌─────────────────────────────────────────────────────────────┐
│                     Goal Intent Layer                       │
│  plan | analyze | transact | create | review | communicate  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼ Maps to
┌─────────────────────────────────────────────────────────────┐
│                  Component Intent Layer                     │
│  calendar | chart | document | form | table | map           │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼ Renders
┌─────────────────────────────────────────────────────────────┐
│                    UI Components                            │
└─────────────────────────────────────────────────────────────┘
```

### Goal Intent Taxonomy

| Goal | Description | Typical Components | Example |
|------|-------------|-------------------|---------|
| **plan** | Schedule, organize, sequence | calendar, timeline, workflow | "Plan my week" |
| **analyze** | Understand data, find insights | chart, table, dashboard | "Analyze sales trends" |
| **transact** | Complete an action, purchase | form, confirmation, receipt | "Book this flight" |
| **create** | Produce new content | document, editor, canvas | "Draft an email" |
| **review** | Evaluate, compare options | table, diff, comparison | "Compare these plans" |
| **communicate** | Send, share, notify | document, preview, contacts | "Send meeting invite" |

### Goal → Component Mapping

```typescript
interface GoalMapping {
  goal: GoalIntent;
  primaryComponent: ComponentIntent;
  supportingComponents: ComponentIntent[];
  workflow?: WorkflowStep[];
}

const GOAL_MAPPINGS: Record<GoalIntent, GoalMapping> = {
  plan: {
    goal: "plan",
    primaryComponent: "calendar",
    supportingComponents: ["timeline", "checklist"],
    workflow: [
      { step: "gather-constraints", component: "form" },
      { step: "show-options", component: "calendar" },
      { step: "confirm", component: "summary" }
    ]
  },

  analyze: {
    goal: "analyze",
    primaryComponent: "chart",
    supportingComponents: ["table", "filters"],
    workflow: [
      { step: "select-data", component: "table" },
      { step: "visualize", component: "chart" },
      { step: "insights", component: "document" }
    ]
  },

  transact: {
    goal: "transact",
    primaryComponent: "form",
    supportingComponents: ["summary", "confirmation"],
    workflow: [
      { step: "select", component: "table" },
      { step: "configure", component: "form" },
      { step: "review", component: "summary" },
      { step: "confirm", component: "confirmation" }
    ]
  },

  create: {
    goal: "create",
    primaryComponent: "document",
    supportingComponents: ["toolbar", "preview"],
  },

  review: {
    goal: "review",
    primaryComponent: "comparison",
    supportingComponents: ["table", "diff"],
  },

  communicate: {
    goal: "communicate",
    primaryComponent: "document",
    supportingComponents: ["contacts", "preview"],
    workflow: [
      { step: "compose", component: "document" },
      { step: "preview", component: "preview" },
      { step: "send", component: "confirmation" }
    ]
  }
};
```

### Why Goal Intents Are Better

| Aspect | Component Intents | Goal Intents |
|--------|------------------|--------------|
| **Stability** | Coupled to UI | Stable across products |
| **Reusability** | Per-product | Cross-product patterns |
| **User mental model** | "Show me a chart" | "Help me understand sales" |
| **Flexibility** | Rigid 1:1 mapping | Can adapt components per context |
| **Multi-step flows** | Manual orchestration | Built-in workflow |

### Example: Same Goal, Different Products

```
Goal: "transact" (book/purchase/reserve)

Product: Flight Booking
  → form: passenger details
  → table: flight options
  → seatmap: seat selection
  → confirmation: receipt

Product: Restaurant Reservation
  → calendar: date picker
  → table: available times
  → form: party size, preferences
  → confirmation: booking details

Product: E-commerce
  → table: cart items
  → form: shipping/payment
  → summary: order review
  → confirmation: order placed
```

Same goal intent, completely different component composition.

### Hybrid Classification

LLM outputs both levels:

```typescript
interface IntentClassification {
  // Level 1: What does the user want to accomplish?
  goal: {
    type: "plan" | "analyze" | "transact" | "create" | "review" | "communicate";
    confidence: number;
    context: string;  // e.g., "scheduling a meeting"
  };

  // Level 2: What components should we show?
  components: {
    primary: ComponentIntent;
    secondary: ComponentIntent[];
    layout: "single" | "split" | "workflow";
  };

  // Workflow if multi-step
  workflow?: {
    steps: WorkflowStep[];
    currentStep: number;
  };
}

// Example output for "Help me book a flight to Denver"
{
  goal: {
    type: "transact",
    confidence: 0.95,
    context: "flight booking"
  },
  components: {
    primary: "flight-search",
    secondary: ["seatmap", "form"],
    layout: "workflow"
  },
  workflow: {
    steps: [
      { id: "search", component: "flight-search", status: "active" },
      { id: "select", component: "flight-list", status: "pending" },
      { id: "seats", component: "seatmap", status: "pending" },
      { id: "confirm", component: "confirmation", status: "pending" }
    ],
    currentStep: 0
  }
}
```

### Goal-Aware Prompt Engineering

```typescript
const GOAL_CLASSIFICATION_PROMPT = `
Classify the user's request into a goal and components.

Goals (pick one):
- plan: scheduling, organizing, sequencing future actions
- analyze: understanding data, finding patterns, insights
- transact: completing an action, booking, purchasing
- create: producing new content, drafting, composing
- review: evaluating, comparing options, assessing
- communicate: sending, sharing, notifying others

For the detected goal:
1. Identify the primary component needed
2. List supporting components
3. Determine if this is a single view or multi-step workflow
4. If workflow, define the steps in order

Output JSON matching the IntentClassification schema.
`;
```

### The Problem

```
User: "Show me my calendar and help me draft an email to reschedule the 2pm meeting"

Intents detected:
  1. calendar:display — show the calendar
  2. document:edit — draft an email
  3. calendar:meeting-picker — reschedule (implied)
```

Which UI do you show? In what order? How do you chain them?

### Strategy 1: Intent Hierarchy (Primary + Secondary)

Structure the LLM's output to declare intent priority:

```typescript
interface IntentAnalysis {
  primary: Intent;           // Main user goal
  secondary: Intent[];       // Supporting actions
  sequence: "parallel" | "sequential";
}

// LLM outputs:
{
  primary: { type: "document", scenario: "edit", reason: "user wants to draft email" },
  secondary: [
    { type: "calendar", scenario: "display", reason: "reference for meeting time" }
  ],
  sequence: "parallel"  // Show both side-by-side
}
```

**UI Response**: Split view with document editor (primary, larger) + calendar (secondary, sidebar).

### Strategy 2: Decompose into Steps

For sequential intents, create a workflow:

```typescript
interface Workflow {
  steps: WorkflowStep[];
  currentStep: number;
}

interface WorkflowStep {
  intent: Intent;
  requiredInput: string[];   // What this step needs
  providesOutput: string[];  // What this step produces
}

// "Help me reschedule the 2pm meeting with Alice"
{
  steps: [
    { intent: "calendar:display", provides: ["meeting_details"] },
    { intent: "calendar:meeting-picker", requires: ["meeting_details"], provides: ["new_time"] },
    { intent: "document:edit", requires: ["new_time"], provides: ["email_draft"] }
  ]
}
```

**UI Response**: Step-through wizard, each step's output feeds the next.

### Strategy 3: Confidence Thresholds + Clarification

When intents are ambiguous, ask:

```typescript
interface IntentWithConfidence {
  intent: Intent;
  confidence: number;  // 0-1
}

// LLM analysis
{
  intents: [
    { intent: "calendar:meeting-picker", confidence: 0.7 },
    { intent: "calendar:display", confidence: 0.6 }
  ],
  needsClarification: true,
  clarificationPrompt: "Do you want to view your calendar or pick a new meeting time?"
}
```

**Rule**: If top intent confidence < 0.8, or gap between top two < 0.2, clarify first.

### Strategy 4: Compound Components

Build components that handle common intent combinations:

```typescript
const COMPOUND_COMPONENTS = {
  "calendar+document": MeetingRescheduler,  // Calendar + email draft
  "chart+table": DataExplorer,              // Visualization + raw data
  "form+document": FormWithPreview,         // Input + live preview
};

// Event can request compound view
{
  type: "compound",
  components: ["calendar", "document"],
  layout: "split-horizontal",
  data: { calendar: {...}, document: {...} }
}
```

### Strategy 5: Context-Aware Defaults

Use conversation history to disambiguate:

```typescript
interface ConversationContext {
  recentIntents: Intent[];        // Last 3-5 intents
  activeComponents: string[];     // Currently visible UIs
  userPreferences: Preferences;   // Learned patterns
}

// If user has been working on emails, bias toward document intents
// If calendar is already open, bias toward calendar actions
```

### Decision Matrix

| Situation | Strategy | Example |
|-----------|----------|---------|
| Single clear intent | Direct emit | "Show my calendar" → calendar:display |
| Multiple independent intents | Parallel layout | "Show calendar and sales chart" → split view |
| Sequential dependent intents | Workflow steps | "Find time, then send invite" → step wizard |
| Ambiguous intent | Clarify first | "Help with the meeting" → ask which meeting |
| Common combinations | Compound component | "Reschedule meeting" → MeetingRescheduler |

### Implementation: Intent Classifier

```typescript
interface ClassifiedIntent {
  intents: IntentWithConfidence[];
  relationship: "single" | "parallel" | "sequential" | "ambiguous";
  suggestedLayout: LayoutType;
  clarificationNeeded: boolean;
  clarificationPrompt?: string;
}

// Prompt engineering for the LLM:
const INTENT_CLASSIFICATION_PROMPT = `
Analyze the user's request and classify intents.

Available components: calendar, document, chart, form, table, map

For each intent, provide:
- component: which UI component
- scenario: interaction mode (display, edit, select, etc.)
- confidence: 0-1 how certain
- reason: why you classified this way

If multiple intents:
- relationship: are they parallel (show together) or sequential (one then another)?
- dependencies: does one intent need output from another?

If confidence < 0.8 or ambiguous, set clarificationNeeded: true
`;
```

### Anti-Pattern: Intent Explosion

Don't over-classify. These are the SAME intent:

```
❌ "Show calendar" → calendar:display
❌ "Display my calendar" → calendar:display
❌ "Let me see the calendar" → calendar:display
❌ "Open calendar view" → calendar:display

✅ All map to: { type: "calendar", scenario: "display" }
```

Keep intent taxonomy small and stable. ~10-20 distinct intents max.

## Implementation with Claude Code SDK

When using the Claude Code SDK (or Anthropic API with tool use), define classification as a **tool** that Claude calls to emit UI events.

### Tool-Based Classification

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

// Define the UI emission tool
const tools: Anthropic.Tool[] = [
  {
    name: "emit_ui",
    description: "Emit a UI event to display a component to the user",
    input_schema: {
      type: "object",
      properties: {
        goal: {
          type: "string",
          enum: ["plan", "analyze", "transact", "create", "review", "communicate"],
          description: "The user's high-level goal"
        },
        component: {
          type: "string",
          enum: ["calendar", "chart", "document", "form", "table", "map", "confirmation"],
          description: "Primary UI component to render"
        },
        action: {
          type: "string",
          enum: ["show", "update", "close"],
          description: "Action to perform"
        },
        data: {
          type: "object",
          description: "Component-specific configuration and data"
        },
        workflow: {
          type: "object",
          properties: {
            steps: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  component: { type: "string" },
                  status: { type: "string", enum: ["pending", "active", "complete"] }
                }
              }
            },
            currentStep: { type: "number" }
          },
          description: "Optional workflow for multi-step interactions"
        }
      },
      required: ["goal", "component", "action", "data"]
    }
  }
];
```

### Conversation Loop with UI Events

```typescript
interface UIEvent {
  goal: string;
  component: string;
  action: string;
  data: unknown;
  workflow?: { steps: WorkflowStep[]; currentStep: number };
}

async function chat(userMessage: string): Promise<{ text: string; uiEvents: UIEvent[] }> {
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: `You are an assistant that helps users accomplish tasks.
When the user wants to interact with data or complete an action,
use the emit_ui tool to display appropriate UI components.

Goals:
- plan: scheduling, organizing, sequencing
- analyze: understanding data, insights
- transact: completing actions, booking
- create: producing content
- review: evaluating, comparing
- communicate: sending, sharing`,
    tools,
    messages: [{ role: "user", content: userMessage }]
  });

  const uiEvents: UIEvent[] = [];
  let textResponse = "";

  for (const block of response.content) {
    if (block.type === "text") {
      textResponse += block.text;
    } else if (block.type === "tool_use" && block.name === "emit_ui") {
      uiEvents.push(block.input as UIEvent);
    }
  }

  return { text: textResponse, uiEvents };
}
```

### Streaming UI Events

For progressive rendering, use streaming:

```typescript
async function* chatStream(userMessage: string): AsyncGenerator<UIEvent | string> {
  const stream = await client.messages.stream({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    tools,
    messages: [{ role: "user", content: userMessage }]
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta") {
      if (event.delta.type === "text_delta") {
        yield event.delta.text;  // Stream text to chat
      }
    } else if (event.type === "content_block_stop") {
      // Check if completed block was a tool use
      const block = stream.currentMessage?.content[event.index];
      if (block?.type === "tool_use" && block.name === "emit_ui") {
        yield block.input as UIEvent;  // Emit UI event
      }
    }
  }
}

// React integration
function ChatWithUI() {
  const [events, setEvents] = useState<UIEvent[]>([]);

  async function handleMessage(msg: string) {
    for await (const item of chatStream(msg)) {
      if (typeof item === "string") {
        // Append to chat
      } else {
        // UI event - render component
        setEvents(prev => [...prev, item]);
      }
    }
  }
}
```

### Handling User Interactions

When user interacts with a UI component, send result back:

```typescript
async function handleUIInteraction(
  componentId: string,
  action: string,
  data: unknown
): Promise<void> {
  // Continue conversation with tool result
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    tools,
    messages: [
      { role: "user", content: originalMessage },
      { role: "assistant", content: previousResponse.content },
      {
        role: "user",
        content: [{
          type: "tool_result",
          tool_use_id: componentId,
          content: JSON.stringify({ action, data })
        }]
      }
    ]
  });

  // Process next response (may emit more UI events)
}
```

### Complete Flow Example

```typescript
// User: "Help me schedule a meeting with Alice next week"

// 1. Claude calls emit_ui tool:
{
  goal: "plan",
  component: "calendar",
  action: "show",
  data: {
    view: "week",
    startDate: "2026-01-12",
    mode: "select-slot",
    participants: ["alice@example.com"],
    duration: 30
  },
  workflow: {
    steps: [
      { id: "pick-time", component: "calendar", status: "active" },
      { id: "confirm", component: "confirmation", status: "pending" }
    ],
    currentStep: 0
  }
}

// 2. React renders Calendar component

// 3. User clicks slot → sends back:
{
  action: "slot_selected",
  data: { start: "2026-01-14T10:00", end: "2026-01-14T10:30" }
}

// 4. Claude receives, emits next UI event:
{
  goal: "plan",
  component: "confirmation",
  action: "show",
  data: {
    title: "Meeting with Alice",
    time: "Wednesday, Jan 14 at 10:00 AM",
    duration: "30 minutes",
    actions: ["confirm", "edit", "cancel"]
  },
  workflow: {
    steps: [
      { id: "pick-time", component: "calendar", status: "complete" },
      { id: "confirm", component: "confirmation", status: "active" }
    ],
    currentStep: 1
  }
}
```

### Benefits of Tool-Based Approach

| Aspect | Benefit |
|--------|---------|
| **Schema validation** | SDK enforces correct event structure |
| **Type safety** | TypeScript types from schema |
| **Streaming** | Events emit as soon as tool call completes |
| **Agentic loops** | Natural tool_result → next action flow |
| **Observability** | Tool calls logged, debuggable |

### Multi-Tool Pattern

For complex UIs, define multiple specialized tools:

```typescript
const tools: Anthropic.Tool[] = [
  {
    name: "show_calendar",
    description: "Display a calendar for scheduling",
    input_schema: { /* calendar-specific schema */ }
  },
  {
    name: "show_chart",
    description: "Display a data visualization",
    input_schema: { /* chart-specific schema */ }
  },
  {
    name: "show_form",
    description: "Display a form for user input",
    input_schema: { /* form-specific schema */ }
  },
  {
    name: "start_workflow",
    description: "Begin a multi-step workflow",
    input_schema: { /* workflow schema */ }
  }
];
```

Claude naturally picks the right tool based on intent — no explicit classification needed.

## Summary

- LLMs are good at understanding intent and structuring data
- LLMs are bad at generating bug-free UI code
- Play to strengths: LLM selects + configures, components render
- Streaming events enables progressive, low-latency UX
- Pre-built components ensure quality, accessibility, consistency
- Multi-intent requires explicit strategies: hierarchy, decomposition, clarification, or compound components
