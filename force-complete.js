#!/usr/bin/env node
// Force complete any stuck task

const AdaptiveModelSwitcher = require('./model-switcher');
const switcher = new AdaptiveModelSwitcher();

// Force complete
const result = switcher.completeCurrentTask();
console.log(JSON.stringify(result, null, 2));

// Also update the stats to clear any task
const fs = require('fs');
const statsPath = './amss-stats.json';
const stats = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
stats.currentTask = null;
fs.writeFileSync(statsPath, JSON.stringify(stats, null, 2));

console.log("Cleared currentTask from stats file");