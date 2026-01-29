# AMSS Integration Guide

## Enhanced Adaptive Model Switching System

The AMSS has been enhanced to handle both model tier switching and reasoning mode control. Here's how it works:

### Key Features

1. **Model Switching**: Automatically switches between Claude Opus/Sonnet/Haiku based on task complexity
2. **Reasoning Control**: Enables/disables reasoning mode based on task type
3. **Combined Optimization**: Optimizes both API costs and processing time

### Task Configuration

Each task type in `task-rules.json` now includes:
- `model`: Which Claude tier to use (high/medium/low)
- `reasoning`: Whether to enable reasoning mode (true/false)

Example:
```json
{
  "programming": {
    "keywords": ["code", "debug", "function"],
    "model": "high",
    "reasoning": true
  },
  "creative": {
    "keywords": ["write", "story", "poem"],
    "model": "medium", 
    "reasoning": false
  }
}
```

### Reasoning Strategy

**Reasoning Enabled For:**
- Programming & debugging (step-by-step problem solving)
- Planning & architecture (complex decision trees)
- Mathematical problems (showing work)
- Research & analysis (methodical evaluation)

**Reasoning Disabled For:**
- Creative writing (flows better without overthinking)
- Simple Q&A (unnecessary overhead)
- Translations (straightforward task)
- Casual conversation (natural flow)

### Manual Control

You can override AMSS at any time:
- `/model opus` - Switch to Opus
- `/model sonnet` - Switch to Sonnet  
- `/model haiku` - Switch to Haiku
- `/reasoning on` - Enable reasoning
- `/reasoning off` - Disable reasoning

### Implementation Notes

For now, model switching works best through manual commands (`/model`) rather than automatic config patches. The reasoning control is implemented and tested.

To use AMSS effectively:
1. Configure your task rules in `task-rules.json`
2. Monitor which tasks trigger which models/reasoning
3. Adjust keywords and preferences as needed

### Future Improvements

- Automatic model switching via session overrides
- Machine learning for task classification
- Context-aware switching
- Budget limits and alerts