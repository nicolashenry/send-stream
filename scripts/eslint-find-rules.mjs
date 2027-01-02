import { readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ESLint } = require("eslint");
const { builtinRules } = require("eslint/use-at-your-own-risk");
const ignoredDirectories = new Set([".git", "node_modules"]);

async function findTypeScriptFiles(directory, files = []) {
	const entries = await readdir(directory, { withFileTypes: true });

	for (const entry of entries) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) {
			if (!ignoredDirectories.has(entry.name)) {
				await findTypeScriptFiles(path, files);
			}
		} else if (entry.isFile() && extname(entry.name) === ".ts") {
			files.push(path);
		}
	}

	return files;
}

async function getConfiguredRules(eslint, files) {
	const rules = {};
	const plugins = {};

	for (const file of files) {
		if (await eslint.isPathIgnored(file)) {
			continue;
		}

		const config = await eslint.calculateConfigForFile(file);
		if (config) {
			Object.assign(rules, config.rules);
			Object.assign(plugins, config.plugins);
		}
	}

	return { rules, plugins };
}

async function main() {
	const mode = process.argv[2];
	if (mode !== "unused" && mode !== "deprecated") {
		throw new Error("Expected mode to be 'unused' or 'deprecated'.");
	}

	// Behavior adapted from eslint-find-rules (MIT); see eslint-find-rules.LICENSE.
	// ESLint 10 support is pending upstream PR #364.
	const eslint = new ESLint({ overrideConfigFile: "eslint.config.mjs" });
	const files = await findTypeScriptFiles(process.cwd());
	const { rules: configuredRules, plugins } = await getConfiguredRules(eslint, files);
	const availableRules = new Map(builtinRules);

	for (const [pluginName, plugin] of Object.entries(plugins)) {
		for (const [ruleName, rule] of Object.entries(plugin.rules ?? {})) {
			availableRules.set(`${pluginName}/${ruleName}`, rule);
		}
	}

	const currentRuleNames = Object.keys(configuredRules);
	const currentRuleSet = new Set(currentRuleNames);
	const matches = mode === "unused"
		? [...availableRules]
			.filter(([, rule]) => !rule.meta?.deprecated)
			.map(([ruleName]) => ruleName)
			.filter((ruleName) => !currentRuleSet.has(ruleName))
		: currentRuleNames.filter((ruleName) => availableRules.get(ruleName)?.meta?.deprecated);

	matches.sort();
	if (matches.length > 0) {
		console.log(`\n${mode} rules\n`);
		console.log(matches.join("\n"));
		process.exitCode = 1;
	}
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
