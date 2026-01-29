#!/usr/bin/env node
/**
 * Adaptive Model Switching System (AMSS)
 * Automatically switches between Claude model tiers based on task complexity
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class AdaptiveModelSwitcher {
    constructor(options = {}) {
        this.configPath = options.configPath || '/home/ubuntu/.clawdbot/clawdbot.json';
        this.defaultModel = options.defaultModel || 'anthropic/claude-3-7-sonnet-latest';
        this.statsPath = path.join(__dirname, 'amss-stats.json');
        this.taskRulesPath = path.join(__dirname, 'task-rules.json');
        
        // Define model hierarchies by provider
        this.providerModels = {
            'anthropic': {
                'low': 'anthropic/claude-3-haiku-20240307',
                'medium': 'anthropic/claude-3-7-sonnet-latest',
                'high': 'anthropic/claude-opus-4-0'
            },
            'google': {
                'low': 'google/gemini-2.0-flash',
                'medium': 'google/gemini-2.0-pro-exp',
                'high': 'google/gemini-3-pro-preview'
            }
        };

        // Flat map for legacy compatibility and cost lookup
        this.models = {
            ...this.providerModels.anthropic,
            ...this.providerModels.google
        };
        
        this.costs = {
            // Anthropic
            'anthropic/claude-3-haiku-20240307': 0.0015,
            'anthropic/claude-3-7-sonnet-latest': 0.0225,
            'anthropic/claude-opus-4-0': 0.075,
            // Google (Approximate blended input/output costs)
            'google/gemini-2.0-flash': 0.0001,
            'google/gemini-2.0-pro-exp': 0.00125,
            'google/gemini-3-pro-preview': 0.0040 // Est. premium tier
        };
        
        // Reasoning mode preferences by task type
        this.reasoningPreferences = {
            'programming': true,
            'debugging': true,
            'planning': true,
            'math': true,
            'analysis': true,
            'creative': false,
            'simple_qa': false,
            'translation': false
        };
        
        this.stats = this.loadStats();
        this.taskRules = this.loadTaskRules();
        
        // Track current task
        this.currentTask = null;
        this.taskStartTime = null;
        this.originalModel = null;
    }
    
    loadStats() {
        try {
            return JSON.parse(fs.readFileSync(this.statsPath, 'utf8'));
        } catch {
            return {
                switches: 0,
                taskHistory: [],
                costSaved: 0,
                modelUsage: {
                    'anthropic/claude-3-haiku-20240307': 0,
                    'anthropic/claude-3-7-sonnet-latest': 0,
                    'anthropic/claude-opus-4-0': 0
                }
            };
        }
    }
    
    saveStats() {
        fs.writeFileSync(this.statsPath, JSON.stringify(this.stats, null, 2));
    }
    
    loadTaskRules() {
        try {
            return JSON.parse(fs.readFileSync(this.taskRulesPath, 'utf8'));
        } catch {
            // Default task classification rules
            return {
                "programming": {
                    "keywords": ["code", "program", "script", "function", "class", "develop", "bug", "debug", "implement", "coding"],
                    "model": "high"
                },
                "creative": {
                    "keywords": ["write", "story", "poem", "creative", "imagine", "fiction", "narrative", "draft", "content"],
                    "model": "medium"
                },
                "research": {
                    "keywords": ["research", "analyze", "investigate", "study", "examine", "review", "evaluate"],
                    "model": "medium"
                },
                "simple_qa": {
                    "keywords": ["what is", "how do", "when did", "where can", "who was", "explain"],
                    "model": "low"
                },
                "planning": {
                    "keywords": ["plan", "strategy", "organize", "outline", "roadmap", "schedule", "steps"],
                    "model": "high"
                }
            };
        }
    }
    
    getCurrentConfig() {
        try {
            return JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
        } catch (error) {
            console.error('Error reading config:', error);
            return null;
        }
    }
    
    getCurrentModel() {
        try {
            // Get current model from session status
            const statusOutput = execSync('clawdbot sessions send --label main --message "/status" 2>/dev/null', { encoding: 'utf8' });
            const modelMatch = statusOutput.match(/Model: ([^\s]+)/);
            if (modelMatch) {
                return modelMatch[1];
            }
        } catch {
            // Fall back to config
        }
        
        const config = this.getCurrentConfig();
        if (!config || !config.agents || !config.agents.defaults || !config.agents.defaults.model) {
            return this.defaultModel;
        }
        return config.agents.defaults.model.primary;
    }
    
    switchModel(model) {
        const currentModel = this.getCurrentModel();
        if (currentModel === model) {
            return { changed: false, message: `Already using ${model}` };
        }
        
        try {
            // Use the session_status tool to set model override for the current session
            execSync(`clawdbot sessions send --label main --message "/model ${model}"`);
            
            this.stats.switches += 1;
            this.stats.modelUsage[model] += 1;
            this.saveStats();
            
            return { 
                changed: true, 
                message: `Switched from ${currentModel} to ${model}`,
                from: currentModel,
                to: model
            };
        } catch (error) {
            return { changed: false, message: `Error switching model: ${error.message}` };
        }
    }
    
    getCurrentReasoningMode() {
        try {
            const output = execSync('clawdbot sessions send --label main --message "/status" 2>/dev/null', { encoding: 'utf8' });
            return output.includes('Reasoning: on') || output.includes('Reasoning: stream');
        } catch {
            return false;
        }
    }
    
    switchReasoning(enabled) {
        try {
            const currentReasoning = this.getCurrentReasoningMode();
            if (currentReasoning === enabled) {
                return { changed: false, message: `Reasoning already ${enabled ? 'enabled' : 'disabled'}` };
            }
            
            const command = enabled ? '/reasoning on' : '/reasoning off';
            execSync(`clawdbot sessions send --label main --message "${command}"`);
            
            if (!this.stats.reasoningChanges) {
                this.stats.reasoningChanges = 0;
            }
            this.stats.reasoningChanges += 1;
            this.saveStats();
            
            return {
                changed: true,
                message: `Reasoning ${enabled ? 'enabled' : 'disabled'}`,
                reasoning: enabled
            };
        } catch (error) {
            return { changed: false, message: `Error switching reasoning: ${error.message}` };
        }
    }
    
    classifyTask(message) {
        message = message.toLowerCase();
        
        // Detect task completion
        if (this.isTaskCompletion(message)) {
            return this.completeCurrentTask();
        }
        
        // Get current provider to maintain continuity
        const currentModel = this.getCurrentModel();
        const currentProvider = currentModel.startsWith('google') ? 'google' : 'anthropic';
        const modelTier = this.providerModels[currentProvider] || this.providerModels['anthropic'];

        // Check for direct model requests (Specific overrides)
        if (message.includes('switch to opus') || message.includes('use opus')) {
            return { task: 'direct_request', complexity: 'high', model: this.providerModels.anthropic.high };
        } else if (message.includes('switch to sonnet') || message.includes('use sonnet')) {
            return { task: 'direct_request', complexity: 'medium', model: this.providerModels.anthropic.medium };
        } else if (message.includes('switch to haiku') || message.includes('use haiku')) {
            return { task: 'direct_request', complexity: 'low', model: this.providerModels.anthropic.low };
        } else if (message.includes('switch to gemini flash') || message.includes('use gemini flash')) {
            return { task: 'direct_request', complexity: 'low', model: this.providerModels.google.low };
        } else if (message.includes('switch to gemini pro') || message.includes('use gemini pro')) {
            return { task: 'direct_request', complexity: 'medium', model: this.providerModels.google.medium };
        } else if (message.includes('switch to gemini thinking') || message.includes('use gemini thinking')) {
            return { task: 'direct_request', complexity: 'high', model: this.providerModels.google.high };
        }
        
        // Score each task type
        const scores = {};
        let highestScore = 0;
        let bestMatch = null;
        
        Object.entries(this.taskRules).forEach(([taskType, rule]) => {
            const keywordMatches = rule.keywords.filter(keyword => message.includes(keyword)).length;
            scores[taskType] = keywordMatches;
            
            if (keywordMatches > highestScore) {
                highestScore = keywordMatches;
                
                // Select model from current provider's hierarchy
                const targetModel = modelTier[rule.model];
                
                bestMatch = { 
                    task: taskType, 
                    complexity: rule.model, 
                    model: targetModel,
                    score: keywordMatches,
                    reasoning: rule.reasoning !== undefined ? rule.reasoning : this.reasoningPreferences[taskType]
                };
            }
        });
        
        // If no strong match or just a few keywords, don't switch
        if (highestScore < 2) {
            return null;
        }
        
        return bestMatch;
    }
    
    beginTask(taskInfo, userMessage) {
        const currentModel = this.getCurrentModel();
        const currentReasoning = this.getCurrentReasoningMode();
        const results = [];
        
        if (!this.currentTask) {
            this.originalModel = currentModel;
            this.originalReasoning = currentReasoning;
            this.taskStartTime = new Date();
            this.currentTask = {
                ...taskInfo,
                startModel: currentModel,
                startReasoning: currentReasoning,
                startTime: this.taskStartTime,
                messages: [userMessage]
            };
            
            // Switch model if different from current
            if (currentModel !== taskInfo.model) {
                const modelResult = this.switchModel(taskInfo.model);
                results.push(modelResult);
            }
            
            // Switch reasoning if needed
            if (taskInfo.reasoning !== undefined && currentReasoning !== taskInfo.reasoning) {
                const reasoningResult = this.switchReasoning(taskInfo.reasoning);
                results.push(reasoningResult);
            }
            
            // If nothing changed
            if (results.length === 0) {
                return { 
                    changed: false, 
                    message: `Task "${taskInfo.task}" already using optimal settings`
                };
            }
            
            // Return combined results
            const changed = results.some(r => r.changed);
            const messages = results.map(r => r.message).join(' | ');
            return { changed, message: messages };
            
        } else {
            // Add message to existing task
            this.currentTask.messages.push(userMessage);
            
            // Already in a task, no need to switch
            return { 
                changed: false, 
                message: `Continuing task "${this.currentTask.task}"`
            };
        }
    }
    
    isTaskCompletion(message) {
        if (!this.currentTask) return false;
        
        const completionPhrases = [
            'thank you', 'thanks', 'that\'s it', 'that will be all', 
            'that\'s all', 'that\'s good', 'good job', 'well done',
            'that\'s perfect', 'perfect', 'that\'s great', 'great'
        ];
        
        return completionPhrases.some(phrase => message.toLowerCase().includes(phrase));
    }
    
    completeCurrentTask() {
        if (!this.currentTask) {
            return { 
                changed: false, 
                message: 'No active task to complete'
            };
        }
        
        const currentModel = this.getCurrentModel();
        const taskDuration = new Date() - this.taskStartTime;
        const taskInfo = {
            ...this.currentTask,
            endTime: new Date(),
            duration: taskDuration,
            endModel: currentModel
        };
        
        // Save task history
        this.stats.taskHistory.push(taskInfo);
        if (this.stats.taskHistory.length > 100) {
            this.stats.taskHistory.shift(); // Keep only 100 most recent tasks
        }
        
        // Calculate cost savings if we switched models
        if (this.originalModel !== currentModel) {
            const originalCost = this.costs[this.originalModel] || 0;
            const switchedCost = this.costs[currentModel] || 0;
            
            // Rough estimation: assume 5K tokens per message
            const estimatedTokens = this.currentTask.messages.length * 5000;
            const costDiff = (originalCost - switchedCost) * estimatedTokens / 1000;
            
            if (costDiff > 0) {
                this.stats.costSaved += costDiff;
            }
        }
        
        this.saveStats();
        
        // Reset current task
        this.currentTask = null;
        this.taskStartTime = null;
        
        const results = [];
        
        // Return to default model if we're not already on it
        if (currentModel !== this.defaultModel) {
            const modelResult = this.switchModel(this.defaultModel);
            results.push(modelResult);
        }
        
        // Return to original reasoning mode
        const currentReasoning = this.getCurrentReasoningMode();
        const defaultReasoning = this.originalReasoning || false;
        if (currentReasoning !== defaultReasoning) {
            const reasoningResult = this.switchReasoning(defaultReasoning);
            results.push(reasoningResult);
        }
        
        // If nothing changed
        if (results.length === 0) {
            return {
                changed: false,
                message: `Task completed. Already using default settings`
            };
        }
        
        // Return combined results
        const changed = results.some(r => r.changed);
        const messages = ['Task completed.', ...results.map(r => r.message)].join(' ');
        return { changed, message: messages };
    }
    
    // Main process method
    processMessage(message) {
        // Hybrid approach: Prevent getting stuck in tasks
        
        // Check if this is a task completion
        if (this.isTaskCompletion(message)) {
            return this.completeCurrentTask();
        }
        
        // After 5 messages in same task, reset to allow new detection
        if (this.currentTask?.messages?.length > 5) {
            console.log(`Auto-completing task after 5 messages`);
            this.completeCurrentTask();
            this.currentTask = null;
        }
        
        // Questions always get fresh consideration after 2 messages
        if (message.includes('?') && this.currentTask?.messages?.length > 2) {
            console.log(`New question detected, resetting task state`);
            this.completeCurrentTask();
            this.currentTask = null;
        }
        
        const taskInfo = this.classifyTask(message);
        
        if (!taskInfo) {
            // If no task detected but we're in a task, just continue
            if (this.currentTask) {
                this.currentTask.messages.push(message);
                return { 
                    changed: false, 
                    message: 'Continuing current task, no model change needed'
                };
            }
            return { changed: false, message: 'No task detected, no model change needed' };
        }
        
        return this.beginTask(taskInfo, message);
    }
    
    getStats() {
        return {
            ...this.stats,
            currentTask: this.currentTask,
            currentModel: this.getCurrentModel(),
            currentReasoning: this.getCurrentReasoningMode(),
            defaultModel: this.defaultModel,
            reasoningChanges: this.stats.reasoningChanges || 0
        };
    }
}

// Export for use as module
module.exports = AdaptiveModelSwitcher;

// Hook into feedback system if available
try {
    const FeedbackPrompt = require('./feedback-prompt');
    const ReactionHandler = require('./reaction-handler');
    
    AdaptiveModelSwitcher.prototype.feedbackPrompt = new FeedbackPrompt();
    AdaptiveModelSwitcher.prototype.reactionHandler = new ReactionHandler();
    
    // Extend processMessage to track messages for reaction handling
    const originalProcessMessage = AdaptiveModelSwitcher.prototype.processMessage;
    AdaptiveModelSwitcher.prototype.processMessage = function(message, messageId) {
        const result = originalProcessMessage.call(this, message);
        
        // If we have a task classification and message ID, track it for reaction handling
        if (result && messageId && this.reactionHandler) {
            const taskInfo = result.task || (this.currentTask ? this.currentTask.task : 'unknown');
            this.reactionHandler.trackMessage(messageId, message, taskInfo);
        }
        
        return result;
    };
    
    // Extend completeCurrentTask to prompt for feedback
    const originalCompleteTask = AdaptiveModelSwitcher.prototype.completeCurrentTask;
    AdaptiveModelSwitcher.prototype.completeCurrentTask = function() {
        const result = originalCompleteTask.call(this);
        
        // If we had a task and completed it, track it for feedback
        if (this.feedbackPrompt && this.currentTask) {
            this.feedbackPrompt.trackTaskCompletion(this.currentTask);
        }
        
        return result;
    };
} catch (error) {
    // Feedback system not available, continue without it
    console.log('Note: Feedback system not available:', error.message);
}

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const switcher = new AdaptiveModelSwitcher();
    
    if (args[0] === 'process') {
        const message = args.slice(1).join(' ');
        const result = switcher.processMessage(message);
        console.log(JSON.stringify(result, null, 2));
    } else if (args[0] === 'stats') {
        console.log(JSON.stringify(switcher.getStats(), null, 2));
    } else if (args[0] === 'complete') {
        const result = switcher.completeCurrentTask();
        console.log(JSON.stringify(result, null, 2));
    } else if (args[0] === 'default') {
        if (args[1] && ['low', 'medium', 'high'].includes(args[1])) {
            switcher.defaultModel = switcher.models[args[1]];
            switcher.saveStats();
            console.log(`Default model set to ${switcher.defaultModel}`);
        } else {
            console.log(`Current default model: ${switcher.defaultModel}`);
        }
    } else {
        console.log(`
Adaptive Model Switcher

Usage:
  node model-switcher.js process "user message"  - Process a message and switch models if needed
  node model-switcher.js stats                  - Show current statistics
  node model-switcher.js complete               - Complete current task and return to default
  node model-switcher.js default [low|medium|high] - Get or set default model
        `);
    }
}