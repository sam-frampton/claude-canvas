# Event-Driven Streaming Architecture

## Current Approach (Terminal/Ink)
```
Claude → Bash CLI → Pre-built Ink components → Terminal
```

## Proposed Approach (React Web UI)
```
Claude → Stream Events → WebSocket/SSE → React UI → Browser
```

## Core Concept

Instead of Claude generating UI, Claude emits **typed events**. The React frontend has pre-built components that react to these events.

```
┌─────────────────┐     Events (JSON)      ┌─────────────────┐
│                 │ ───────────────────►   │                 │
│  Claude Code    │  { type: "calendar",   │   React App     │
│                 │    action: "show",     │                 │
│                 │    data: {...} }       │  Pre-built UI   │
└─────────────────┘                        └─────────────────┘
```

## Event Schema

```typescript
// Base event structure
interface ClaudeUIEvent {
  type: "calendar" | "document" | "flight" | "chart" | "form";
  action: "show" | "update" | "close" | "highlight";
  id: string;
  data: unknown;
}

// Specific event types
interface CalendarEvent extends ClaudeUIEvent {
  type: "calendar";
  data: {
    view: "week" | "month" | "day";
    events: CalendarItem[];
    selectedDate?: string;
    highlightSlots?: TimeSlot[];
  };
}

interface DocumentEvent extends ClaudeUIEvent {
  type: "document";
  data: {
    content: string;
    format: "markdown" | "code" | "email";
    highlights?: { start: number; end: number; color: string }[];
    cursor?: { line: number; column: number };
  };
}

interface ChartEvent extends ClaudeUIEvent {
  type: "chart";
  data: {
    chartType: "bar" | "line" | "pie" | "scatter";
    series: { name: string; data: number[] }[];
    labels: string[];
  };
}
```

## React Component Registry

```tsx
// components/canvas-registry.tsx
import { Calendar } from "./Calendar";
import { Document } from "./Document";
import { FlightBooking } from "./FlightBooking";
import { Chart } from "./Chart";

const CANVAS_COMPONENTS = {
  calendar: Calendar,
  document: Document,
  flight: FlightBooking,
  chart: Chart,
} as const;

export function CanvasRenderer({ event }: { event: ClaudeUIEvent }) {
  const Component = CANVAS_COMPONENTS[event.type];
  if (!Component) return null;

  return <Component key={event.id} {...event.data} />;
}
```

## Streaming Connection

```tsx
// hooks/use-claude-events.ts
import { useEffect, useState } from "react";

interface CanvasState {
  [id: string]: ClaudeUIEvent;
}

export function useClaudeEvents(sessionId: string) {
  const [canvases, setCanvases] = useState<CanvasState>({});

  useEffect(() => {
    const eventSource = new EventSource(`/api/claude/${sessionId}/events`);

    eventSource.onmessage = (e) => {
      const event: ClaudeUIEvent = JSON.parse(e.data);

      setCanvases((prev) => {
        if (event.action === "close") {
          const { [event.id]: _, ...rest } = prev;
          return rest;
        }
        return { ...prev, [event.id]: event };
      });
    };

    return () => eventSource.close();
  }, [sessionId]);

  return canvases;
}
```

## Main App Layout

```tsx
// App.tsx
function App() {
  const canvases = useClaudeEvents(sessionId);

  return (
    <div className="flex h-screen">
      {/* Chat panel */}
      <div className="w-1/2 border-r">
        <ChatInterface />
      </div>

      {/* Canvas panel - renders based on streamed events */}
      <div className="w-1/2 p-4 space-y-4">
        {Object.values(canvases).map((event) => (
          <CanvasRenderer key={event.id} event={event} />
        ))}
      </div>
    </div>
  );
}
```

## How Claude Emits Events

Claude would use a custom tool or structured output:

```typescript
// Option 1: Custom MCP Tool
{
  name: "show_canvas",
  parameters: {
    type: "calendar",
    action: "show",
    data: { events: [...], view: "week" }
  }
}

// Option 2: Structured output in response
// Claude's response includes JSON blocks that get parsed
```

## Benefits of This Approach

| Aspect | Event-Driven | vs Current (CLI) |
|--------|--------------|------------------|
| **Latency** | Instant UI updates | Spawns new process |
| **Streaming** | Progressive rendering | All-or-nothing |
| **Platform** | Web browser | Terminal only |
| **Interactivity** | Rich web interactions | Terminal mouse/keyboard |
| **State sync** | Real-time updates | IPC polling |

## Example Flow

```
User: "Show me my calendar for next week and highlight free slots"

Claude thinks: Need to show calendar with availability

Claude emits:
{
  "type": "calendar",
  "action": "show",
  "id": "cal-123",
  "data": {
    "view": "week",
    "startDate": "2026-01-12",
    "events": [
      { "title": "Team Standup", "start": "2026-01-12T09:00", "end": "2026-01-12T09:30" },
      { "title": "1:1 with Alice", "start": "2026-01-13T14:00", "end": "2026-01-13T14:30" }
    ],
    "highlightSlots": [
      { "start": "2026-01-12T10:00", "end": "2026-01-12T12:00", "color": "green" },
      { "start": "2026-01-14T09:00", "end": "2026-01-14T17:00", "color": "green" }
    ]
  }
}

React UI: Receives event → Calendar component renders → Shows week with highlights
```

## Incremental Updates

The real power is **streaming updates**:

```
Claude: "Let me build this chart for you..."

Event 1: { type: "chart", action: "show", data: { series: [], labels: [] } }
  → Empty chart shell appears

Event 2: { type: "chart", action: "update", data: { series: [{ name: "Sales", data: [10, 20] }] } }
  → First series animates in

Event 3: { type: "chart", action: "update", data: { series: [..., { name: "Costs", data: [5, 15] }] } }
  → Second series animates in
```

## User Interactions Flow Back

```tsx
// Calendar component with selection
function Calendar({ events, onSlotSelect }) {
  const sendToClaude = useClaudeCallback();

  const handleSlotClick = (slot: TimeSlot) => {
    // Send user selection back to Claude
    sendToClaude({
      type: "user_selection",
      canvas: "calendar",
      data: { selectedSlot: slot }
    });
  };

  return <WeekView events={events} onSlotClick={handleSlotClick} />;
}
```

## Summary

The key insight: **Claude becomes an event emitter, not a UI generator**.

- Events are typed, validated, predictable
- React components are pre-built, tested, beautiful
- Streaming enables progressive/animated rendering
- Bidirectional: user interactions flow back as events
