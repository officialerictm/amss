#!/usr/bin/env node
/**
 * AMSS Feedback Prompt
 * Prompts for feedback after task completion
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const FeedbackCollector = require('./feedback-collector');

class FeedbackPrompt {
    constructor() {
        this.collector = new FeedbackCollector();
        this.promptInterval = 5; // Prompt after every 5 tasks
        this.statsPath = path.join(__dirname, 'feedback', 'prompt-stats.json');
        this.stats = this.loadStats();
    }
    
    loadStats() {
        try {
            return JSON.parse(fs.readFileSync(this.statsPath, 'utf8'));
        } catch {
            return {
                taskCount: 0,
                promptCount: 0,
                responseCount: 0,
                lastPrompt: null
            };
        }
    }
    
    saveStats() {
        fs.writeFileSync(this.statsPath, JSON.stringify(this.stats, null, 2));
    }
    
    trackTaskCompletion(task) {
        this.stats.taskCount += 1;
        
        // Check if we should prompt for feedback
        if (this.stats.taskCount % this.promptInterval === 0) {
            this.promptForFeedback(task);
        }
        
        this.saveStats();
    }
    
    promptForFeedback(task) {
        // Send a notification to the active session
        const message = `
📊 AMSS Learning: Was the task "${task.task}" correctly classified?
Reply with:
- "Yes" if correct
- "No, it was [task-type]" if incorrect
`;
        
        exec(`clawdbot sessions send --label main --message "${message}"`, (err, stdout, stderr) => {
            if (err) {
                console.error(`Error sending feedback prompt: ${err.message}`);
                return;
            }
            
            this.stats.promptCount += 1;
            this.stats.lastPrompt = new Date().toISOString();
            this.saveStats();
        });
    }
    
    processFeedbackResponse(message) {
        // Parse response from user
        const lowercaseMessage = message.toLowerCase();
        
        if (lowercaseMessage.startsWith('yes')) {
            // Positive feedback
            this.stats.responseCount += 1;
            this.saveStats();
            
            return {
                processed: true,
                type: 'positive'
            };
        } else if (lowercaseMessage.startsWith('no')) {
            // Negative feedback with correction
            const match = message.match(/no,?\s+it\s+was\s+([a-z_]+)/i);
            
            if (match && match[1]) {
                const correctType = match[1].toLowerCase();
                
                this.stats.responseCount += 1;
                this.saveStats();
                
                return {
                    processed: true,
                    type: 'negative',
                    correctType
                };
            }
        }
        
        return {
            processed: false
        };
    }
    
    getStats() {
        return {
            ...this.stats,
            responseRate: (this.stats.responseCount / this.stats.promptCount) * 100 || 0,
            learningStats: this.collector.feedback.stats
        };
    }
}

// Export class
module.exports = FeedbackPrompt;

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const prompt = new FeedbackPrompt();
    
    switch(args[0]) {
        case 'track':
            if (!args[1]) {
                console.log('Usage: node feedback-prompt.js track [task-type]');
                process.exit(1);
            }
            
            prompt.trackTaskCompletion({ task: args[1] });
            console.log(`Tracked completion of task: ${args[1]}`);
            break;
            
        case 'prompt':
            if (!args[1]) {
                console.log('Usage: node feedback-prompt.js prompt [task-type]');
                process.exit(1);
            }
            
            prompt.promptForFeedback({ task: args[1] });
            console.log(`Sent feedback prompt for task: ${args[1]}`);
            break;
            
        case 'stats':
            console.log(JSON.stringify(prompt.getStats(), null, 2));
            break;
            
        default:
            console.log(`
AMSS Feedback Prompt

Usage:
  node feedback-prompt.js track [task-type]   - Track task completion
  node feedback-prompt.js prompt [task-type]  - Send feedback prompt
  node feedback-prompt.js stats               - Get feedback stats
            `);
    }
}