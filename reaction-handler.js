#!/usr/bin/env node
/**
 * AMSS Reaction Handler
 * Processes emoji reactions as feedback signals
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const FeedbackCollector = require('./feedback-collector');

class ReactionHandler {
    constructor() {
        this.collector = new FeedbackCollector();
        this.feedbackDir = path.join(__dirname, 'feedback');
        this.contextFile = path.join(this.feedbackDir, 'message-context.json');
        this.feedbackReactions = this.defineFeedbackReactions();
        
        // Ensure feedback directory exists
        if (!fs.existsSync(this.feedbackDir)) {
            fs.mkdirSync(this.feedbackDir, { recursive: true });
        }
        
        // Load message context
        this.messageContext = this.loadMessageContext();
    }
    
    loadMessageContext() {
        try {
            return JSON.parse(fs.readFileSync(this.contextFile, 'utf8'));
        } catch {
            return {
                recentMessages: {},
                pendingFeedback: {},
                lastUpdated: new Date().toISOString()
            };
        }
    }
    
    saveMessageContext() {
        // Prune old messages (keep last 100)
        const messageIds = Object.keys(this.messageContext.recentMessages);
        if (messageIds.length > 100) {
            const idsToKeep = messageIds.sort((a, b) => {
                const timeA = this.messageContext.recentMessages[a].timestamp;
                const timeB = this.messageContext.recentMessages[b].timestamp;
                return new Date(timeB) - new Date(timeA);
            }).slice(0, 100);
            
            const newRecentMessages = {};
            idsToKeep.forEach(id => {
                newRecentMessages[id] = this.messageContext.recentMessages[id];
            });
            
            this.messageContext.recentMessages = newRecentMessages;
        }
        
        this.messageContext.lastUpdated = new Date().toISOString();
        fs.writeFileSync(this.contextFile, JSON.stringify(this.messageContext, null, 2));
    }
    
    defineFeedbackReactions() {
        // Define which reactions map to which feedback types
        return {
            // Positive feedback reactions with gradients
            '👍': { type: 'correct', confidence: 'medium', description: 'Good classification' },
            '✅': { type: 'correct', confidence: 'high', description: 'Correct classification' },
            '🎯': { type: 'correct', confidence: 'high', description: 'Perfect match' },
            '💯': { type: 'correct', confidence: 'high', description: 'Absolutely correct' },
            '❤️': { type: 'correct', confidence: 'very_high', description: 'Perfect classification' },
            '⭐': { type: 'correct', confidence: 'high', description: 'Excellent classification' },
            '🔥': { type: 'correct', confidence: 'very_high', description: 'Outstanding classification' },
            
            // Negative feedback reactions with gradients
            '👎': { type: 'incorrect', confidence: 'medium', description: 'Not quite right' },
            '❌': { type: 'incorrect', confidence: 'high', description: 'Incorrect classification' },
            '🔄': { type: 'incorrect', confidence: 'medium', description: 'Needs reclassification' },
            '😕': { type: 'incorrect', confidence: 'low', description: 'Somewhat off' },
            '❓': { type: 'incorrect', confidence: 'low', description: 'Questionable classification' },
            '❗': { type: 'incorrect', confidence: 'high', description: 'Definitely wrong' },
            
            // Task type reactions
            '💻': { type: 'task', value: 'programming' },
            '🖋️': { type: 'task', value: 'creative' },
            '🔍': { type: 'task', value: 'research' },
            '❓': { type: 'task', value: 'simple_qa' },
            '📊': { type: 'task', value: 'planning' },
            '🧮': { type: 'task', value: 'math' },
            '🌐': { type: 'task', value: 'translation' },
            '📝': { type: 'task', value: 'analysis' },
            '💬': { type: 'task', value: 'conversation' },
            '🐛': { type: 'task', value: 'debugging' }
        };
    }
    
    trackMessage(messageId, message, classification) {
        // Store message with its classification for later reaction handling
        this.messageContext.recentMessages[messageId] = {
            message,
            classification,
            timestamp: new Date().toISOString()
        };
        
        this.saveMessageContext();
    }
    
    addPendingFeedback(messageId, promptMessageId, classification) {
        // Store prompt-message relationship for reaction handling
        this.messageContext.pendingFeedback[promptMessageId] = {
            originalMessageId: messageId,
            classification,
            timestamp: new Date().toISOString()
        };
        
        this.saveMessageContext();
    }
    
    handleReaction(messageId, reaction, userId) {
        console.log(`Received reaction ${reaction} on message ${messageId} from ${userId}`);
        
        // Check if this is a reaction to a feedback prompt
        if (this.messageContext.pendingFeedback[messageId]) {
            return this.handlePromptReaction(messageId, reaction);
        }
        
        // Check if this is a reaction to a tracked message
        if (this.messageContext.recentMessages[messageId]) {
            return this.handleMessageReaction(messageId, reaction);
        }
        
        return {
            processed: false,
            reason: 'message_not_tracked'
        };
    }
    
    handlePromptReaction(promptMessageId, reaction) {
        const pendingFeedback = this.messageContext.pendingFeedback[promptMessageId];
        
        if (!pendingFeedback) {
            return {
                processed: false,
                reason: 'no_pending_feedback'
            };
        }
        
        const { originalMessageId, classification } = pendingFeedback;
        const originalMessage = this.messageContext.recentMessages[originalMessageId]?.message;
        
        if (!originalMessage) {
            return {
                processed: false,
                reason: 'original_message_not_found'
            };
        }
        
        const feedbackInfo = this.feedbackReactions[reaction];
        
        if (!feedbackInfo) {
            return {
                processed: false,
                reason: 'unknown_reaction'
            };
        }
        
        // Handle different types of reactions
        if (feedbackInfo.type === 'correct') {
            // Positive feedback with confidence level
            this.collector.recordFeedback(
                originalMessage, 
                classification, 
                true, 
                null, 
                feedbackInfo.confidence
            );
            
            // Remove from pending feedback
            delete this.messageContext.pendingFeedback[promptMessageId];
            this.saveMessageContext();
            
            return {
                processed: true,
                type: 'positive_feedback',
                classification,
                confidence: feedbackInfo.confidence,
                description: feedbackInfo.description
            };
        } else if (feedbackInfo.type === 'incorrect') {
            // Mark as pending task selection
            this.messageContext.pendingFeedback[promptMessageId].needsTaskType = true;
            this.saveMessageContext();
            
            return {
                processed: true,
                type: 'pending_task_selection',
                classification
            };
        } else if (feedbackInfo.type === 'task' && pendingFeedback.needsTaskType) {
            // Task type selection after negative feedback
            const correctType = feedbackInfo.value;
            
            this.collector.recordFeedback(originalMessage, classification, false, correctType);
            
            // Remove from pending feedback
            delete this.messageContext.pendingFeedback[promptMessageId];
            this.saveMessageContext();
            
            return {
                processed: true,
                type: 'negative_feedback',
                classification,
                correctType
            };
        }
        
        return {
            processed: false,
            reason: 'invalid_reaction_sequence'
        };
    }
    
    handleMessageReaction(messageId, reaction) {
        const messageInfo = this.messageContext.recentMessages[messageId];
        
        if (!messageInfo) {
            return {
                processed: false,
                reason: 'message_not_found'
            };
        }
        
        const { message, classification } = messageInfo;
        const feedbackInfo = this.feedbackReactions[reaction];
        
        if (!feedbackInfo) {
            return {
                processed: false,
                reason: 'unknown_reaction'
            };
        }
        
        // Handle different types of reactions
        if (feedbackInfo.type === 'correct') {
            // Positive feedback with confidence gradient
            this.collector.recordFeedback(
                message, 
                classification, 
                true, 
                null,
                feedbackInfo.confidence
            );
            
            return {
                processed: true,
                type: 'direct_positive_feedback',
                classification,
                confidence: feedbackInfo.confidence,
                description: feedbackInfo.description
            };
        } else if (feedbackInfo.type === 'incorrect') {
            // For Signal - can't have second reaction, need a follow-up message
            // Mark original message as needing correction
            const promptId = `prompt-${messageId}-${Date.now()}`;
            
            // Save the context for the follow-up message
            this.messageContext.pendingFeedback[promptId] = {
                originalMessageId: messageId,
                classification,
                needsTaskType: true,
                timestamp: new Date().toISOString()
            };
            
            this.saveMessageContext();
            
            return {
                processed: true,
                type: 'needs_follow_up',
                message: 'Please specify correct task type',
                promptId: promptId,
                confidence: feedbackInfo.confidence
            };
        } else if (feedbackInfo.type === 'task') {
            // Direct task type reaction (in case it's on a follow-up prompt)
            const correctType = feedbackInfo.value;
            
            // Check if this is the original message or a follow-up
            if (messageInfo.isFollowUp && messageInfo.originalMessageId) {
                const originalMessage = this.messageContext.recentMessages[messageInfo.originalMessageId];
                
                if (originalMessage) {
                    this.collector.recordFeedback(
                        originalMessage.message,
                        originalMessage.classification,
                        false,
                        correctType,
                        'high'
                    );
                    
                    return {
                        processed: true,
                        type: 'follow_up_task_selection',
                        classification: originalMessage.classification,
                        correctType
                    };
                }
            }
            
            // If not a follow-up, it's a direct task change
            return {
                processed: true,
                type: 'direct_task_selection',
                classification,
                correctType,
                message: `This looks like a direct task selection. React with 👎 first to indicate incorrect classification.`
            };
        }
        
        return {
            processed: false,
            reason: 'invalid_reaction_sequence'
        };
    }
    
    // Create a follow-up message to ask for task type
    createFollowUpPrompt(originalMessageId, classification) {
        const promptId = `prompt-${originalMessageId}-${Date.now()}`;
        
        // Prepare the message with a clear, concise emoji legend
        const promptMessage = `📊 What's the correct task type for this message?\n\nReact with:\n` + 
            `💻 Programming (code/functions/debugging)\n` +
            `🖋️ Creative (writing/stories/content)\n` + 
            `🔍 Research (analysis/investigation)\n` +
            `❓ Simple Q&A (factual questions)\n` +
            `📊 Planning (strategies/organization)\n` +
            `🧮 Math (calculations/formulas)\n` +
            `🌐 Translation (languages/conversion)\n` +
            `📝 Analysis (data/evaluation)\n` +
            `💬 Conversation (chat/discussion)`;
        
        // Track this prompt in our system
        this.messageContext.recentMessages[promptId] = {
            isFollowUp: true,
            originalMessageId: originalMessageId,
            classification: classification,
            message: promptMessage,
            timestamp: new Date().toISOString()
        };
        
        this.saveMessageContext();
        
        return {
            promptId: promptId,
            message: promptMessage
        };
    }
    
    generateReactionGuide() {
        return `
📱 **AMSS Reaction Feedback Guide**

Provide feedback with reactions:

**Step 1: Rate the classification**
- 👍 = Correct classification
- 👎 = Incorrect classification

**Step 2: If incorrect, specify the correct task type**
- 💻 = Programming
- 🐛 = Debugging
- 🖋️ = Creative
- 🔍 = Research
- ❓ = Simple Q&A
- 📊 = Planning
- 🧮 = Math
- 🌐 = Translation
- 📝 = Analysis
- 💬 = Conversation
`;
    }
}

// Export class
module.exports = ReactionHandler;

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const handler = new ReactionHandler();
    
    switch(args[0]) {
        case 'track':
            if (args.length < 4) {
                console.log('Usage: node reaction-handler.js track [message-id] [message] [classification]');
                process.exit(1);
            }
            
            handler.trackMessage(args[1], args[2], args[3]);
            console.log(`Tracked message ${args[1]} with classification ${args[3]}`);
            break;
            
        case 'reaction':
            if (args.length < 3) {
                console.log('Usage: node reaction-handler.js reaction [message-id] [emoji] [user-id]');
                process.exit(1);
            }
            
            const result = handler.handleReaction(args[1], args[2], args[3] || 'unknown');
            console.log(JSON.stringify(result, null, 2));
            break;
            
        case 'guide':
            console.log(handler.generateReactionGuide());
            break;
            
        default:
            console.log(`
AMSS Reaction Handler

Usage:
  node reaction-handler.js track [message-id] [message] [classification]
  node reaction-handler.js reaction [message-id] [emoji] [user-id]
  node reaction-handler.js guide
            `);
    }
}