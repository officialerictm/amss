#!/usr/bin/env node
/**
 * AMSS Feedback Collector
 * Collects and processes user feedback to improve task classification
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');
const natural = require('natural'); // Will need to be installed

class FeedbackCollector {
    constructor(options = {}) {
        this.feedbackDir = options.feedbackDir || path.join(__dirname, 'feedback');
        this.feedbackDB = options.feedbackDB || path.join(this.feedbackDir, 'feedback.json');
        this.taskRulesPath = options.taskRulesPath || path.join(__dirname, 'task-rules.json');
        
        // Ensure feedback directory exists
        if (!fs.existsSync(this.feedbackDir)) {
            fs.mkdirSync(this.feedbackDir, { recursive: true });
        }
        
        // Load or initialize feedback database
        this.feedback = this.loadFeedback();
        
        // Load task rules
        this.taskRules = this.loadTaskRules();
        
        // Initialize tokenizer for keyword extraction
        this.tokenizer = new natural.WordTokenizer();
        this.stopWords = this.loadStopWords();
    }
    
    loadFeedback() {
        try {
            return JSON.parse(fs.readFileSync(this.feedbackDB, 'utf8'));
        } catch {
            return {
                entries: [],
                corrections: {},
                stats: {
                    correct: 0,
                    incorrect: 0,
                    learned: 0,
                    lastUpdated: new Date().toISOString()
                },
                keywordStats: {}
            };
        }
    }
    
    saveFeedback() {
        this.feedback.stats.lastUpdated = new Date().toISOString();
        fs.writeFileSync(this.feedbackDB, JSON.stringify(this.feedback, null, 2));
    }
    
    loadTaskRules() {
        try {
            return JSON.parse(fs.readFileSync(this.taskRulesPath, 'utf8'));
        } catch (error) {
            console.error(`Error loading task rules: ${error.message}`);
            return {};
        }
    }
    
    saveTaskRules() {
        fs.writeFileSync(this.taskRulesPath, JSON.stringify(this.taskRules, null, 2));
    }
    
    loadStopWords() {
        // Common words to ignore when extracting keywords
        return new Set([
            'a', 'an', 'the', 'and', 'or', 'but', 'is', 'are', 'was', 'were',
            'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
            'can', 'could', 'shall', 'should', 'will', 'would', 'may', 'might',
            'must', 'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'about',
            'against', 'between', 'into', 'through', 'during', 'before', 'after',
            'above', 'below', 'from', 'up', 'down', 'this', 'that', 'these', 'those',
            'my', 'your', 'his', 'her', 'its', 'our', 'their', 'it', 'i', 'you', 'he',
            'she', 'we', 'they', 'what', 'which', 'who', 'whom', 'whose', 'when', 'where',
            'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'some',
            'other', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than',
            'too', 'very', 'just', 'me', 'please', 'can', 'need', 'want', 'let', 'if', 'else'
        ]);
    }
    
    recordFeedback(message, classification, isCorrect, correctType = null, confidence = 'medium') {
        const timestamp = new Date().toISOString();
        const entry = {
            timestamp,
            message,
            classification,
            isCorrect,
            confidence,
            correctType: correctType || classification
        };
        
        this.feedback.entries.push(entry);
        
        if (isCorrect) {
            this.feedback.stats.correct += 1;
            this.updateKeywordStats(message, classification, 'positive', confidence);
        } else {
            this.feedback.stats.incorrect += 1;
            
            // Track corrections
            if (!this.feedback.corrections[classification]) {
                this.feedback.corrections[classification] = {};
            }
            
            if (!this.feedback.corrections[classification][correctType]) {
                this.feedback.corrections[classification][correctType] = 0;
            }
            
            this.feedback.corrections[classification][correctType] += 1;
            
            // Update keyword stats (negative for incorrect, positive for correct type)
            this.updateKeywordStats(message, classification, 'negative', confidence);
            if (correctType) {
                this.updateKeywordStats(message, correctType, 'positive', confidence);
            }
        }
        
        // Save feedback
        this.saveFeedback();
        
        return entry;
    }
    
    extractKeywords(message) {
        // Tokenize the message
        const tokens = this.tokenizer.tokenize(message.toLowerCase());
        
        // Filter out stop words
        return tokens.filter(token => 
            token.length > 2 && !this.stopWords.has(token)
        );
    }
    
    updateKeywordStats(message, taskType, sentiment, confidence = 'medium') {
        const keywords = this.extractKeywords(message);
        
        // Convert confidence level to weight multiplier
        const confidenceWeights = {
            'very_high': 3.0,
            'high': 2.0,
            'medium': 1.0,
            'low': 0.5
        };
        
        const weight = confidenceWeights[confidence] || 1.0;
        
        keywords.forEach(keyword => {
            if (!this.feedback.keywordStats[keyword]) {
                this.feedback.keywordStats[keyword] = {};
            }
            
            if (!this.feedback.keywordStats[keyword][taskType]) {
                this.feedback.keywordStats[keyword][taskType] = {
                    positive: 0,
                    negative: 0,
                    score: 0,
                    weight: 0
                };
            }
            
            // Apply weighted adjustment based on confidence
            const adjustment = weight * (sentiment === 'positive' ? 1 : -1);
            
            // Update raw counts
            this.feedback.keywordStats[keyword][taskType][sentiment] += 1;
            
            // Update weighted score
            this.feedback.keywordStats[keyword][taskType].weight += weight;
            this.feedback.keywordStats[keyword][taskType].score += adjustment;
        });
    }
    
    analyzeKeywords(threshold = 2) {
        const potentialNewKeywords = {};
        
        // Find keywords that are strongly correlated with a task type
        Object.entries(this.feedback.keywordStats).forEach(([keyword, taskStats]) => {
            Object.entries(taskStats).forEach(([taskType, stats]) => {
                if (stats.score >= threshold && this.taskRules[taskType]) {
                    if (!potentialNewKeywords[taskType]) {
                        potentialNewKeywords[taskType] = [];
                    }
                    
                    // Check if keyword is already in the task rules
                    const isAlreadyIncluded = this.taskRules[taskType].keywords.includes(keyword);
                    
                    if (!isAlreadyIncluded) {
                        potentialNewKeywords[taskType].push({
                            keyword,
                            score: stats.score,
                            positive: stats.positive,
                            negative: stats.negative
                        });
                    }
                }
            });
        });
        
        return potentialNewKeywords;
    }
    
    suggestKeywordUpdates(threshold = 2) {
        const potentialKeywords = this.analyzeKeywords(threshold);
        
        // Sort by score
        Object.keys(potentialKeywords).forEach(taskType => {
            potentialKeywords[taskType].sort((a, b) => b.score - a.score);
        });
        
        return potentialKeywords;
    }
    
    applyKeywordUpdates(threshold = 2, maxKeywordsPerType = 3) {
        const updates = this.suggestKeywordUpdates(threshold);
        let totalUpdates = 0;
        
        Object.entries(updates).forEach(([taskType, keywords]) => {
            if (!this.taskRules[taskType]) {
                return;
            }
            
            // Add up to maxKeywordsPerType new keywords
            const newKeywords = keywords.slice(0, maxKeywordsPerType).map(k => k.keyword);
            
            if (newKeywords.length > 0) {
                this.taskRules[taskType].keywords.push(...newKeywords);
                totalUpdates += newKeywords.length;
                
                console.log(`Added ${newKeywords.length} new keywords to ${taskType}: ${newKeywords.join(', ')}`);
            }
        });
        
        if (totalUpdates > 0) {
            this.saveTaskRules();
            this.feedback.stats.learned += totalUpdates;
            this.saveFeedback();
            
            return {
                success: true,
                updates: totalUpdates,
                message: `Added ${totalUpdates} new keywords to task rules`
            };
        }
        
        return {
            success: false,
            updates: 0,
            message: 'No new keywords to add'
        };
    }
    
    removeNegativeKeywords(threshold = -2) {
        let totalRemoved = 0;
        
        // For each task type, find keywords with negative scores
        Object.entries(this.taskRules).forEach(([taskType, rule]) => {
            const keywordsToRemove = [];
            
            rule.keywords.forEach(keyword => {
                const stats = this.feedback.keywordStats[keyword]?.[taskType];
                
                if (stats && stats.score <= threshold) {
                    keywordsToRemove.push(keyword);
                }
            });
            
            if (keywordsToRemove.length > 0) {
                // Filter out negative keywords
                this.taskRules[taskType].keywords = rule.keywords.filter(
                    keyword => !keywordsToRemove.includes(keyword)
                );
                
                totalRemoved += keywordsToRemove.length;
                console.log(`Removed ${keywordsToRemove.length} keywords from ${taskType}: ${keywordsToRemove.join(', ')}`);
            }
        });
        
        if (totalRemoved > 0) {
            this.saveTaskRules();
            
            return {
                success: true,
                removed: totalRemoved,
                message: `Removed ${totalRemoved} negative keywords from task rules`
            };
        }
        
        return {
            success: false,
            removed: 0,
            message: 'No negative keywords to remove'
        };
    }
    
    generateReport() {
        const { stats, corrections } = this.feedback;
        const accuracy = stats.correct / (stats.correct + stats.incorrect) * 100 || 0;
        
        // Most common misclassifications
        const misclassifications = [];
        Object.entries(corrections).forEach(([from, targets]) => {
            Object.entries(targets).forEach(([to, count]) => {
                misclassifications.push({ from, to, count });
            });
        });
        
        // Sort by count
        misclassifications.sort((a, b) => b.count - a.count);
        
        // Potential new keywords
        const potentialKeywords = this.suggestKeywordUpdates(2);
        
        return {
            stats: {
                ...stats,
                accuracy: accuracy.toFixed(2) + '%',
                totalFeedback: stats.correct + stats.incorrect
            },
            misclassifications: misclassifications.slice(0, 5),
            potentialKeywords
        };
    }
}

// Export class
module.exports = FeedbackCollector;

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const collector = new FeedbackCollector();
    
    switch(args[0]) {
        case 'record':
            if (args.length < 4) {
                console.log('Usage: node feedback-collector.js record "message" "task-type" correct|incorrect ["correct-type"]');
                process.exit(1);
            }
            
            const [_, message, classification, correctness, correctType] = args;
            const isCorrect = correctness.toLowerCase() === 'correct';
            
            const result = collector.recordFeedback(message, classification, isCorrect, correctType);
            console.log(JSON.stringify(result, null, 2));
            break;
            
        case 'analyze':
            const threshold = args[1] ? parseInt(args[1]) : 2;
            const suggestions = collector.suggestKeywordUpdates(threshold);
            console.log(JSON.stringify(suggestions, null, 2));
            break;
            
        case 'apply':
            const updateThreshold = args[1] ? parseInt(args[1]) : 2;
            const maxKeywords = args[2] ? parseInt(args[2]) : 3;
            
            const updateResult = collector.applyKeywordUpdates(updateThreshold, maxKeywords);
            console.log(JSON.stringify(updateResult, null, 2));
            break;
            
        case 'clean':
            const removeThreshold = args[1] ? parseInt(args[1]) : -2;
            const cleanResult = collector.removeNegativeKeywords(removeThreshold);
            console.log(JSON.stringify(cleanResult, null, 2));
            break;
            
        case 'report':
            const report = collector.generateReport();
            console.log(JSON.stringify(report, null, 2));
            break;
            
        default:
            console.log(`
AMSS Feedback Collector

Usage:
  node feedback-collector.js record "message" "task-type" correct|incorrect ["correct-type"]
  node feedback-collector.js analyze [threshold=2]
  node feedback-collector.js apply [threshold=2] [max-keywords=3]
  node feedback-collector.js clean [threshold=-2]
  node feedback-collector.js report
            `);
    }
}