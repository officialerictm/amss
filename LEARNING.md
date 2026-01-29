# AMSS Learning System

The Adaptive Model Switching System now includes a machine learning component that helps it improve task classification over time through user feedback.

## Overview

The learning system uses a combination of active and passive feedback collection to:

1. Identify misclassified tasks
2. Discover new keywords for task types
3. Adjust keyword weights based on feedback
4. Remove keywords that lead to misclassifications
5. Gradually improve classification accuracy

## Usage Methods

### 1. Explicit Feedback Commands

```bash
# Record positive feedback
amss-learn feedback correct "Help me debug this recursive function"

# Record negative feedback with correction
amss-learn feedback incorrect "Write a short story" "creative"
```

### 2. Interactive Prompts

After task completion, the system will occasionally ask:

```
📊 AMSS Learning: Was the task "programming" correctly classified?
Reply with:
- "Yes" if correct
- "No, it was [task-type]" if incorrect
```

### 3. Passive Detection

The system listens for natural feedback patterns in conversation:

**Positive Feedback:**
- "That's correct"
- "Good job"
- "Well done"
- "Perfect"

**Negative Feedback:**
- "That's not programming"
- "This is creative writing, not programming"
- "Incorrect classification"

## Learning Commands

```bash
# View suggested improvements
amss-learn analyze

# Apply suggested keywords
amss-learn apply [threshold=2] [max-keywords=3]

# Remove negative keywords
amss-learn clean [threshold=-2]

# Generate learning report
amss-learn report

# Run full learning cycle
amss-learn auto
```

## Feedback Data Structure

The learning system stores:

1. **Feedback entries** - Messages with classification results and correctness
2. **Keyword statistics** - Tracking which keywords correlate with task types
3. **Misclassification patterns** - Common classification errors
4. **Learning metrics** - Accuracy, improvements, and suggestions

## How It Works

1. **Keyword Extraction**
   - Messages are tokenized and filtered for meaningful words
   - Common stop words are removed
   - Remaining keywords are scored based on feedback

2. **Statistical Scoring**
   - Keywords receive positive scores when they appear in correctly classified tasks
   - Keywords receive negative scores when they appear in incorrectly classified tasks
   - Keywords with high positive scores are candidates for addition
   - Keywords with high negative scores are candidates for removal

3. **Learning Cycle**
   - Collect feedback over time
   - Periodically analyze keyword performance
   - Apply new keywords when they reach threshold
   - Remove keywords that consistently lead to errors
   - Report on improvements and suggestions

## Automation

The learning system runs in three modes:

1. **Manual** - User explicitly provides feedback
2. **Prompted** - System asks for feedback after task completion
3. **Passive** - System detects natural feedback in conversation

To enable full automation:

```bash
# Start passive feedback detection
amss-learn passive

# Schedule automatic learning cycles (weekly)
crontab -e
# Add: 0 0 * * 0 /usr/local/bin/amss-learn auto
```

## Performance Monitoring

Track learning performance with:

```bash
amss-learn report
```

Sample output:
```
📊 AMSS Learning System Report
==============================

Classification Accuracy: 92.5% (37 correct, 3 incorrect out of 40)
Keywords Learned: 12

Top Misclassifications:
  • programming → debugging (2 times)
  • creative → simple_qa (1 times)

Suggested New Keywords (score ≥ 2):
  • debugging: exception, crash, stack
  • math: formula, polynomial, integrate

Last Updated: 2026-01-28T22:10:33.412Z
```

## Fine-Tuning

You can adjust learning sensitivity:

```bash
# Increase threshold for adding keywords (more conservative)
amss-learn apply 3

# Decrease threshold for removing keywords (more aggressive)
amss-learn clean -1
```

---

The learning system will gradually improve AMSS classification accuracy over time, adapting to your specific usage patterns and vocabulary.

For best results:
1. Provide feedback regularly
2. Run `amss-learn auto` monthly
3. Check `amss-learn report` to monitor progress