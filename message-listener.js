#!/usr/bin/env node
/**
 * AMSS Message Listener
 * Monitors user messages for passive feedback signals
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const FeedbackCollector = require('./feedback-collector');
const FeedbackPrompt = require('./feedback-prompt');

class MessageListener {
    constructor() {
        this.collector = new FeedbackCollector();
        this.prompt = new FeedbackPrompt();
        this.feedbackPatterns = this.loadFeedbackPatterns();
    }
    
    loadFeedbackPatterns() {
        // Patterns to detect passive feedback
        return [
            // Positive feedback patterns
            {
                regex: /that('s| is) correct|you('re| are) right/i,
                type: 'positive'
            },
            {
                regex: /good job|well done|perfect|excellent/i,
                type: 'positive'
            },
            
            // Negative feedback patterns
            {
                regex: /that('s| is) not (a )?([a-z_]+)/i,
                type: 'negative',
                extractCorrection: (match) => match[3]
            },
            {
                regex: /this is (a )?([a-z_]+)( task)?, not (a )?([a-z_]+)/i,
                type: 'negative',
                extractCorrection: (match) => match[2]
            },
            {
                regex: /incorrect|wrong classification/i,
                type: 'negative'
            },
            
            // Explicit feedback response
            {
                regex: /^yes$/i,
                type: 'prompt_positive'
            },
            {
                regex: /^no, it was ([a-z_]+)$/i,
                type: 'prompt_negative',
                extractCorrection: (match) => match[1]
            }
        ];
    }
    
    processMessage(message, context = {}) {
        const { taskType, messageId } = context;
        let feedbackDetected = false;
        
        // Check for prompt response first
        const promptResponse = this.prompt.processFeedbackResponse(message);
        if (promptResponse.processed) {
            console.log(`Detected feedback prompt response: ${promptResponse.type}`);
            feedbackDetected = true;
            
            // TODO: Process the feedback
            return {
                detected: true,
                type: promptResponse.type,
                source: 'prompt_response'
            };
        }
        
        // Check for passive feedback patterns
        for (const pattern of this.feedbackPatterns) {
            const match = message.match(pattern.regex);
            
            if (match) {
                console.log(`Detected passive feedback: ${pattern.type}`);
                feedbackDetected = true;
                
                // Extract correction if available
                let correction = null;
                if (pattern.type.includes('negative') && pattern.extractCorrection) {
                    correction = pattern.extractCorrection(match);
                }
                
                // TODO: Process the feedback
                return {
                    detected: true,
                    type: pattern.type,
                    correction,
                    source: 'passive'
                };
            }
        }
        
        return {
            detected: false
        };
    }
}

// Export class
module.exports = MessageListener;

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const listener = new MessageListener();
    
    switch(args[0]) {
        case 'process':
            if (!args[1]) {
                console.log('Usage: node message-listener.js process "message"');
                process.exit(1);
            }
            
            const result = listener.processMessage(args[1]);
            console.log(JSON.stringify(result, null, 2));
            break;
            
        default:
            console.log(`
AMSS Message Listener

Usage:
  node message-listener.js process "message"  - Process a message for feedback signals
            `);
    }
}