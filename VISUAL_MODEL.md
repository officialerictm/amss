# AMSS Visual Model

## System Flow Diagram

```
┌─────────────────┐
│   User Input    │
│  "Debug this    │
│   Python code"  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     ┌──────────────────┐
│ AMSS Monitor    │────▶│ Task Rules JSON  │
│ (monitor.js)    │     │ - Programming    │
│                 │     │ - Creative       │
│ Watches transcr │     │ - Research       │
└────────┬────────┘     └──────────────────┘
         │
         ▼
┌─────────────────┐
│ Classification  │
│ Engine          │
│                 │
│ Detects: "debug"│
│ Type: "program" │
└────────┬────────┘
         │
         ▼
    ╔═══════════╗
    ║ Decision  ║
    ╠═══════════╣
    ║ Model:    ║
    ║ OPUS      ║
    ║           ║
    ║ Reasoning:║
    ║ ON        ║
    ╚═════╤═════╝
          │
          ├─────────────┐
          ▼             ▼
┌──────────────┐  ┌──────────────┐
│ Update Config │  │ Notification │
│ clawdbot      │  │ "Switched to │
│ config patch  │  │  Opus for    │
└──────┬───────┘  │  debugging"  │
       │          └──────────────┘
       ▼
┌──────────────┐
│ Task Executes│
│ with Opus +  │
│ Reasoning    │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Completion   │
│ Detection    │
│ "Thanks!"    │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Return to    │
│ Default      │
│ (Sonnet)     │
└──────────────┘
```

## Cost Optimization Model

```
                           TRADITIONAL APPROACH
┌────────────────────────────────────────────────────────────┐
│                                                            │
│  ALL TASKS ──────▶ OPUS ($$$$$) ──────▶ HIGH COST        │
│                                                            │
└────────────────────────────────────────────────────────────┘

                              AMSS APPROACH
┌────────────────────────────────────────────────────────────┐
│                                                            │
│  Complex Tasks ──▶ OPUS ($$$$$) ────┐                     │
│                                      │                     │
│  Medium Tasks ───▶ SONNET ($$) ─────┼──▶ 60-80% SAVINGS  │
│                                      │                     │
│  Simple Tasks ───▶ HAIKU ($) ───────┘                     │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

## Task Classification Matrix

```
┌─────────────────┬─────────────┬──────────────┬─────────────┐
│   Task Type     │    Model    │  Reasoning   │  Cost Index │
├─────────────────┼─────────────┼──────────────┼─────────────┤
│ Programming     │    OPUS     │      ON      │     100     │
│ Architecture    │    OPUS     │      ON      │     100     │
│ Complex Analysis│    OPUS     │      ON      │     100     │
├─────────────────┼─────────────┼──────────────┼─────────────┤
│ Writing         │   SONNET    │     OFF      │      25     │
│ Research        │   SONNET    │      ON      │      35     │
│ Planning        │   SONNET    │      ON      │      35     │
├─────────────────┼─────────────┼──────────────┼─────────────┤
│ Q&A             │    HAIKU    │     OFF      │       8     │
│ Translation     │    HAIKU    │     OFF      │       8     │
│ Summaries       │    HAIKU    │     OFF      │       8     │
└─────────────────┴─────────────┴──────────────┴─────────────┘
```

## State Machine

```
        ┌─────────────┐
        │   DEFAULT   │
        │  (Sonnet)   │
        └──────┬──────┘
               │
               ▼
        ┌─────────────┐
        │   MONITOR   │◀────────────┐
        │   ACTIVE    │             │
        └──────┬──────┘             │
               │                    │
     ┌─────────┴──────────┐         │
     ▼                    ▼         │
┌─────────┐         ┌──────────┐    │
│ CLASSIFY │         │ NO MATCH │────┘
└────┬────┘         └──────────┘
     │
     ├────────────┬────────────┐
     ▼            ▼            ▼
┌─────────┐  ┌─────────┐  ┌─────────┐
│  HIGH   │  │ MEDIUM  │  │   LOW   │
│  TIER   │  │  TIER   │  │  TIER   │
└────┬────┘  └────┬────┘  └────┬────┘
     │            │            │
     └────────────┴────────────┘
                  │
                  ▼
           ┌─────────────┐
           │   EXECUTE   │
           │    TASK     │
           └──────┬──────┘
                  │
                  ▼
           ┌─────────────┐
           │  COMPLETE   │
           │  DETECTED   │
           └──────┬──────┘
                  │
                  ▼
           ┌─────────────┐
           │  RETURN TO  │
           │   DEFAULT   │
           └─────────────┘
```

## Component Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     CLAWDBOT CORE                       │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│  │   Sessions  │  │   Config    │  │    APIs     │   │
│  └──────▲──────┘  └──────▲──────┘  └──────▲──────┘   │
│         │                │                 │           │
└─────────┼────────────────┼─────────────────┼───────────┘
          │                │                 │
┌─────────┼────────────────┼─────────────────┼───────────┐
│         │                │                 │           │
│         │          AMSS LAYER              │           │
│         │                │                 │           │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐   │
│  │  Monitor    │  │  Switcher   │  │   Stats     │   │
│  │  Service    │  │   Engine    │  │  Tracker    │   │
│  └─────────────┘  └─────────────┘  └─────────────┘   │
│                                                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│  │ Task Rules  │  │   CLI       │  │  Learning   │   │
│  │   (JSON)    │  │ Interface   │  │   System    │   │
│  └─────────────┘  └─────────────┘  └─────────────┘   │
│                                                        │
└────────────────────────────────────────────────────────┘
```

## Token Flow Economics

```
BEFORE AMSS:
═══════════════════════════════════════════════════════════
Day 1: Simple Q&A     [████████████████████] 5,000 tokens @ Opus = $0.15
Day 2: Code Debug     [████████████████████] 20,000 tokens @ Opus = $0.60
Day 3: Translation    [████████████████████] 3,000 tokens @ Opus = $0.09
Day 4: Blog Post      [████████████████████] 10,000 tokens @ Opus = $0.30
Day 5: Research       [████████████████████] 15,000 tokens @ Opus = $0.45
                                              TOTAL: $1.59

WITH AMSS:
═══════════════════════════════════════════════════════════
Day 1: Simple Q&A     [██] 5,000 tokens @ Haiku = $0.0125
Day 2: Code Debug     [████████████████████] 20,000 tokens @ Opus = $0.60
Day 3: Translation    [██] 3,000 tokens @ Haiku = $0.0075
Day 4: Blog Post      [█████] 10,000 tokens @ Sonnet = $0.075
Day 5: Research       [███████] 15,000 tokens @ Sonnet = $0.1125
                                              TOTAL: $0.81
                                              SAVED: $0.78 (49%)
```

## Real-Time Decision Flow

```
Message: "Can you help me debug this Python script?"
           │
           ▼
┌─────────────────────┐
│ Keyword Detection   │
│ Found: "debug"      │
│ Match: programming  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Rule Lookup         │
│ programming = {     │
│   model: "high",    │
│   reasoning: true   │
│ }                   │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Model Mapping       │
│ high = OPUS         │
│ reasoning = ON      │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Execute Switch      │
│ - Update config     │
│ - Notify user       │
│ - Log statistics    │
└─────────────────────┘
```

## Dashboard View (Conceptual)

```
╔═══════════════════════════════════════════════════════════╗
║                    AMSS DASHBOARD                         ║
╠═══════════════════════════════════════════════════════════╣
║                                                           ║
║  Current Model: OPUS          Reasoning: ON              ║
║  Current Task:  Programming   Started: 2 min ago         ║
║                                                           ║
║  ┌─────────────────────────────────────────────────┐    ║
║  │              MODEL DISTRIBUTION                  │    ║
║  │                                                  │    ║
║  │  OPUS    ████████░░░░░░░░  35%                 │    ║
║  │  SONNET  ████████████░░░░  50%                 │    ║
║  │  HAIKU   ███░░░░░░░░░░░░  15%                 │    ║
║  └─────────────────────────────────────────────────┘    ║
║                                                           ║
║  Today's Savings: $4.82        Month to Date: $127.43   ║
║                                                           ║
║  Recent Switches:                                         ║
║  • 11:00 - Default → Opus (Programming)                  ║
║  • 10:45 - Haiku → Sonnet (Research)                    ║
║  • 10:30 - Sonnet → Haiku (Simple Q&A)                  ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
```

## Integration Points

```
                    ┌─────────────┐
                    │    USER     │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │  CLAWDBOT   │
                    └──────┬──────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
┌───────────────┐ ┌───────────────┐ ┌───────────────┐
│  Transcript   │ │    Config     │ │    Stats      │
│    Files      │ │     API       │ │    Files      │
└───────┬───────┘ └───────┬───────┘ └───────┬───────┘
        │                  │                  │
        ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────┐
│                      AMSS                           │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐            │
│  │ Monitor │  │Classifier│  │ Stats   │            │
│  └─────────┘  └─────────┘  └─────────┘            │
└─────────────────────────────────────────────────────┘
```

## Summary Visual

```
           AMSS: RIGHT MODEL, RIGHT TIME, RIGHT COST
                           
     Complex ────────▶ 🧠 OPUS ────────▶ Best Quality
                           
     Medium  ────────▶ ⚡ SONNET ──────▶ Good Balance
                           
     Simple  ────────▶ 💨 HAIKU ───────▶ Fast & Cheap
```