#!/usr/bin/env bash
# Add Korzy's remote MCP server to OpenAI Codex CLI using KORZY_API_KEY.
# Create an API key with the `mcp:read` scope at https://app.korzy.co/account
set -euo pipefail

codex mcp add korzy \
  --url https://api.korzy.co/mcp \
  --bearer-token-env-var KORZY_API_KEY
