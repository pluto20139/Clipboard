#!/bin/bash

# Development startup script for Clipboard Manager

# Set environment
export NODE_ENV=development

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

# Start development servers
echo "Starting development servers..."
concurrently \
  --names "MAIN,RENDERER" \
  --prefix-colors "blue,green" \
  "npm run dev:main" \
  "npm run dev:renderer"