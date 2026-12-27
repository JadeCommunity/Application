import { fewAgents } from "./models";
import { openWithAgents } from "./with-agents";

await openWithAgents(fewAgents.slice(0, 2), { favoriteModels: ["claude-code/opus-5.5", "pi/gemini-3.5-pro"] });
