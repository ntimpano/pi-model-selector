/**
 * model-selector.ts — Custom TUI component for selecting models per agent.
 *
 * Simple list view:
 *   - Each agent is a row showing name + current model
 *   - Navigate agents with ↑↓
 *   - Press Enter on an agent to open model picker
 *   - In model picker, navigate models with ↑↓, Enter to confirm, Esc to cancel
 *   - Tab or "a" to Apply all changes
 */

import type { Component } from "@earendil-works/pi-tui";
import { Key, matchesKey, truncateToWidth } from "@earendil-works/pi-tui";
import type { AgentInfo } from "./agent-config.js";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ModelSelectorResult {
  assignments: Map<string, string>; // agent name → model id
  cancelled: boolean;
}

export interface ModelItem {
  id: string;
  label: string;
}

// ─── Modes ───────────────────────────────────────────────────────────────────

type ViewMode = "agents" | "picking";

// ─── Factory ─────────────────────────────────────────────────────────────────

export function createModelSelector(
  agents: AgentInfo[],
  models: ModelItem[],
  theme: any,
  onDone: (result: ModelSelectorResult) => void,
): Component {
  // ── State ───────────────────────────────────────────────────────────────

  let mode: ViewMode = "agents";
  let agentIndex = 0;
  let modelIndex = 0;
  const assignments = new Map<string, string>();
  let cachedLines: string[] | undefined;

  // ── Helpers ─────────────────────────────────────────────────────────────

  function currentAgent(): AgentInfo {
    return agents[agentIndex] ?? agents[0];
  }

  function invalidate() {
    cachedLines = undefined;
  }

  function submit(cancelled: boolean) {
    onDone({ assignments, cancelled });
  }

  // ── Input ───────────────────────────────────────────────────────────────

  function handleInput(data: string): void {
    if (mode === "agents") {
      handleAgentInput(data);
    } else {
      handlePickerInput(data);
    }
  }

  function handleAgentInput(data: string): void {
    // Up / Down — navigate agents
    if (matchesKey(data, Key.up) || data === "k") {
      agentIndex = Math.max(0, agentIndex - 1);
      invalidate();
      return;
    }
    if (matchesKey(data, Key.down) || data === "j") {
      agentIndex = Math.min(agents.length - 1, agentIndex + 1);
      invalidate();
      return;
    }

    // Enter — pick model for this agent
    if (matchesKey(data, Key.enter)) {
      const ag = currentAgent();
      const existing = assignments.get(ag.name) ?? ag.model;
      const idx = models.findIndex((m) => m.id === existing);
      modelIndex = idx >= 0 ? idx : 0;
      mode = "picking";
      invalidate();
      return;
    }

    // Apply all changes
    if (data === "a" || matchesKey(data, Key.tab)) {
      if (assignments.size > 0) {
        submit(false);
      } else {
        // Still submit — user may want to confirm with no changes
        submit(true);
      }
      return;
    }

    // Escape — cancel
    if (matchesKey(data, Key.escape)) {
      submit(true);
      return;
    }
  }

  function handlePickerInput(data: string): void {
    // Up / Down — navigate models
    if (matchesKey(data, Key.up) || data === "k") {
      modelIndex = Math.max(0, modelIndex - 1);
      invalidate();
      return;
    }
    if (matchesKey(data, Key.down) || data === "j") {
      modelIndex = Math.min(models.length - 1, modelIndex + 1);
      invalidate();
      return;
    }

    // Enter — confirm this model
    if (matchesKey(data, Key.enter)) {
      const ag = currentAgent();
      const mid = models[modelIndex]?.id;
      if (mid) {
        assignments.set(ag.name, mid);
      }
      mode = "agents";
      // Move to next agent
      if (agentIndex < agents.length - 1) {
        agentIndex++;
      }
      invalidate();
      return;
    }

    // Escape — cancel pick, go back to agent list
    if (matchesKey(data, Key.escape)) {
      mode = "agents";
      invalidate();
      return;
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────

  function render(width: number): string[] {
    if (cachedLines) return cachedLines;

    const lines: string[] = [];
    const add = (s: string) => lines.push(truncateToWidth(s, width));

    // ── Header ────────────────────────────────────────────────────────────
    add(theme.fg("accent", "─".repeat(width)));
    add(` ${theme.fg("accent", theme.bold("Agent Model Selector"))}`);
    add(theme.fg("accent", "─".repeat(width)));
    add("");

    if (mode === "agents") {
      renderAgentList(add, width);
    } else {
      renderModelPicker(add, width);
    }

    // ── Footer ────────────────────────────────────────────────────────────
    add("");
    if (mode === "agents") {
      const changeCount = assignments.size;
      const suffix = changeCount > 0 ? theme.fg("success", ` (${changeCount} change(s) ready)`) : "";
      add(
        theme.fg(
          "dim",
          `  ↑↓ navigate  •  Enter change model  •  a/Tab apply  •  Esc cancel${suffix}`,
        ),
      );
    } else {
      add(
        theme.fg(
          "dim",
          "  ↑↓ select model  •  Enter confirm  •  Esc go back",
        ),
      );
    }
    add(theme.fg("accent", "─".repeat(width)));

    cachedLines = lines;
    return lines;
  }

  function renderAgentList(add: (s: string) => void, width: number) {
    const maxVisible = Math.max(1, Math.min(agents.length, 15));

    // Calculate scroll window
    const half = Math.floor(maxVisible / 2);
    let start = agentIndex - half;
    let end = agentIndex + half + 1;
    if (start < 0) { end = Math.min(end - start, agents.length); start = 0; }
    if (end > agents.length) { start = Math.max(0, start - (end - agents.length)); end = agents.length; }

    for (let i = start; i < end; i++) {
      const ag = agents[i];
      const isCurrent = i === agentIndex;
      const assigned = assignments.get(ag.name);
      const displayModel = assigned || ag.model;
      const hasChange = assigned !== undefined;

      const prefix = isCurrent
        ? theme.fg("accent", "▸ ")
        : "  ";
      const nameColor = isCurrent ? "accent" : "text";
      const modelColor = hasChange ? "success" : "muted";
      const changeMarker = hasChange ? theme.fg("success", " ✎") : "";

      add(
        prefix +
        theme.fg(nameColor, theme.bold(ag.name.padEnd(12))) +
        theme.fg("dim", "│ ") +
        theme.fg(modelColor, truncateToWidth(displayModel, width - 25)) +
        changeMarker
      );
    }

    // Scroll indicators
    if (start > 0) add(theme.fg("dim", `  ··· ${start} more above ···`));
    if (end < agents.length) add(theme.fg("dim", `  ··· ${agents.length - end} more below ···`));
  }

  function renderModelPicker(add: (s: string) => void, width: number) {
    const ag = currentAgent();
    const assigned = assignments.get(ag.name);

    // Agent header
    add(theme.fg("accent", theme.bold(`  Changing model for: ${ag.name}`)));
    if (ag.description) {
      add(theme.fg("muted", `  ${ag.description}`));
    }
    add(
      theme.fg("muted", `  Current: ${assigned || ag.model}`)
    );
    add("");

    // Model list with scroll window
    const maxVisible = Math.max(1, Math.min(models.length, 12));
    const half = Math.floor(maxVisible / 2);
    let start = modelIndex - half;
    let end = modelIndex + half + 1;
    if (start < 0) { end = Math.min(end - start, models.length); start = 0; }
    if (end > models.length) { start = Math.max(0, start - (end - models.length)); end = models.length; }

    for (let i = start; i < end; i++) {
      const m = models[i];
      const isSelected = i === modelIndex;
      const prefix = isSelected ? theme.fg("accent", "▸ ") : "  ";
      const color = isSelected ? "accent" : "text";

      add(
        prefix + theme.fg(color, truncateToWidth(m.label, width - 5))
      );
    }

    if (start > 0) add(theme.fg("dim", `  ··· ${start} more above ···`));
    if (end < models.length) add(theme.fg("dim", `  ··· ${models.length - end} more below ···`));
  }

  return {
    render,
    handleInput,
    invalidate,
  };
}
