#!/usr/bin/env node
/**
 * AMSS Monitor - Intercepts messages and manages automatic model switching
 */

const fs = require('fs');
const path = require('path');
const AdaptiveModelSwitcher = require('./model-switcher');
const { exec } = require('child_process');

class AMSSMonitor {
    constructor() {
        this.switcher = new AdaptiveModelSwitcher();
        this.fifoPath = path.join(process.env.HOME, '.clawdbot', 'amss-monitor.fifo');
        this.pidFile = path.join(__dirname, 'monitor.pid');
        this.logPath = path.join(__dirname, 'monitor.log');
    }
    
    log(message) {
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] ${message}\n`;
        fs.appendFileSync(this.logPath, logEntry);
        console.log(logEntry.trim());
    }
    
    start() {
        // Check if already running
        if (this.isRunning()) {
            this.log('Monitor already running');
            process.exit(0);
        }
        
        // Write PID file
        fs.writeFileSync(this.pidFile, process.pid.toString());
        
        // Set up signal handlers
        process.on('SIGTERM', () => this.stop());
        process.on('SIGINT', () => this.stop());
        
        this.log('AMSS Monitor starting...');
        
        // Create FIFO if it doesn't exist
        if (!fs.existsSync(this.fifoPath)) {
            exec(`mkfifo ${this.fifoPath}`, (err) => {
                if (err) {
                    this.log(`Error creating FIFO: ${err.message}`);
                    process.exit(1);
                }
            });
        }
        
        this.watchTranscripts();
        
        this.log('AMSS Monitor started successfully');
    }
    
    watchTranscripts() {
        const transcriptsPath = path.join(process.env.HOME, '.clawdbot', 'agents', 'main', 'sessions');
        
        // Initialize reaction handler if available
        try {
            const ReactionHandler = require('./reaction-handler');
            this.reactionHandler = new ReactionHandler();
            this.log('Reaction handler initialized');
        } catch (error) {
            this.log(`Warning: Reaction handler not available: ${error.message}`);
            this.reactionHandler = null;
        }
        
        // Watch the current session transcript
        const currentSessionId = this.getCurrentSessionId();
        if (!currentSessionId) {
            this.log('No active session found');
            setTimeout(() => this.watchTranscripts(), 5000);
            return;
        }
        
        const transcriptFile = path.join(transcriptsPath, `${currentSessionId}.jsonl`);
        
        // Skip to end of file on startup to avoid reprocessing old messages
        let lastProcessedLine = 0;
        try {
            const content = fs.readFileSync(transcriptFile, 'utf8');
            const lines = content.trim().split('\n');
            lastProcessedLine = lines.length;
            this.log(`Starting from line ${lastProcessedLine} (skipping old messages)`);
        } catch (err) {
            this.log(`Starting from beginning of transcript`);
        }
        
        // Set up file watcher
        const watcher = fs.watch(transcriptFile, (eventType) => {
            if (eventType === 'change') {
                this.processNewMessages(transcriptFile, lastProcessedLine).then(newLastLine => {
                    lastProcessedLine = newLastLine;
                });
            }
        });
        
        // Clean up on stop
        process.on('exit', () => watcher.close());
    }
    
    getCurrentSessionId() {
        // Look for the most recently modified transcript
        const transcriptsPath = path.join(process.env.HOME, '.clawdbot', 'agents', 'main', 'sessions');
        
        try {
            const files = fs.readdirSync(transcriptsPath)
                .filter(f => f.endsWith('.jsonl') && !f.includes('_optimized'))
                .map(f => ({
                    name: f,
                    path: path.join(transcriptsPath, f),
                    mtime: fs.statSync(path.join(transcriptsPath, f)).mtime
                }))
                .sort((a, b) => b.mtime - a.mtime);
            
            if (files.length > 0) {
                // Check if the most recent file was modified in the last 5 minutes
                const recentThreshold = Date.now() - 5 * 60 * 1000;
                if (files[0].mtime.getTime() > recentThreshold) {
                    return files[0].name.replace('.jsonl', '');
                }
            }
        } catch (error) {
            this.log(`Error finding current session: ${error.message}`);
        }
        
        return null;
    }
    
    async processNewMessages(transcriptFile, lastLine) {
        try {
            const content = fs.readFileSync(transcriptFile, 'utf8');
            const lines = content.trim().split('\n');
            
            if (lines.length <= lastLine) {
                return lastLine;
            }
            
            // Process new lines
            for (let i = lastLine; i < lines.length; i++) {
                try {
                    const entry = JSON.parse(lines[i]);
                    
                    // Look for user messages
                    if (entry.type === 'message' && entry.message && entry.message.role === 'user') {
                        const userMessage = this.extractMessageText(entry.message.content);
                        
                        if (userMessage) {
                            this.log(`Processing user message: ${userMessage.substring(0, 100)}...`);
                            
                            // Get message ID for tracking
                            const messageId = entry.id || entry.message.id || `msg-${Date.now()}`;
                            
                            const result = this.switcher.processMessage(userMessage, messageId);
                            
                            if (result.changed) {
                                this.log(`Model switched: ${result.message}`);
                                
                                // Notify the user
                                this.sendNotification(result.message);
                            } else {
                                this.log(`No model change needed: ${result.message}`);
                            }
                        }
                    } 
                    // Look for reactions
                    else if (entry.type === 'reaction' && this.reactionHandler) {
                        try {
                            const { messageId, emoji, userId } = entry.reaction || {};
                            
                            if (messageId && emoji) {
                                this.log(`Processing reaction: ${emoji} on message ${messageId}`);
                                
                                const result = this.reactionHandler.handleReaction(messageId, emoji, userId);
                                
                                if (result.processed) {
                                    this.log(`Processed reaction as feedback: ${JSON.stringify(result)}`);
                                    
                                    // For negative feedback with task selection, send a confirmation
                                    if (result.type === 'direct_negative_feedback' || 
                                        result.type === 'negative_feedback' ||
                                        result.type === 'follow_up_task_selection') {
                                        this.sendNotification(`📊 Feedback recorded: Classification corrected to "${result.correctType}"`);
                                    } 
                                    // For positive feedback confirmation with gradient description
                                    else if (result.type.includes('positive')) {
                                        const emoji = result.confidence === 'very_high' ? '❤️' : 
                                                      result.confidence === 'high' ? '✅' : '👍';
                                        
                                        const message = result.description || 
                                                      `Confirmed "${result.classification}" classification`;
                                        
                                        this.sendNotification(`${emoji} Feedback recorded: ${message}`);
                                    }
                                    // For Signal-friendly follow-up prompt (send new message instead of waiting for reaction)
                                    else if (result.type === 'needs_follow_up') {
                                        const prompt = this.reactionHandler.createFollowUpPrompt(
                                            messageId, 
                                            entry.message?.classification || 'unknown'
                                        );
                                        
                                        this.sendNotification(prompt.message);
                                    }
                                    // Direct task selection without indicating incorrect first
                                    else if (result.type === 'direct_task_selection') {
                                        this.sendNotification(`ℹ️ To provide feedback: First react with 👎 to indicate incorrect classification, then I'll ask for the correct type.`);
                                    }
                                }
                            }
                        } catch (reactionError) {
                            this.log(`Error processing reaction: ${reactionError.message}`);
                        }
                    }
                } catch (parseError) {
                    // Skip invalid JSON lines
                }
            }
            
            return lines.length;
        } catch (error) {
            this.log(`Error processing messages: ${error.message}`);
            return lastLine;
        }
    }
    
    extractMessageText(content) {
        if (!content || !Array.isArray(content)) return null;
        
        for (const item of content) {
            if (item.type === 'text' && item.text) {
                return item.text;
            }
        }
        
        return null;
    }
    
    sendNotification(message) {
        // Send a notification to the active session
        exec(`clawdbot sessions send --label main --message "🔄 AMSS: ${message}"`, (err, stdout, stderr) => {
            if (err) {
                this.log(`Error sending notification: ${err.message}`);
            }
        });
    }
    
    isRunning() {
        try {
            if (fs.existsSync(this.pidFile)) {
                const pid = parseInt(fs.readFileSync(this.pidFile, 'utf8'));
                // Check if process is still running
                process.kill(pid, 0);
                return true;
            }
        } catch {
            // Process not running
        }
        return false;
    }
    
    stop() {
        this.log('AMSS Monitor stopping...');
        
        // Clean up PID file
        if (fs.existsSync(this.pidFile)) {
            fs.unlinkSync(this.pidFile);
        }
        
        process.exit(0);
    }
}

// CLI usage
if (require.main === module) {
    const monitor = new AMSSMonitor();
    const command = process.argv[2];
    
    switch (command) {
        case 'start':
            monitor.start();
            break;
        case 'stop':
            if (monitor.isRunning()) {
                const pid = parseInt(fs.readFileSync(monitor.pidFile, 'utf8'));
                process.kill(pid, 'SIGTERM');
                console.log('Monitor stopped');
            } else {
                console.log('Monitor not running');
            }
            break;
        case 'status':
            console.log(`Monitor is ${monitor.isRunning() ? 'running' : 'stopped'}`);
            break;
        case 'logs':
            if (fs.existsSync(monitor.logPath)) {
                const logs = fs.readFileSync(monitor.logPath, 'utf8');
                console.log(logs);
            } else {
                console.log('No logs found');
            }
            break;
        default:
            console.log(`
AMSS Monitor

Usage:
  node monitor.js start   - Start the monitor
  node monitor.js stop    - Stop the monitor
  node monitor.js status  - Check monitor status
  node monitor.js logs    - View monitor logs
            `);
    }
}