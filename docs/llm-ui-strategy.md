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

## Summary

- LLMs are good at understanding intent and structuring data
- LLMs are bad at generating bug-free UI code
- Play to strengths: LLM selects + configures, components render
- Streaming events enables progressive, low-latency UX
- Pre-built components ensure quality, accessibility, consistency
