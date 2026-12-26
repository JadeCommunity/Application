import { fewAgents } from "./agents";
import { openDrawing } from "./entry";

await openDrawing(fewAgents, { favoriteModels: ["claude-code/opus-5.5", "pi/gemini-3.5-pro"] });
