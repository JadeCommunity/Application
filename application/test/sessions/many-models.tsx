import { manyAgents } from "./models";
import { openWithAgents } from "./with-agents";

await openWithAgents(manyAgents, {
	favoriteModels: ["claude-code/opus-5.5", "pi/gpt-5.5-on-openai", "pi/qwen-4-coder-on-openrouter"],
});
