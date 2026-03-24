#!/bin/bash
# setup.sh — macOS/Linux quick start
set -e
echo "Installing dependencies..."
npm install
echo "Downloading vendor libraries..."
node install.js
echo ""
echo "Setup complete! Run: npm start"
