/**
 * agent-config.ts — Read and write Pi agent YAML frontmatter.
 *
 * Pi agents live in ~/.pi/agent/agents/*.md with YAML frontmatter like:
 *
 *   ---
 *   name: planner
 *   description: Creates implementation plans
 *   tools: read, grep, find, ls
 *   model: claude-sonnet-4-5
 *   ---
 *
 * This module parses that frontmatter, extracts the model field, and
 * writes it back with a new value.
 */

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface AgentInfo {
  name: string;
  filePath: string;
  frontmatter: Record<string, string>;
  model: string;
  description: string;
  tools: string;
}

// ─── Config path ─────────────────────────────────────────────────────────────

function getAgentsDir(): string {
  return join(process.env.HOME || "~", ".pi", "agent", "agents");
}

// ─── Read all agents ─────────────────────────────────────────────────────────

export async function loadAgents(): Promise<AgentInfo[]> {
  const agentsDir = getAgentsDir();

  let files: string[];
  try {
    files = await readdir(agentsDir);
  } catch {
    return [];
  }

  const mdFiles = files.filter((f) => f.endsWith(".md"));
  const agents: AgentInfo[] = [];

  for (const file of mdFiles) {
    const filePath = join(agentsDir, file);
    const content = await readFile(filePath, "utf-8");
    const parsed = parseFrontmatter(content);
    if (!parsed) continue;

    const { frontmatter } = parsed;
    const name = frontmatter.name || file.replace(".md", "");

    agents.push({
      name,
      filePath,
      frontmatter,
      model: frontmatter.model || "(not set)",
      description: frontmatter.description || "",
      tools: frontmatter.tools || "",
    });
  }

  // Sort by name for stable ordering
  agents.sort((a, b) => a.name.localeCompare(b.name));
  return agents;
}

// ─── Set model for an agent ──────────────────────────────────────────────────

export async function setAgentModel(
  agent: AgentInfo,
  newModel: string,
): Promise<void> {
  const content = await readFile(agent.filePath, "utf-8");
  const parsed = parseFrontmatter(content);
  if (!parsed) {
    throw new Error(`No frontmatter found in ${agent.filePath}`);
  }

  // Update model in frontmatter
  parsed.frontmatter.model = newModel;

  // Rebuild preserving original field order
  const originalOrder = [
    "name", "description", "tools", "model", "max_turns",
  ];
  const existingKeys = Object.keys(parsed.frontmatter);
  const orderedKeys = [
    ...originalOrder.filter((k) => existingKeys.includes(k)),
    ...existingKeys.filter((k) => !originalOrder.includes(k)),
  ];

  const newFrontmatter = orderedKeys
    .map((key) => `${key}: ${parsed.frontmatter[key]}`)
    .join("\n");

  const newContent = `---\n${newFrontmatter}\n---\n${parsed.body}`;
  await writeFile(agent.filePath, newContent, "utf-8");
}

// ─── Frontmatter parser ──────────────────────────────────────────────────────

interface ParsedDoc {
  frontmatter: Record<string, string>;
  body: string;
}

function parseFrontmatter(content: string): ParsedDoc | null {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return null;

  const fmBlock = match[1];
  const body = match[2];
  const frontmatter: Record<string, string> = {};

  for (const line of fmBlock.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    const value = trimmed.slice(colonIdx + 1).trim();
    frontmatter[key] = value;
  }

  return { frontmatter, body };
}
