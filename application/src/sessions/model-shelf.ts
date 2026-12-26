import type { Preferences } from "../preferences/preferences";
import type { AgentModel } from "jade-client";

/** What this device remembers of the models: the effort that the person had last with each one, and the favorites. */
export type ModelShelf = {
	/** The effort that a press on the model takes: the last one with it, or its default. A model can have no levels. */
	effortOf: (agent: string, model: AgentModel) => string | undefined;
	keepEffort: (agent: string, model: string, effort: string | undefined) => void;

	isFavorite: (agent: string, model: string) => boolean;
	toggleFavorite: (agent: string, model: string) => void;
};

/** A model with its agent, as one text. Two agents can offer a model of the same name. */
export function modelKey(agent: string, model: string): string {
	return `${agent}/${model}`;
}

export function createModelShelf(
	preferences: () => Preferences,
	change: (changes: Partial<Preferences>) => void,
): ModelShelf {
	const favorites = () => preferences().favoriteModels ?? [];

	return {
		effortOf: (agent, { value, efforts = [], defaultEffort }) => {
			const last = preferences().modelEfforts?.[modelKey(agent, value)];

			// An agent can take a level away, and one that is gone is as good as none.
			return efforts.some((level) => level.value === last) ? last : (defaultEffort ?? efforts.at(0)?.value);
		},

		keepEffort: (agent, model, effort) => {
			if (effort !== undefined)
				change({ modelEfforts: { ...preferences().modelEfforts, [modelKey(agent, model)]: effort } });
		},

		isFavorite: (agent, model) => favorites().includes(modelKey(agent, model)),

		toggleFavorite: (agent, model) => {
			const key = modelKey(agent, model);

			change({
				favoriteModels: favorites().includes(key)
					? favorites().filter((favorite) => favorite !== key)
					: [...favorites(), key],
			});
		},
	};
}
