#!/bin/bash
# AMSS Learning System Test

echo "🧪 Testing AMSS Learning System"
echo "=============================="

echo "📝 1. Recording sample feedback..."
echo "   - Correctly classified programming task:"
amss-learn feedback correct "Help me debug this recursive function that's causing a stack overflow"
echo ""

echo "   - Incorrectly classified task:"
amss-learn feedback incorrect "Write a poem about a robot" "creative"
echo ""

echo "   - Another correct classification:"
amss-learn feedback correct "What's the capital of France?"
echo ""

echo "   - Another incorrect classification:"
amss-learn feedback incorrect "Calculate the derivative of x^2 + 3x - 5" "math"
echo ""

echo "🔍 2. Analyzing feedback..."
amss-learn analyze
echo ""

echo "📊 3. Generating learning report..."
amss-learn report
echo ""

echo "🔄 4. Applying learned keywords (simulation only, won't actually change rules)..."
echo "   The following keywords would be added to task rules:"
amss-learn analyze | jq -r 'to_entries[] | "   - " + .key + ": " + (.value | map(.keyword) | join(", "))'
echo ""

echo "✅ Learning system test complete!"
echo "Run 'amss-learn auto' to apply changes in production."