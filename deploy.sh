#!/bin/bash
# AMSS Deployment Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_NAME="amss-monitor"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"

echo "🚀 Deploying Adaptive Model Switching System (AMSS)"
echo "=================================================="

# Make scripts executable
chmod +x "$SCRIPT_DIR/model-switcher.js"
chmod +x "$SCRIPT_DIR/monitor.js"

# Create systemd service file
echo "📝 Creating systemd service..."
sudo tee $SERVICE_FILE > /dev/null << EOF
[Unit]
Description=AMSS Monitor - Adaptive Model Switching System
After=network.target clawdbot-gateway.service
Wants=clawdbot-gateway.service

[Service]
Type=simple
User=$USER
WorkingDirectory=$SCRIPT_DIR
ExecStart=/usr/bin/node $SCRIPT_DIR/monitor.js start
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

# Environment
Environment="NODE_ENV=production"
Environment="HOME=$HOME"

[Install]
WantedBy=multi-user.target
EOF

# Create command-line interface
echo "🔧 Installing AMSS CLI..."
sudo tee /usr/local/bin/amss > /dev/null << 'EOF'
#!/bin/bash
AMSS_DIR="/home/ubuntu/clawd/amss"

case "$1" in
    start)
        sudo systemctl start amss-monitor
        echo "✅ AMSS Monitor started"
        ;;
    stop)
        sudo systemctl stop amss-monitor
        echo "🛑 AMSS Monitor stopped"
        ;;
    restart)
        sudo systemctl restart amss-monitor
        echo "🔄 AMSS Monitor restarted"
        ;;
    status)
        sudo systemctl status amss-monitor --no-pager
        ;;
    enable)
        sudo systemctl enable amss-monitor
        echo "✅ AMSS Monitor enabled at boot"
        ;;
    disable)
        sudo systemctl disable amss-monitor
        echo "🚫 AMSS Monitor disabled at boot"
        ;;
    logs)
        sudo journalctl -u amss-monitor -f
        ;;
    stats)
        node "$AMSS_DIR/model-switcher.js" stats
        ;;
    process)
        shift
        node "$AMSS_DIR/model-switcher.js" process "$@"
        ;;
    complete)
        node "$AMSS_DIR/model-switcher.js" complete
        ;;
    reasoning)
        shift
        if [ "$1" = "on" ]; then
            clawdbot sessions send --label main --message "/reasoning on"
            echo "✅ Reasoning mode enabled"
        elif [ "$1" = "off" ]; then
            clawdbot sessions send --label main --message "/reasoning off"
            echo "🚫 Reasoning mode disabled"
        elif [ "$1" = "status" ]; then
            clawdbot sessions send --label main --message "/status" | grep -i reasoning
        else
            echo "Usage: amss reasoning [on|off|status]"
        fi
        ;;
    test)
        echo "Testing AMSS with sample messages..."
        echo ""
        echo "📊 Current state:"
        node "$AMSS_DIR/model-switcher.js" stats | jq '{currentModel, currentReasoning}'
        echo ""
        echo "1. Testing programming task (Model: Opus, Reasoning: ON)..."
        node "$AMSS_DIR/model-switcher.js" process "Can you help me debug this JavaScript function?"
        echo ""
        echo "2. Testing creative writing (Model: Sonnet, Reasoning: OFF)..."
        node "$AMSS_DIR/model-switcher.js" process "Write a short story about a robot"
        echo ""
        echo "3. Testing simple Q&A (Model: Haiku, Reasoning: OFF)..."
        node "$AMSS_DIR/model-switcher.js" process "What is the capital of France?"
        echo ""
        echo "4. Testing task completion (Return to defaults)..."
        node "$AMSS_DIR/model-switcher.js" process "Thanks, that's perfect!"
        ;;
    config)
        if [ -f "$AMSS_DIR/task-rules.json" ]; then
            ${EDITOR:-nano} "$AMSS_DIR/task-rules.json"
        else
            echo "Task rules file not found"
        fi
        ;;
    *)
        echo "Adaptive Model Switching System (AMSS)"
        echo ""
        echo "Usage: amss [command]"
        echo ""
        echo "Commands:"
        echo "  start     - Start the AMSS monitor"
        echo "  stop      - Stop the AMSS monitor"
        echo "  restart   - Restart the AMSS monitor"
        echo "  status    - Show monitor status"
        echo "  enable    - Enable monitor at boot"
        echo "  disable   - Disable monitor at boot"
        echo "  logs      - View monitor logs (live)"
        echo "  stats     - Show usage statistics"
        echo "  process   - Manually process a message"
        echo "  complete  - Complete current task"
        echo "  reasoning - Control reasoning mode (on/off/status)"
        echo "  test      - Run test scenarios"
        echo "  config    - Edit task classification rules"
        ;;
esac
EOF

sudo chmod +x /usr/local/bin/amss

# Reload systemd
echo "🔄 Reloading systemd..."
sudo systemctl daemon-reload

# Create default task rules if not exists
if [ ! -f "$SCRIPT_DIR/task-rules.json" ]; then
    echo "📋 Creating default task rules..."
    cat > "$SCRIPT_DIR/task-rules.json" << 'EOF'
{
  "programming": {
    "keywords": ["code", "program", "script", "function", "class", "develop", "bug", "debug", "implement", "coding", "api", "database", "algorithm", "compile", "syntax"],
    "model": "high",
    "priority": 1
  },
  "creative": {
    "keywords": ["write", "story", "poem", "creative", "imagine", "fiction", "narrative", "draft", "content", "blog", "article", "essay"],
    "model": "medium",
    "priority": 2
  },
  "research": {
    "keywords": ["research", "analyze", "investigate", "study", "examine", "review", "evaluate", "compare", "assess", "explore"],
    "model": "medium",
    "priority": 2
  },
  "simple_qa": {
    "keywords": ["what is", "how do", "when did", "where can", "who was", "explain", "define", "tell me about"],
    "model": "low",
    "priority": 3
  },
  "planning": {
    "keywords": ["plan", "strategy", "organize", "outline", "roadmap", "schedule", "steps", "project", "timeline", "workflow"],
    "model": "high",
    "priority": 1
  },
  "math": {
    "keywords": ["calculate", "solve", "equation", "formula", "math", "mathematics", "compute", "derivative", "integral", "algebra"],
    "model": "high",
    "priority": 1
  },
  "translation": {
    "keywords": ["translate", "translation", "convert to", "in spanish", "in french", "in german", "in chinese"],
    "model": "low",
    "priority": 3
  }
}
EOF
fi

echo ""
echo "✅ AMSS deployment complete!"
echo ""
echo "Next steps:"
echo "1. Start the monitor: amss start"
echo "2. Enable at boot: amss enable"
echo "3. View logs: amss logs"
echo "4. Check stats: amss stats"
echo ""
echo "The system will now automatically switch models based on task complexity."