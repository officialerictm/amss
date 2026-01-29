# AMSS Reaction Feedback System

The AMSS Learning System now supports tap-back reactions as a quick way to provide feedback on task classifications.

## How to Use Reactions for Feedback

### Signal-Friendly Feedback Flow
1. **Step 1:** React to any message with a feedback emoji (👍, ❤️, 👎, etc.)
2. **Step 2 (for negative feedback):** The system will send a follow-up message asking for the correct task type
3. **Step 3:** React to the follow-up message with the appropriate task type emoji

### Reaction Guide

**Step 1: Rate the classification (with gradients)**

**Positive Feedback (Gradients):**
- 👍 = Good classification (medium confidence)
- ✅ = Correct classification (high confidence)
- ⭐ = Excellent classification (high confidence)
- ❤️ = Perfect classification (very high confidence)
- 🔥 = Outstanding classification (very high confidence)
- 🎯 = Perfect match (high confidence)
- 💯 = Absolutely correct (high confidence)

**Negative Feedback (Gradients):**
- 😕 = Somewhat off (low confidence)
- 👎 = Not quite right (medium confidence)
- ❓ = Questionable classification (low confidence)
- ❌ = Incorrect classification (high confidence)
- ❗ = Definitely wrong (high confidence)
- 🔄 = Needs reclassification (medium confidence)

**Step 2: If incorrect, specify the task type with one of these:**
- 💻 = Programming
- 🐛 = Debugging
- 🖋️ = Creative writing
- 🔍 = Research
- ❓ = Simple Q&A
- 📊 = Planning
- 🧮 = Math
- 🌐 = Translation
- 📝 = Analysis
- 💬 = Conversation

### Signal-Specific Interactions

This system is specifically designed for Signal's reaction limitations (one reaction per message):

1. **Positive Feedback**: Just react once with 👍, ❤️, ✅, etc. to the message
2. **Negative Feedback**: 
   - First, react with 👎, ❌, etc. to indicate incorrect classification
   - The system will send a follow-up message asking "What's the correct task type?"
   - React to this *follow-up message* with the task emoji (💻, 🖋️, etc.)
3. **Confirmation**: After each step, AMSS confirms what it learned

Example flow:
```
You: Help me write a poem about robots.
[AMSS internally classifies as "programming"]

You: [React with 👎 to this message]

AMSS: 📊 What's the correct task type for this message?

React with:
💻 Programming (code/functions/debugging)
🖋️ Creative (writing/stories/content)
🔍 Research (analysis/investigation)
❓ Simple Q&A (factual questions)
📊 Planning (strategies/organization)
🧮 Math (calculations/formulas)
🌐 Translation (languages/conversion)
📝 Analysis (data/evaluation)
💬 Conversation (chat/discussion)

You: [React with 🖋️ to this follow-up message]

AMSS: 📊 Feedback recorded: Classification corrected to "creative"
```

## Automatic Task Detection

AMSS tracks which messages contain task classifications and automatically associates your reactions with the right task. You don't need to remember which messages were which - just react to any message that contained a task you want to provide feedback on.

## Combining with Text Feedback

You can use reactions alongside text feedback methods:
- Reactions: Quick, immediate feedback
- Text commands: More detailed feedback with explanations
- Prompted responses: Structured feedback sessions

## Benefits of Reaction Feedback

- **Speed**: Provide feedback in 1-2 taps
- **Convenience**: No typing required
- **Mobile-friendly**: Perfect for on-the-go feedback
- **Unobtrusive**: Doesn't interrupt conversation flow

The reaction system will automatically track messages, process your feedback, and improve the classification system over time.