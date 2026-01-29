# AMSS Architecture Principles

## Core Philosophy

AMSS (Adaptive Model Switching System) is built on the principle that **not all AI tasks require the same level of computational power**. By dynamically matching model capability to task complexity, we achieve optimal cost-performance balance without sacrificing quality.

## Architectural Principles

### 1. **Task-Aware Intelligence**
- The system understands that different tasks have fundamentally different computational requirements
- A simple weather query doesn't need the same model tier as complex code debugging
- Task classification drives all downstream decisions

### 2. **Economic Efficiency**
- Every token costs money, and costs vary dramatically between model tiers
- Opus costs ~13x more than Haiku per token
- Using Opus for simple tasks is like using a Formula 1 car for grocery shopping
- The architecture prioritizes cost savings without compromising output quality

### 3. **Transparent Operation**
- Model switches are visible to users through notifications
- Statistics and cost savings are tracked and reportable
- No "black box" decisions - all classification rules are inspectable

### 4. **Non-Invasive Integration**
- AMSS operates as a layer above Clawdbot, not embedded within it
- Uses existing Clawdbot APIs and config mechanisms
- Can be disabled without affecting core Clawdbot functionality
- Zero modification to Clawdbot core required

### 5. **Graceful Degradation**
- If AMSS fails, Clawdbot continues with its default model
- No conversation interruption from AMSS errors
- Monitor service can restart without affecting active sessions

### 6. **User Override Priority**
- Explicit user requests always override automatic decisions
- "Switch to Opus" bypasses all classification logic
- Manual model selection is respected until task completion

## System Components

### Classification Engine (`model-switcher.js`)
**Purpose**: Analyze messages and determine appropriate model tier

**Key Decisions**:
- Keyword-based classification for speed and transparency
- JSON configuration for easy customization
- Priority system for handling keyword conflicts
- Separate reasoning mode decisions from model tier decisions

### Monitor Service (`monitor.js`)
**Purpose**: Watch conversation streams and trigger model switches

**Key Decisions**:
- Run as systemd service for reliability
- Use file-based IPC (FIFO) for low overhead
- Poll-based watching to minimize resource usage
- Process both user and assistant messages for context

### Task Rules (`task-rules.json`)
**Purpose**: Define what constitutes each task type

**Key Decisions**:
- Human-readable JSON format
- Keywords as primary classification method
- Reasoning mode specified per task type
- Priority levels for conflict resolution

### Statistics Tracker (`amss-stats.json`)
**Purpose**: Track usage patterns and cost savings

**Key Decisions**:
- Persistent JSON storage for simplicity
- Real-time cost calculations
- Historical task tracking
- Model usage distribution

## Information Flow

```
User Message
    ↓
Monitor Service (watching transcripts)
    ↓
Classification Engine (analyze content)
    ↓
Task Detection (match against rules)
    ↓
Model Decision (high/medium/low)
    ↓
Config Update (via Clawdbot API)
    ↓
Notification (inform user)
    ↓
Task Execution (with selected model)
    ↓
Completion Detection
    ↓
Return to Default
```

## Key Architectural Decisions

### 1. **File-Based Communication**
- **Choice**: FIFO files for IPC
- **Why**: Simple, reliable, no network overhead
- **Alternative considered**: Direct API calls (too tight coupling)

### 2. **Keyword Classification**
- **Choice**: Simple keyword matching
- **Why**: Transparent, fast, easily customizable
- **Alternative considered**: ML classification (too opaque, needs training)

### 3. **Systemd Service**
- **Choice**: Run as system service
- **Why**: Automatic restart, proper logging, boot integration
- **Alternative considered**: User-space daemon (less reliable)

### 4. **JSON Configuration**
- **Choice**: Plain JSON for rules
- **Why**: Human readable, git-friendly, no database needed
- **Alternative considered**: SQLite (overkill for simple rules)

### 5. **Model + Reasoning Control**
- **Choice**: Control both model tier AND reasoning mode
- **Why**: Some tasks benefit from reasoning, others are hindered by it
- **Alternative considered**: Model-only switching (missed optimization)

## Security Considerations

1. **Permission Isolation**: Runs as ubuntu user, not root
2. **Config Protection**: Only modifies specific config keys
3. **No Data Storage**: Doesn't store conversation content
4. **Audit Trail**: All switches logged to systemd journal

## Performance Characteristics

- **Latency**: <100ms classification time
- **Memory**: ~50MB resident memory
- **CPU**: Negligible (<1% average)
- **Storage**: Minimal (stats + rules < 1MB)

## Extensibility Points

1. **Custom Task Rules**: Add new task types via JSON
2. **Webhook Integration**: Can notify external systems
3. **Learning System**: Feedback mechanism for improving classification
4. **Budget Controls**: Can add spending limits
5. **Model Expansion**: Ready for new model tiers

## Future-Proof Design

The architecture anticipates:
- New Claude model tiers (easy to add)
- Different pricing models (configurable)
- Multi-user scenarios (per-user preferences)
- Advanced classification (ML ready but not required)
- Integration with other AI providers (abstracted decisions)

## Conclusion

AMSS architecture embodies the principle of **appropriate complexity** - using the right tool for the job. By making intelligent, transparent decisions about model selection, it delivers the same quality output at a fraction of the cost, while remaining simple enough to understand, modify, and extend.