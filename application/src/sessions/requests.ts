import type { AnswerDraft, Drafts } from "./drafts";
import type { SessionSource } from "./source";
import type { HostAnswer, HostAsk, HostClosedAsk, RequestFailure, RequestOutcome } from "jade-client";

export type PermissionRequest = Extract<HostAsk, { kind: "permission" }>;
export type Question = Extract<HostAsk, { kind: "question" }>;

/** What the agent of a session waits for, with what the person does about it. */
export type SessionRequests = {
	/** The oldest first, which is the one that shows. */
	pending: readonly HostAsk[];

	/** The last one that another client answered. */
	answeredElsewhere?: HostClosedAsk;

	/** What the tool call that needs a permission is for, in a few words, when the agent says it. */
	purposeOf: (request: PermissionRequest) => string | undefined;

	/** What the person picked or wrote for a question and did not send. It stays while another session is open. */
	draftOf: (question: Question) => AnswerDraft;
	setDraft: (question: Question, draft: AnswerDraft) => void;

	/** Both give why the answer did not reach the agent, if it did not. The request may then go on waiting. */
	answerPermission: (request: PermissionRequest, option: string) => Promise<RequestFailure | undefined>;
	answerQuestion: (question: Question, answer: HostAnswer) => Promise<RequestFailure | undefined>;
};

/**
 * The requests of the sessions. Every client of a host can have the name of this one, so what the person answered here is
 * kept apart from what another client answered.
 */
export function createRequests(source: SessionSource, drafts: Drafts): (session: string) => SessionRequests {
	const answeredHere = new Set<string>();

	return (session) => {
		const { waiting, closed, transcript } = source.opened(session);
		const keyOf = ({ identifier }: { identifier: string }) => `${session}/${identifier}`;

		const answer = async (request: HostAsk, send: () => Promise<RequestOutcome>) => {
			// The host can say that the request is closed before it says that this answer did it.
			answeredHere.add(keyOf(request));

			const outcome = await send();

			if (outcome.kind === "done") return undefined;

			answeredHere.delete(keyOf(request));

			return outcome.failure;
		};

		return {
			pending: waiting,
			answeredElsewhere: closed.findLast((ask) => ask.status === "answered" && !answeredHere.has(keyOf(ask))),
			purposeOf: ({ toolCall }) => {
				const call = transcript.findLast((entry) => entry.kind === "toolCall" && entry.identifier === toolCall);

				return call?.kind === "toolCall" ? call.title : undefined;
			},
			draftOf: (question) => drafts.readAnswer(session, question.identifier) ?? emptyDraft(question),
			setDraft: (question, draft) => drafts.writeAnswer(session, question.identifier, draft),
			answerPermission: (request, option) =>
				answer(request, () => source.answerPermission(session, request.identifier, option)),
			answerQuestion: async (question, given) => {
				const failure = await answer(question, () => source.answerQuestion(session, question.identifier, given));

				if (!failure) drafts.writeAnswer(session, question.identifier, undefined);

				return failure;
			},
		};
	};
}

function emptyDraft({ input }: Question): AnswerDraft {
	return { options: [], text: input.kind === "text" ? (input.initialText ?? "") : "" };
}
