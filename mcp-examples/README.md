<p align="center">
  <a href="../README.md">Overview</a> &nbsp;|&nbsp;
  <a href="../typescript/README.md">TypeScript SDK</a> &nbsp;|&nbsp;
  <a href="../python/README.md">Python SDK</a> &nbsp;|&nbsp;
  <strong>MCP Examples</strong> &nbsp;|&nbsp;
  <a href="../README.md#48-datasets">48 Datasets</a> &nbsp;|&nbsp;
  <a href="../openapi/openapi.json">OpenAPI Spec</a>
</p>

# Korzy MCP Server Examples

Connect **Claude**, **Claude Code**, **ChatGPT**, **Cursor**, **VS Code**, **Codex**, **Hermes**, **n8n**, or any Model Context Protocol (MCP) client to Korzy's hosted remote MCP server for U.S. parcel, property, zoning, flood hazard, utility, power grid, and infrastructure records.

- **Remote MCP URL:** `https://api.korzy.co/mcp`
- **Transport:** Streamable HTTP (no local server required)
- **Auth:** OAuth browser sign-in (auto-creates a free account with **56 starter credits**, no card) or `Authorization: Bearer <KORZY_API_KEY>` (`mcp:read` scope)
- **Official Docs:** [korzy.co/docs/mcp/](https://korzy.co/docs/mcp/)
- **Agent Research Plugin (Skills + MCP):** [ChristianBako/korzy-plugin](https://github.com/ChristianBako/korzy-plugin)

---

## Client Setup Matrix

| Client | Auth Mode | Quickest Setup | Config File |
|---|---|---|---|
| **Claude.ai / Claude Desktop** | OAuth (recommended) or Bearer | [Install published Claude plugin](https://claude.ai/plugins/id/plugin_01V1BHARKKUpTCa1WgT9js4s) or Custom Connector `https://api.korzy.co/mcp` | [`configs/claude-desktop.json`](configs/claude-desktop.json) |
| **Claude Code** | OAuth or `KORZY_API_KEY` | `claude mcp add --transport http korzy https://api.korzy.co/mcp` | [`configs/claude-code.mcp.json`](configs/claude-code.mcp.json) |
| **ChatGPT** | OAuth | Open [chatgpt.com/plugins](https://chatgpt.com/plugins) -> Add custom MCP server `https://api.korzy.co/mcp` | See section below |
| **Cursor** | OAuth or Bearer | [One-click install in Cursor](https://korzy.co/docs/mcp/#cursor) | [`configs/cursor.mcp.json`](configs/cursor.mcp.json) |
| **VS Code** | OAuth or Bearer | [One-click install in VS Code](https://korzy.co/docs/mcp/#cursor) | [`configs/vscode.mcp.json`](configs/vscode.mcp.json) |
| **OpenAI Codex** | `KORZY_API_KEY` or Plugin | `codex mcp add korzy --url https://api.korzy.co/mcp --bearer-token-env-var KORZY_API_KEY` | [`configs/codex.sh`](configs/codex.sh) |
| **Hermes** | `KORZY_API_KEY` or Plugin | Merge into `~/.hermes/config.yaml` | [`configs/hermes.yaml`](configs/hermes.yaml) |
| **n8n** | Bearer (`KORZY_API_KEY`) | Import MCP Client Tool workflow | [`configs/n8n-mcp-workflow.json`](configs/n8n-mcp-workflow.json) |

---

## Copy-Paste Client Configurations

### Claude.ai & Claude Desktop

1. **Fastest (OAuth, zero config):** Open the published [Korzy Claude plugin](https://claude.ai/plugins/id/plugin_01V1BHARKKUpTCa1WgT9js4s), click **Install**, and sign in to Korzy (free accounts start with 56 credits, no card).
2. **Claude Team / Enterprise Custom Connector:** Add `https://api.korzy.co/mcp` under **Settings -> Connectors**.
3. **Local `claude_desktop_config.json` (API key via `mcp-remote`):** see [`configs/claude-desktop.json`](configs/claude-desktop.json).

### Claude Code

**OAuth sign-in (recommended):**

```bash
claude mcp add --transport http korzy https://api.korzy.co/mcp
```

Then run `/mcp` inside Claude Code and approve access in your browser.

**With an API key (project `.mcp.json`):** copy [`configs/claude-code.mcp.json`](configs/claude-code.mcp.json):

```json
{
  "mcpServers": {
    "korzy": {
      "type": "http",
      "url": "https://api.korzy.co/mcp",
      "headers": {
        "Authorization": "Bearer ${KORZY_API_KEY}"
      }
    }
  }
}
```

**Or install the full parcel research skill + MCP plugin ([`ChristianBako/korzy-plugin`](https://github.com/ChristianBako/korzy-plugin)):**

```bash
claude plugin marketplace add ChristianBako/korzy-plugin
claude plugin install korzy-research@korzy
```

### ChatGPT

1. Go to [chatgpt.com/plugins](https://chatgpt.com/plugins) (or **Settings -> Apps & Connectors -> Add custom MCP server**).
2. Enter `https://api.korzy.co/mcp` as the server URL and complete Korzy OAuth sign-in.
3. Ask ChatGPT to call `list_layers` (free) to confirm the connection.

### Cursor

Use the one-click install link on [korzy.co/docs/mcp/#cursor](https://korzy.co/docs/mcp/#cursor), or add [`configs/cursor.mcp.json`](configs/cursor.mcp.json) to `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "korzy": {
      "url": "https://api.korzy.co/mcp"
    }
  }
}
```

### VS Code

Use the one-click install link on [korzy.co/docs/mcp/#cursor](https://korzy.co/docs/mcp/#cursor), or add [`configs/vscode.mcp.json`](configs/vscode.mcp.json) to `.vscode/mcp.json`:

```json
{
  "servers": {
    "korzy": {
      "type": "http",
      "url": "https://api.korzy.co/mcp"
    }
  }
}
```

### OpenAI Codex

```bash
export KORZY_API_KEY="korzy_..."
codex mcp add korzy \
  --url https://api.korzy.co/mcp \
  --bearer-token-env-var KORZY_API_KEY
```

### Hermes

Merge [`configs/hermes.yaml`](configs/hermes.yaml) into `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  korzy:
    url: "https://api.korzy.co/mcp"
    headers:
      Authorization: "Bearer ${KORZY_API_KEY}"
```

### n8n

Import [`configs/n8n-mcp-workflow.json`](configs/n8n-mcp-workflow.json) into n8n, attach a **Bearer Auth** credential containing your `KORZY_API_KEY` (`mcp:read` scope), and connect your LLM node to the **Site Diligence Agent**.

### Autonomous Agent Key Onboarding (`auth.md`)

Building an agent in an environment without interactive OAuth? Point your agent to [`https://korzy.co/auth.md`](https://korzy.co/auth.md) — it implements a device-approval flow where the user approves a one-time code in their browser and the agent receives an API key scoped to `api:read mcp:read`.

---

## MCP Tools Reference

Korzy's MCP server exposes 5 tools that run the exact same operations and credit rules as the `/v1` HTTP API (`Ask` stays in the REST API since agents read structured records directly):

| Tool | Equivalent API Route | Cost | Description |
|---|---|---|---|
| `list_layers` | `GET /v1/layers` | **Free** | All 48 layers, relations (`at`/`near`), defaults, typed fields, credits, coverage, and `as_of` dates |
| `lookup` | `POST /v1/lookup` | `1` + `1/layer` | Features at an address or point (or overlapping its parcel) and nearest features around it |
| `batch` | `POST /v1/batch` | Sum of items | Up to 25 addresses, points, or `korzy_id`s in one request (supports `owner` field group) |
| `get_record` | `GET /v1/records/{id}` | `1 credit` | Full attributes and WGS 84 GeoJSON geometry for any returned `<layer>:<record id>` |
| `support_request` | `POST /v1/support` | **Free** | Report missing/stale data, request a feature, or report a bug |

> **Verify in 5 seconds:** After connecting any client, ask your agent to call `list_layers`. It costs `0 credits` and confirms auth and live catalog access.

---

## Domain Workflow Recipes

Ready-to-run prompts and exact MCP tool payloads for real-world land, real estate, and energy workflows:

1. [**Data Center Site Screening**](recipes/01-data-center-site-screening.md) — Batch screen candidate sites for substations, transmission lines, grid capacity, existing data centers, water/sewer, zoning, and flood zones.
2. [**Commercial Parcel, Zoning, Terrain & Flood Diligence**](recipes/02-commercial-parcel-zoning-flood.md) — Full parcel profile with parcel-shape overlap (`overlap.acres`, `overlap.share`), terrain slope, cleanup/brownfield sites, and utilities.
3. [**Solar & Battery Storage (BESS) Substation Proximity**](recipes/03-solar-battery-substation-proximity.md) — Siting screen for substations, high-voltage lines, protected areas, critical habitat, and full GeoJSON retrieval via `get_record`.
4. [**Property Owner & Sale History Lookup**](recipes/04-property-owner-and-sale-lookup.md) — Owner names, mailing addresses, deed sales, and `korzy_id` batching (including opt-in `owner` credit rules).
5. [**Provenance & Missing-Data Verification**](recipes/05-provenance-and-missing-data-verification.md) — Prevent geospatial AI hallucinations by separating confirmed empty national layers from `unknown` / `not_covered` partial layers, citing `as_of` dates, and filing free data tickets.

---

## Useful Links

- Sign up free (56 starter credits, no card): [app.korzy.co/auth/signup](https://app.korzy.co/auth/signup)
- Korzy Homepage: [korzy.co](https://korzy.co)
- MCP Server Docs: [korzy.co/docs/mcp/](https://korzy.co/docs/mcp/)
- All 48 Datasets: [korzy.co/datasets/](https://korzy.co/datasets/)
- Parcel API Comparisons (Regrid, ATTOM, LightBox, etc.): [korzy.co/compare/](https://korzy.co/compare/)
- Korzy Agent Plugin (`korzy-plugin`): [github.com/ChristianBako/korzy-plugin](https://github.com/ChristianBako/korzy-plugin)
