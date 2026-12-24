import type {
	AgentRequest,
	AnsweredRequest,
	ControlSource,
	PermissionRequest,
	Question,
	QuestionAnswer,
} from "./control-source";
import type { AnswerDraft, Drafts } from "./drafts";

/** What the agent of a session waits for, with what the person does about it. */
export type SessionRequests = {
	/** The oldest first, which is the one that shows. */
	pending: AgentRequest[];

	/** The last one that another client answered. */
	answeredElsewhere?: AnsweredRequest;

	/** What the person picked or wrote for a question and did not send. It stays while another session is open. */
	draftOf: (question: Question) => AnswerDraft;
	setDraft: (question: Question, draft: AnswerDraft) => void;

	/** Both reject when the answer did not reach the agent. The request then goes on waiting. */
	answerPermission: (request: PermissionRequest, option: string) => Promise<void>;
	answerQuestion: (question: Question, answer: QuestionAnswer) => Promise<void>;
};

/** The requests of a session. A source without controls does not say what an agent asks. */
export function requestsOf(
	controls: ControlSource | undefined,
	drafts: Drafts,
	session: string,
): SessionRequests | undefined {
	if (!controls) return undefined;

	const keyOf = (question: Question) => `${session}/${question.identifier}`;

	return {
		pending: controls.requests(session),
		answeredElsewhere: controls.answeredElsewhere(session),
		draftOf: (question) => drafts.readAnswer(keyOf(question)) ?? emptyDraft(question),
		setDraft: (question, draft) => drafts.writeAnswer(keyOf(question), draft),
		answerPermission: (request, option) => controls.answerPermission(session, request.identifier, option),
		answerQuestion: async (question, answer) => {
			await controls.answerQuestion(session, question.identifier, answer);
			drafts.writeAnswer(keyOf(question), undefined);
		},
	};
}

function emptyDraft({ input }: Question): AnswerDraft {
	return { options: [], text: input.type === "text" ? (input.initialText ?? "") : "" };
}
