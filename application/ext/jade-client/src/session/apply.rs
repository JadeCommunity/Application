//! What each update of a session does to its state (D-0040).

use super::Ask;
use super::TranscriptMarks;
use jade_protocol::ContentBlock;
use jade_protocol::Diff;
use jade_protocol::DiffUpdate;
use jade_protocol::MessageChunk;
use jade_protocol::MessageIdentifier;
use jade_protocol::MessageUpdate;
use jade_protocol::PermissionRequest;
use jade_protocol::PermissionRequestStatus;
use jade_protocol::PermissionRequestUpdate;
use jade_protocol::Plan;
use jade_protocol::Question;
use jade_protocol::QuestionStatus;
use jade_protocol::QuestionUpdate;
use jade_protocol::Session;
use jade_protocol::SessionDetailsUpdate;
use jade_protocol::SessionSnapshot;
use jade_protocol::ToolCall;
use jade_protocol::ToolCallCategory;
use jade_protocol::ToolCallIdentifier;
use jade_protocol::ToolCallStatus;
use jade_protocol::ToolCallUpdate;
use jade_protocol::TranscriptEntry;
use jade_protocol::TranscriptMessage;
use jade_protocol::Turn;
use jade_protocol::TurnTimes;
use jade_protocol::Update;

/// Applies one update of a session to its state, marks the entries of the
/// transcript that it changed, and returns whether the state changed. A permission request or a question that stops waiting
/// leaves the state for `closed`.
///
/// A snapshot is not handled here, because it replaces the state. An update of a kind that this
/// version does not know, or one that is not about a session, changes
/// nothing.
pub fn apply(state: &mut SessionSnapshot, marks: &mut TranscriptMarks, closed: &mut Vec<Ask>, update: Update) -> bool {
	// The message of a prompt takes it out of the queue, in the same change that adds it to the transcript.
	let queue_changed = state.queue.apply(&update);

	let changed = match update {
		Update::SessionDetails(details) => apply_details(&mut state.details, details),
		Update::SessionMessage(message) => upsert_message(&mut state.transcript, marks, message),
		Update::SessionMessageChunk(chunk) => append_chunk(&mut state.transcript, marks, chunk),
		Update::SessionToolCall(tool_call) => upsert_tool_call(&mut state.transcript, marks, tool_call),
		Update::SessionDiff(diff) => upsert_diff(&mut state.transcript, marks, diff),
		Update::SessionPlan(plan) => replace(&mut state.plan, Plan { entries: plan.entries }),
		Update::SessionConfigurationOptions(options) => {
			replace(&mut state.configuration_options, options.configuration_options)
		}
		Update::SessionSlashCommands(commands) => replace(&mut state.slash_commands, commands.slash_commands),
		Update::SessionUsage(usage) => replace(&mut state.usage, usage.usage),
		Update::SessionTurn(turn) => {
			let times_changed = turn
				.times
				.is_some_and(|times| return upsert_turn_times(&mut state.turn_times, times));

			replace(&mut state.turn, Turn { state: turn.state, stop_reason: turn.stop_reason }) | times_changed
		}
		Update::SessionPermissionRequest(request) => {
			apply_permission_request(&mut state.permission_requests, closed, request)
		}
		Update::SessionQuestion(question) => apply_question(&mut state.questions, closed, question),
		Update::SessionSnapshot(_)
		| Update::IndexSession(_)
		| Update::IndexSessionRemoved(_)
		| Update::IndexSnapshot(_)
		| Update::Agent(_)
		| Update::AgentsSnapshot(_)
		| Update::Project(_)
		| Update::ProjectRemoved(_)
		| Update::ProjectsSnapshot(_)
		| Update::SettingsPlugin(_)
		| Update::SettingsHost(_)
		| Update::SettingsSnapshot(_)
		| Update::SessionQueuedPrompt(_)
		| Update::SessionQueue(_)
		| Update::StartedSnapshot(_)
		| Update::StartedSession(_)
		| Update::StartedSessionRemoved(_)
		| Update::StartedTotal(_)
		| Update::ViewsMarks(_)
		| Update::ViewsSnapshot(_)
		| Update::ChangesSnapshot(_)
		| Update::Unknown(_) => false,
	};

	return changed || queue_changed;
}

/// Sets `slot` to `value`, and tells whether that changed it.
fn replace<T>(slot: &mut T, value: T) -> bool
where
	T: PartialEq,
{
	if *slot == value {
		return false;
	}

	*slot = value;

	return true;
}

/// Sets `slot` to `value` when there is one. A field left out stays as it was.
fn replace_given<T>(slot: &mut T, value: Option<T>) -> bool
where
	T: PartialEq,
{
	return value.is_some_and(|value| return replace(slot, value));
}

fn apply_details(details: &mut Session, update: SessionDetailsUpdate) -> bool {
	let mut changed = false;

	if let Some(agent_session) = update.agent_session {
		changed |= replace(&mut details.agent_session, Some(agent_session));
	}

	if let Some(title) = update.title {
		changed |= replace(&mut details.title, Some(title));
	}

	changed |= replace_given(&mut details.state, update.state);
	changed |= replace_given(&mut details.waiting_for_person, update.waiting_for_person);
	changed |= replace_given(&mut details.settles_after_turn, update.settles_after_turn);
	changed |= replace_given(&mut details.queue_paused, update.queue_paused);
	changed |= replace_given(&mut details.woken_too_often, update.woken_too_often);
	changed |= replace_given(&mut details.worktrees, update.worktrees);

	// `null` clears the error, which is a value of its own.
	changed |= replace_given(&mut details.error, update.error);
	changed |= replace_given(&mut details.updated_at, update.updated_at);
	changed |= replace_given(&mut details.lines_added, update.lines_added);
	changed |= replace_given(&mut details.lines_removed, update.lines_removed);

	return changed;
}

/// The message with this identifier, and its position. A message that streams
/// is at the end of the transcript, so the search starts there.
fn find_message<'a>(
	transcript: &'a mut [TranscriptEntry],
	identifier: &MessageIdentifier,
) -> Option<(usize, &'a mut TranscriptMessage)> {
	return transcript.iter_mut().enumerate().rev().find_map(|(position, entry)| {
		return match entry {
			TranscriptEntry::Message(message) if message.identifier == *identifier => Some((position, message)),
			_ => None,
		};
	});
}

fn find_tool_call<'a>(
	transcript: &'a mut [TranscriptEntry],
	identifier: &ToolCallIdentifier,
) -> Option<(usize, &'a mut ToolCall)> {
	return transcript.iter_mut().enumerate().rev().find_map(|(position, entry)| {
		return match entry {
			TranscriptEntry::ToolCall(tool_call) if tool_call.identifier == *identifier => Some((position, tool_call)),
			_ => None,
		};
	});
}

fn upsert_message(transcript: &mut Vec<TranscriptEntry>, marks: &mut TranscriptMarks, update: MessageUpdate) -> bool {
	// Every member has its name here, so that the compiler asks for one that Host adds.
	let MessageUpdate { session: _, message, role, content, senders } = update;

	let Some((position, held)) = find_message(transcript, &message) else {
		marks.add();
		transcript.push(TranscriptEntry::Message(TranscriptMessage {
			identifier: message,
			role,
			content: content.unwrap_or_default(),
			senders,
		}));

		return true;
	};

	let role_changed = replace(&mut held.role, role);

	// A driver may send a streaming message whole each time, as it grows.
	let grows = !role_changed && content.as_ref().is_some_and(|content| return goes_on(&held.content, content));
	let changed = replace_given(&mut held.content, content) | role_changed;

	match (changed, grows) {
		(true, true) => marks.grow(position),
		(true, false) => marks.rewrite(position),
		(false, _) => {}
	}

	return changed;
}

/// Whether the content `next` of a message starts with all of `held`.
fn goes_on(held: &[ContentBlock], next: &[ContentBlock]) -> bool {
	let Some((last, before)) = held.split_last() else {
		return true;
	};

	let Some((start, [first, ..])) = next.split_at_checked(before.len()) else {
		return false;
	};

	let last_goes_on = match (last, first) {
		(ContentBlock::Text(last), ContentBlock::Text(first)) => first.text.starts_with(&last.text),
		(ContentBlock::Thinking(last), ContentBlock::Thinking(first)) => first.text.starts_with(&last.text),
		(last, first) => last == first,
	};

	return last_goes_on && start == before;
}

fn append_chunk(transcript: &mut Vec<TranscriptEntry>, marks: &mut TranscriptMarks, chunk: MessageChunk) -> bool {
	let MessageChunk { message, role, content, .. } = chunk;

	let Some((position, held)) = find_message(transcript, &message) else {
		marks.add();
		transcript.push(TranscriptEntry::Message(TranscriptMessage {
			identifier: message,
			role,
			content: vec![content],
			senders: Vec::new(),
		}));

		return true;
	};

	content.append_to(&mut held.content);
	marks.grow(position);

	return true;
}

fn upsert_tool_call(
	transcript: &mut Vec<TranscriptEntry>,
	marks: &mut TranscriptMarks,
	update: ToolCallUpdate,
) -> bool {
	// Every member has its name here, so that the compiler asks for one that Host adds.
	let ToolCallUpdate {
		session: _,
		tool_call,
		parent,
		title,
		command,
		category,
		status,
		content,
		locations,
		started_session,
	} = update;

	let Some((position, held)) = find_tool_call(transcript, &tool_call) else {
		marks.add();
		transcript.push(TranscriptEntry::ToolCall(ToolCall {
			identifier: tool_call,
			parent,
			title: title.unwrap_or_default(),
			command,
			category: category.unwrap_or(ToolCallCategory::Other),
			status: status.unwrap_or(ToolCallStatus::Pending),
			content: content.unwrap_or_default(),
			locations: locations.unwrap_or_default(),
			started_session,
		}));

		return true;
	};

	let mut changed = parent.is_some_and(|parent| return replace(&mut held.parent, Some(parent)));
	changed |= replace_given(&mut held.title, title);
	changed |= command.is_some_and(|command| return replace(&mut held.command, Some(command)));
	changed |= replace_given(&mut held.category, category);
	changed |= replace_given(&mut held.status, status);
	changed |= replace_given(&mut held.content, content);
	changed |= replace_given(&mut held.locations, locations);
	changed |= started_session.is_some_and(|session| return replace(&mut held.started_session, Some(session)));

	if changed {
		marks.rewrite(position);
	}

	return changed;
}

fn upsert_diff(transcript: &mut Vec<TranscriptEntry>, marks: &mut TranscriptMarks, update: DiffUpdate) -> bool {
	let diff = Diff {
		identifier: update.diff,
		tool_call: update.tool_call,
		path: update.path,
		old_text: update.old_text,
		new_text: update.new_text,
	};

	let held = transcript.iter_mut().enumerate().rev().find_map(|(position, entry)| {
		return match entry {
			TranscriptEntry::Diff(held) if held.identifier == diff.identifier => Some((position, held)),
			_ => None,
		};
	});

	let Some((position, held)) = held else {
		marks.add();
		transcript.push(TranscriptEntry::Diff(diff));

		return true;
	};

	let changed = replace(held, diff);

	if changed {
		marks.rewrite(position);
	}

	return changed;
}

/// Replaces the times of the turn that `times.prompt` started, or adds them
/// for a turn that starts.
fn upsert_turn_times(list: &mut Vec<TurnTimes>, times: TurnTimes) -> bool {
	let held = list.iter_mut().rev().find(|held| return held.prompt == times.prompt);

	let Some(held) = held else {
		list.push(times);

		return true;
	};

	return replace(held, times);
}

/// A request that waits for an answer stays in the list. One that was
/// answered or cancelled leaves it for `closed`, because the state holds only
/// the requests that wait (D-0040). A request that closes without having
/// waited in the list is one the snapshot already left out, and changes
/// nothing.
fn apply_permission_request(
	requests: &mut Vec<PermissionRequest>,
	closed: &mut Vec<Ask>,
	update: PermissionRequestUpdate,
) -> bool {
	let request = PermissionRequest {
		identifier: update.request,
		tool_call: update.tool_call,
		title: update.title,
		detail: update.detail,
		characters_left_out: update.characters_left_out,
		content: update.content,
		options: update.options,
		status: update.status,
		selected_option: update.selected_option,
		answered_by: update.answered_by,
	};

	let finished = matches!(request.status, PermissionRequestStatus::Answered | PermissionRequestStatus::Cancelled);
	let position = requests.iter().position(|held| return held.identifier == request.identifier);

	return match (position, finished) {
		(Some(position), true) => {
			requests.remove(position);
			closed.push(Ask::Permission(request));

			true
		}
		(Some(position), false) => replace(&mut requests[position], request),
		(None, true) => false,
		(None, false) => {
			requests.push(request);

			true
		}
	};
}

/// Like [`apply_permission_request`], for the questions of the agent.
fn apply_question(questions: &mut Vec<Question>, closed: &mut Vec<Ask>, update: QuestionUpdate) -> bool {
	let question = Question {
		identifier: update.question,
		title: update.title,
		detail: update.detail,
		characters_left_out: update.characters_left_out,
		input: update.input,
		status: update.status,
		answer: update.answer,
		answered_by: update.answered_by,
	};

	let finished = matches!(question.status, QuestionStatus::Answered | QuestionStatus::Cancelled);
	let position = questions.iter().position(|held| return held.identifier == question.identifier);

	return match (position, finished) {
		(Some(position), true) => {
			questions.remove(position);
			closed.push(Ask::Question(question));

			true
		}
		(Some(position), false) => replace(&mut questions[position], question),
		(None, true) => false,
		(None, false) => {
			questions.push(question);

			true
		}
	};
}
