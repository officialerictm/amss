#!/bin/bash
# Test AMSS reasoning mode switching

echo "🧪 Testing AMSS Reasoning Mode Switching"
echo "========================================"
echo ""

echo "📊 Current stats:"
amss stats | jq '{currentModel, currentReasoning, reasoningChanges}'
echo ""

echo "1️⃣ Testing programming task (should enable reasoning):"
echo "   Message: 'Help me debug this recursive function that's causing a stack overflow'"
node /home/ubuntu/clawd/amss/model-switcher.js process "Help me debug this recursive function that's causing a stack overflow"
echo ""

echo "2️⃣ Testing creative task (should disable reasoning):"
echo "   Message: 'Write a haiku about artificial intelligence'"
node /home/ubuntu/clawd/amss/model-switcher.js process "Write a haiku about artificial intelligence"
echo ""

echo "3️⃣ Testing simple Q&A (should disable reasoning):"
echo "   Message: 'What is the capital of France?'"
node /home/ubuntu/clawd/amss/model-switcher.js process "What is the capital of France?"
echo ""

echo "4️⃣ Testing math problem (should enable reasoning):"
echo "   Message: 'Solve this calculus problem: find the derivative of x^3 + 2x^2 - 5x + 7'"
node /home/ubuntu/clawd/amss/model-switcher.js process "Solve this calculus problem: find the derivative of x^3 + 2x^2 - 5x + 7"
echo ""

echo "5️⃣ Testing task completion (should return to defaults):"
echo "   Message: 'Thanks, that's perfect!'"
node /home/ubuntu/clawd/amss/model-switcher.js process "Thanks, that's perfect!"
echo ""

echo "📊 Final stats:"
amss stats | jq '{currentModel, currentReasoning, reasoningChanges}'