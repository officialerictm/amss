# Adaptive Model Switching System (AMSS)

An intelligent system for Clawdbot that automatically switches between Claude model tiers based on task complexity, optimizing both cost and performance.

## Overview

AMSS monitors your conversations with Clawdbot and automatically:
- Detects task complexity from message content
- Switches to the appropriate Claude model tier
- Enables/disables reasoning mode based on task type
- Returns to default model and reasoning state when tasks complete
- Tracks usage statistics and cost savings

## Model Tiers

- **High Complexity** → Claude Opus (programming, planning, complex analysis)
- **Medium Complexity** → Claude Sonnet (creative writing, research, general tasks)
- **Low Complexity** → Claude Haiku (simple Q&A, translations, basic queries)

## Reasoning Mode

AMSS also manages reasoning mode based on task type:

### Reasoning Enabled For:
- Programming & debugging (step-by-step problem solving)
- Planning & architecture (complex decision trees)
- Mathematical problems (showing work)
- Research & analysis (methodical evaluation)

### Reasoning Disabled For:
- Creative writing (flows better without)
- Simple Q&A (unnecessary overhead)
- Translations (straightforward task)
- Casual conversation (natural flow)

## Installation

```bash
# Deploy AMSS
./deploy.sh

# Start the monitor
amss start

# Enable at boot (optional)
amss enable
```

## Usage

### Command Line Interface

```bash
# Core commands
amss start      # Start the monitor
amss stop       # Stop the monitor
amss status     # Check monitor status
amss logs       # View live logs

# Management
amss stats      # View usage statistics
amss config     # Edit task classification rules
amss test       # Run test scenarios

# Manual control
amss process "message"  # Manually process a message
amss complete          # Complete current task
```

### Automatic Operation

Once started, AMSS runs in the background and:
1. Monitors your Clawdbot conversations
2. Detects task types from keywords and patterns
3. Switches models automatically
4. Notifies you of model changes
5. Returns to default model after task completion

### Task Detection

Tasks are detected through keyword matching. Default categories:
- **Programming**: code, debug, function, api, algorithm
- **Creative**: write, story, poem, narrative, content
- **Research**: analyze, investigate, study, examine
- **Planning**: plan, strategy, organize, roadmap
- **Simple Q&A**: what is, how do, when did, explain
- **Math**: calculate, solve, equation, formula
- **Translation**: translate, in spanish/french/german

### Direct Model Control

You can always override AMSS with direct requests:
- "Switch to Opus" - Use highest tier
- "Switch to Sonnet" - Use medium tier  
- "Switch to Haiku" - Use lowest tier

### Task Completion

AMSS detects task completion through phrases like:
- "Thank you" / "Thanks"
- "That's it" / "That's all"
- "Perfect" / "Great"
- "Good job" / "Well done"

## Configuration

Edit task rules: `amss config` or edit `task-rules.json` directly.

Example rule structure:
```json
{
  "task_name": {
    "keywords": ["keyword1", "keyword2"],
    "model": "high|medium|low",
    "reasoning": true|false,
    "priority": 1-3
  }
}
```

The `reasoning` field controls whether reasoning mode is enabled for that task type.

## Statistics

View usage stats with `amss stats`:
- Total model switches
- Task history
- Model usage counts
- Estimated cost savings

## Monitoring

The monitor logs all activity to systemd journal:
```bash
# View logs
amss logs

# Or directly with journalctl
sudo journalctl -u amss-monitor -f
```

## Architecture

1. **model-switcher.js** - Core logic for task classification and model switching
2. **monitor.js** - Background service that watches conversation transcripts
3. **task-rules.json** - Configurable task detection rules
4. **amss** - CLI interface for management
5. **amss-monitor.service** - Systemd service for automatic startup

## Cost Optimization

AMSS estimates cost savings by:
- Tracking model usage per task
- Calculating token-based costs
- Comparing against what would have been spent
- Showing savings in statistics

## Troubleshooting

### Monitor not detecting tasks
- Check logs: `amss logs`
- Verify Clawdbot is running
- Test manually: `amss process "your message"`

### Model not switching
- Check current model: `clawdbot status`
- Verify permissions: Monitor needs access to config
- Try manual switch: `clawdbot config patch`

### Task not completing
- Use explicit completion phrases
- Manually complete: `amss complete`
- Check if already on default model

## Contributing

To improve AMSS:
1. Add new task categories to `task-rules.json`
2. Submit keyword suggestions
3. Report edge cases or bugs
4. Share cost saving statistics

## Future Enhancements

Planned improvements:
- [ ] Machine learning for task classification
- [ ] Per-user model preferences
- [ ] Context-aware switching
- [ ] Budget limits and alerts
- [ ] Performance metrics per model
- [ ] Integration with Clawdbot hooks

## License

Part of Clawdbot - see main project license.