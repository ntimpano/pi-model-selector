# pi-model-selector

Interactive TUI extension for Pi to assign AI models to each agent.

## Features

- 📋 **List view** of all agents with their current model
- 🔄 **Model picker** per agent with scrollable list
- ✎ **Change tracking** — shows which agents have pending changes
- 💾 **Persisted** to agent definition files (`~/.pi/agent/agents/*.md`)

## Usage

```
/model-selector
```

### Navigation

| Key | Action |
|-----|--------|
| `↑↓` / `jk` | Navigate agents or models |
| `Enter` | Open model picker / Confirm selection |
| `Esc` | Cancel / Go back |
| `a` / `Tab` | Apply all changes |

## Screenshot

```
Agent Model Selector
───────────────────────────────────────────────

▸ planner      │ github-copilot/gpt-5.3-codex
  reviewer     │ github-copilot/claude-haiku-4.5
  scout        │ github-copilot/gpt-5-mini ✎
  worker       │ github-copilot/claude-sonnet-4.6 ✎

↑↓ navigate  •  Enter change model  •  a/Tab apply  •  Esc cancel (2 change(s) ready)
```

## Installation

```bash
git clone https://github.com/ntimpano/pi-model-selector.git ~/.pi/agent/extensions/pi-model-selector
```

Then reload Pi with `/reload`.

## How it works

1. Reads agent definitions from `~/.pi/agent/agents/*.md`
2. Fetches available models from Pi's model registry
3. Renders a custom TUI component via `ctx.ui.custom()`
4. Writes model assignments back to agent YAML frontmatter

## License

MIT
