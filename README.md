# Pixel Agent

[![GitHub Stars](https://img.shields.io/github/stars/ly0tr1x/pixel-agent?style=for-the-badge&color=fbbf24)](https://github.com/ly0tr1x/pixel-agent)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-22d3ee?style=for-the-badge)](https://ly0tr1x.github.io/pixel-agent/)
[![Visitors](https://hits.sh/ly0tr1x.github.io/pixel-agent.svg?style=for-the-badge&label=Demo+Views&color=a78bfa)](https://ly0tr1x.github.io/pixel-agent/)
[![License: MIT](https://img.shields.io/badge/License-MIT-34d399?style=for-the-badge)](LICENSE)

I built **Pixel Agent** because staring at terminal logs gets boring fast. It turns your local AI coding agents into a tiny, living **Habbo-style pixel-art office** — complete with color-coded robot workers, a live OLED TV, automatic sliding doors, and a read-only Swarm Board replay player.

No npm install. No cloud. No API keys. Just Node.js reading the local logs you already have.


## Screenshots

### Live Office & Swarm Board
![Pixel Agent Live Office](docs/screenshots/office-live.png)

### Replay Mode (Read-Only Swarm Timeline)
![Pixel Agent Replay Mode](docs/screenshots/replay-mode.png)

### Telemetry, Tokens & Quota Breakdown
![Pixel Agent Stats Modal](docs/screenshots/stats-modal.png)

## Try it in 10 seconds

- **Browser demo (no install):** [ly0tr1x.github.io/pixel-agent](https://ly0tr1x.github.io/pixel-agent/)
- **Local demo (sanitized sample data):**

```bash
git clone https://github.com/ly0tr1x/pixel-agent.git
cd pixel-agent
npm run demo
```

Then open **`http://127.0.0.1:4322`** and hit **`▶ Replay`** to watch the sample 8-agent Swarm collaborate.

## Use it with your real agents

Requires **Node.js `>= 22.5`** (for built-in `node:sqlite`).

```bash
npm start
```

Pixel Agent **only shows the agents you actually have installed on your machine**:

- Only use **Codex**? You'll only see Codex.
- Use **Claude Code + OpenCode**? You'll only see those two.
- Use **Antigravity Swarm**? It scans your latest `board.jsonl`, counts your agents, keeps `coordinator` as the human leader, and spawns a color-coded robot for every other agent (up to 16).

| Agent | What it reads |
| --- | --- |
| **OpenCode** | `~/.local/share/opencode/opencode.db` (cost, cache hit %, savings, tokens, tools) |
| **Antigravity** | `~/.gemini/antigravity/brain` (events + latest Swarm Board) |
| **Codex** | `~/.codex/state_5.sqlite` + `logs_2.sqlite` (threads, tokens, logs) |
| **Claude Code** | `~/.claude/projects/**/*.jsonl` (sessions + input/output/cache tokens) |

## What's inside

- **Live Mode:** real-time updates via SSE. You can walk around as `coordinator` (`WASD` or click tiles/chairs).
- **Replay Mode:** read-only playback of your Swarm Board history (`1×` / `2×` / `4×` + timeline slider).
- **Stats Panel:** full breakdown of tokens, cache reads, reasoning tokens, savings, tool counts, and connected providers.
- **Room Editor:** drag/move desks and rotate chairs (`R`). Saved in `localStorage`.
- **Skill-ready (`SKILL.md`):** drop it into Antigravity, Claude Code, Codex, OpenCode, Cursor, or any AI agent.

## Optional env vars

```text
PORT=4322
HOST=127.0.0.1
DEMO_MODE=1
OPENCODE_DB=/custom/path/opencode.db
ANTIGRAVITY_BRAIN_DIR=/custom/path/brain
CODEX_DIR=/custom/path/.codex
CLAUDE_DIR=/custom/path/.claude
SWARM_COORD_ID=your-swarm-id
GITHUB_REPO_URL=https://github.com/ly0tr1x/pixel-agent
```

## Editing sprites

All furniture and robot sprites live in `pxl/pixel_agent.px.js` and are built with [`uilianks/pxl`](https://github.com/uilianks/pxl).

## Like it?

This is my first open-source project! If you had fun running your agents in a pixel office, drop a **[★ Star on GitHub](https://github.com/ly0tr1x/pixel-agent)** — it really means a lot.

## License

MIT — see [LICENSE](LICENSE).
