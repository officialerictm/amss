#!/bin/bash
# AMSS Learning System Update Script

AMSS_DIR="/home/ubuntu/clawd/amss"

echo "🔄 Updating AMSS with Learning System"
echo "===================================="

# Create feedback directory
mkdir -p "$AMSS_DIR/feedback"

# Install required package
echo "📦 Installing natural language processing package..."
cd "$AMSS_DIR" && npm install natural

# Make scripts executable
chmod +x "$AMSS_DIR/feedback-collector.js"
chmod +x "$AMSS_DIR/feedback-prompt.js" 
chmod +x "$AMSS_DIR/message-listener.js"
chmod +x "$AMSS_DIR/reaction-handler.js"

# Install the learning CLI
echo "🔧 Installing amss-learn command..."
sudo cp "$AMSS_DIR/amss-learn" /usr/local/bin/
sudo chmod +x /usr/local/bin/amss-learn

# Update the main CLI
echo "🔄 Updating amss command..."
sudo cp "$AMSS_DIR/amss-cli" /usr/local/bin/amss
sudo chmod +x /usr/local/bin/amss

# Create initial feedback database
echo "📊 Creating initial feedback database..."
node "$AMSS_DIR/feedback-collector.js" record "Help me debug this function" "programming" correct
node "$AMSS_DIR/feedback-collector.js" record "Write a poem about nature" "creative" correct
node "$AMSS_DIR/feedback-collector.js" record "What is the capital of France?" "simple_qa" correct

echo ""
echo "✅ AMSS Learning System successfully installed!"
echo ""
echo "Available commands:"
echo "  amss learn feedback <correct|incorrect> \"message\" [correct-type]"
echo "  amss learn analyze"
echo "  amss learn report"
echo "  amss learn apply"
echo "  amss learn auto"
echo ""
echo "For more details, see $AMSS_DIR/LEARNING.md"