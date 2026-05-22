/**
 * pi-model-selector — Interactive TUI extension for selecting AI models per agent.
 *
 * Usage: /model-selector
 *
 * Opens a tabbed interface where you can assign a different model to each
 * Pi agent (planner, scout, worker, reviewer). Selections are persisted to
 * the agent definition files in ~/.pi/agent/agents/.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { loadAgents, setAgentModel } from "./agent-config.js";
import { createModelSelector, type ModelItem } from "./model-selector.js";

export default function modelSelector(pi: ExtensionAPI) {
  pi.registerCommand("model-selector", {
    description: "Select AI models per agent via interactive TUI",
    handler: async (_args, ctx) => {
      if (!ctx.hasUI) {
        ctx.ui.notify("model-selector requires interactive mode", "warning");
        return;
      }

      // Load agents from ~/.pi/agent/agents/
      const agents = await loadAgents();
      if (agents.length === 0) {
        ctx.ui.notify("No agent definitions found in ~/.pi/agent/agents/", "warning");
        return;
      }

      // Get available models from the registry
      let availableModels: ModelItem[];
      try {
        const models = await ctx.modelRegistry.getAvailable();
        availableModels = models.map((m: any) => {
          const id = m.id || m.name || "unknown";
          const provider = m.provider || "";
          return {
            id,
            label: provider ? `${provider}/${id}` : id,
          };
        });
      } catch (err) {
        ctx.ui.notify(`Error loading models: ${err}`, "error");
        return;
      }

      if (availableModels.length === 0) {
        ctx.ui.notify("No models available. Check auth configuration.", "warning");
        return;
      }

      // Sort models alphabetically by label
      availableModels.sort((a, b) => a.label.localeCompare(b.label));

      ctx.ui.setStatus("model-selector", "Selecting models...");

      // Create and render the custom component
      const result = await ctx.ui.custom((tui, theme, _kb, done) => {
        const component = createModelSelector(
          agents,
          availableModels,
          theme,
          (r) => done(r),
        );
        return component;
      });

      if (!result || (result as any).cancelled) {
        ctx.ui.setStatus("model-selector", "Cancelled");
        return;
      }

      // Apply the selections
      const assignments = (result as any).assignments as Map<string, string>;
      const applied: string[] = [];
      const errors: string[] = [];

      for (const agent of agents) {
        const newModel = assignments.get(agent.name);
        if (!newModel) continue;

        try {
          await setAgentModel(agent, newModel);
          applied.push(`${agent.name} → ${newModel}`);
        } catch (err) {
          errors.push(`${agent.name}: ${err}`);
        }
      }

      // Report results
      if (applied.length > 0) {
        ctx.ui.notify(
          `Applied ${applied.length} model assignment(s):\n${applied.join("\n")}`,
          "success",
        );
      }

      if (errors.length > 0) {
        ctx.ui.notify(
          `Errors:\n${errors.join("\n")}`,
          "error",
        );
      }

      ctx.ui.setStatus("model-selector", "");
    },

    // Custom rendering for the command itself
    renderCall(_args, theme) {
      return new Text(theme.fg("toolTitle", theme.bold("/model-selector")), 0, 0);
    },
  });
}
