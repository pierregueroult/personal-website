// The repository is also an Agent Plugin (plugin.json at its root): its skill is a copy of the
// one the site serves, so this fails when they drift. Regenerate the copy from skillMarkdown.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { skillMarkdown } from "../src/lib/agent-skill";

const site = new URL("https://pierre.engineering");
const root = new URL("../../", import.meta.url);

test("the plugin's skill is the one the site serves", () => {
  const copy = readFileSync(new URL("skills/read-pierre-engineering/SKILL.md", root), "utf8");
  expect(copy).toBe(skillMarkdown(site));
});

test("the plugin's MCP server and version follow the registry entry", () => {
  const read = (file: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(file, root), "utf8"));
  const plugin = read("plugin.json");
  const registry = read("server.json") as { version: string; remotes: { url: string }[] };
  const mcp = read("mcp.json") as { mcpServers: Record<string, { url: string }> };
  expect(plugin.version).toBe(registry.version);
  expect(Object.values(mcp.mcpServers).map((server) => server.url)).toEqual(registry.remotes.map((remote) => remote.url));
});
