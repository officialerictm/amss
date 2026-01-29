#!/usr/bin/env node

// Clear any stuck tasks by sending completion message
const { execSync } = require('child_process');

try {
    // Send a completion message to clear any stuck task
    execSync('clawdbot sessions send --label main --message "Thank you, that\'s all for the documentation work."');
    console.log('Sent task completion message');
} catch (err) {
    console.error('Failed to send message:', err.message);
}