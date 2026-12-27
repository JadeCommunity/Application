//! What TSX gets of a session, on recorded updates and no connection.

use super::OpenSessionChanges;
use super::share::OpenSessionShare;
use super::transcript::Piece;
use super::transcript::TranscriptChanges;
use super::transcript::text_of;
use crate::Ask;
use crate::SessionReading;
use crate::SubscriptionError;
use crate::interface::ListState;
use crate::interface::LocalFailure;
use crate::interface::Plain;
use crate::interface::share::Share;
use crate::session::tests::recordings::names;
use crate::session::tests::recordings::recorded;
use crate::session::tests::support::SNAPSHOT;
use crate::session::tests::support::TestResult;
use crate::session::tests::support::Topic;
use crate::session::tests::support::state;
use crate::session::tests::support::value;
use jade_protocol::ContentBlock;
use jade_protocol::ErrorObject;
use jade_protocol::StopReason;
use jade_protocol::ToolCallCategory;
use jade_protocol::TranscriptEntry;
use jade_protocol::TurnState;
use jade_protocol::Usage;
use jade_protocol::error_code;
use nsh_core::element::to_json;
use serde_json::Value;
use serde_json::json;
use std::error::Error;

/// A function of TSX that follows a session.
#[derive(Default)]
struct Follower(OpenSessionShare);

impl Follower {
	/// One that has all of the recorded session.
	fn of(topic: &Topic) -> Self {
		let mut follower = Self::default();
		follower.look(&topic.reading);

		return follower;
	}

	fn look(&mut self, reading: &SessionReading) -> Option<OpenSessionChanges> {
		return self.0.update(reading).map(|Plain(changes)| return changes);
	}
}

fn chunk(kind: &str, text: &str) -> Value {
	return json!({
		"kind": "session/messageChunk",
		"session": "session-1",
		"message": "message-2",
		"role": "assistant",
		"content": { "type": kind, "text": text },
	});
}

/// What changed in the transcript, when nothing else did.
fn transcript(change: Option<OpenSessionChanges>) -> Result<TranscriptChanges, Box<dyn Error>> {
	let change = change.ok_or("nothing changed")?;

	assert_eq!((&change.turn, &change.options, &change.waiting, &change.usage), (&None, &None, &None, &None));
	assert_eq!(change.queue, None);

	return Ok(change.transcript.ok_or("the transcript did not change")?);
}

fn texts(pieces: &[Piece]) -> Vec<(usize, usize, &str)> {
	return pieces
		.iter()
		.map(|piece| return (piece.index, piece.block, text_of(&piece.content)))
		.collect();
}

fn places(changes: &TranscriptChanges) -> Vec<usize> {
	return changes.entries.iter().map(|change| return change.index).collect();
}

/// What TSX does with the changes of a transcript.
fn apply(entries: &mut Vec<TranscriptEntry>, changes: TranscriptChanges) {
	entries.truncate(changes.length);

	for change in changes.entries {
		match entries.get_mut(change.index) {
			Some(entry) => *entry = change.entry,
			None => entries.push(change.entry),
		}
	}

	for piece in changes.pieces {
		let TranscriptEntry::Message(message) = &mut entries[piece.index] else {
			panic!("a piece goes to a message");
		};

		match (message.content.get_mut(piece.block), piece.content) {
			(Some(ContentBlock::Text(held)), ContentBlock::Text(rest)) => held.text.push_str(&rest.text),
			(Some(ContentBlock::Thinking(held)), ContentBlock::Thinking(rest)) => {
				held.text.push_str(&rest.text);
				(held.started_at, held.ended_at) = (rest.started_at, rest.ended_at);
			}
			(None, content) => message.content.push(content),
			(Some(_), _) => panic!("a piece goes on with a block of its kind"),
		}
	}
}

#[test]
fn the_first_changes_are_the_whole_session() -> TestResult {
	let topic = Topic::live(20)?;
	let changes = Follower::default().look(&topic.reading).ok_or("a new follower has nothing")?;

	assert_eq!((changes.status, changes.failure), (ListState::Ready, None));

	let transcript = changes.transcript.ok_or("no transcript")?;
	assert_eq!((transcript.length, places(&transcript)), (4, vec![0, 1, 2, 3]));
	assert_eq!(changes.turn.map(|current| return current.turn.state), Some(TurnState::Running));
	assert_eq!(changes.waiting, Some(Vec::new()));

	let options = changes.options.ok_or("no options")?;
	assert_eq!(options, state(&topic.reading)?.configuration_options);

	let commands = changes.commands.ok_or("no commands")?;
	assert_eq!(commands, state(&topic.reading)?.slash_commands);
	assert!(!commands.is_empty());

	return Ok(());
}

#[test]
fn a_session_without_a_snapshot_says_only_that_it_loads() {
	let mut share = Follower::default();
	let topic = Topic::new();
	let changes = share.look(&topic.reading);

	assert_eq!(
		changes,
		Some(OpenSessionChanges {
			status: ListState::Loading,
			failure: None,
			transcript: None,
			turn: None,
			options: None,
			commands: None,
			waiting: None,
			usage: None,
			queue: None,
			closed: Vec::new(),
		})
	);
	assert_eq!(share.look(&topic.reading), None);
}

#[test]
fn a_piece_of_an_answer_carries_only_its_text() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	topic.receive(chunk("text", "the té"))?;
	let changes = transcript(share.look(&topic.reading))?;
	assert_eq!((texts(&changes.pieces), places(&changes)), (vec![(1, 0, "the té")], vec![]));

	// The pieces that come close together are one.
	topic.receive(chunk("text", "sts"))?;
	topic.receive(chunk("text", " now"))?;
	assert_eq!(texts(&transcript(share.look(&topic.reading))?.pieces), [(1, 0, "sts now")]);

	assert_eq!(share.look(&topic.reading), None);

	return Ok(());
}

#[test]
fn a_piece_of_another_kind_starts_a_block() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	topic.receive(chunk("text", "tests"))?;
	topic.receive(chunk("thinking", "Which ones?"))?;
	topic.receive(chunk("text", "All"))?;

	let changes = transcript(share.look(&topic.reading))?;
	assert_eq!(texts(&changes.pieces), [(1, 0, "tests"), (1, 1, "Which ones?"), (1, 2, "All")]);

	return Ok(());
}

#[test]
fn a_thought_says_how_long_it_took() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	let mut think = |text: &str, times: Value| {
		let mut piece = chunk("thinking", text);
		piece["content"]
			.as_object_mut()
			.ok_or("no content")?
			.append(times.as_object().cloned().as_mut().ok_or("no times")?);
		topic.receive(piece)?;

		let changes = transcript(share.look(&topic.reading))?;

		return Ok::<_, Box<dyn Error>>(serde_json::to_value(&changes.pieces[0].content)?);
	};

	let thought = |text: &str, ended_at: u64| {
		return json!({ "type": "thinking", "text": text, "startedAt": 1000, "endedAt": ended_at });
	};

	assert_eq!(think("Which", json!({ "startedAt": 1000, "endedAt": 1000 }))?, thought("Which", 1000));
	assert_eq!(think(" ones?", json!({ "endedAt": 4200 }))?, thought(" ones?", 4200));

	// Only the time is new.
	assert_eq!(think("", json!({ "endedAt": 5000 }))?, thought("", 5000));

	return Ok(());
}

#[test]
fn a_tool_call_says_which_one_it_runs_in() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	topic.receive(
		json!({ "kind": "session/toolCall", "session": "session-1", "toolCall": "script", "category": "runTools" }),
	)?;
	topic.receive(
		json!({ "kind": "session/toolCall", "session": "session-1", "toolCall": "read", "parent": "script" }),
	)?;

	let changes = transcript(share.look(&topic.reading))?;

	let [TranscriptEntry::ToolCall(script), TranscriptEntry::ToolCall(read)] =
		changes.entries.iter().map(|change| return &change.entry).collect::<Vec<_>>()[..]
	else {
		return Err("a script and the call in it".into());
	};

	assert_eq!((&script.category, &script.parent), (&ToolCallCategory::RunTools, &None));
	assert_eq!(read.parent.as_ref(), Some(&script.identifier));

	return Ok(());
}

#[test]
fn a_message_that_comes_whole_as_it_grows_carries_only_its_new_text() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);
	let message = |text: &str| {
		return json!({
			"kind": "session/message",
			"session": "session-1",
			"message": "message-2",
			"role": "assistant",
			"content": [{ "type": "text", "text": text }],
		});
	};

	topic.receive(message("Running the tests"))?;
	assert_eq!(texts(&transcript(share.look(&topic.reading))?.pieces), [(1, 0, "the tests")]);

	// The agent wrote something else in its place.
	topic.receive(message("Done"))?;
	let changes = transcript(share.look(&topic.reading))?;
	assert_eq!((texts(&changes.pieces), places(&changes)), (vec![], vec![1]));

	return Ok(());
}

#[test]
fn an_entry_that_changed_comes_alone() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	topic.receive(json!({
		"kind": "session/toolCall", "session": "session-1", "toolCall": "tool-1", "status": "completed",
	}))?;

	let changes = transcript(share.look(&topic.reading))?;
	assert_eq!((changes.length, places(&changes)), (4, vec![2]));

	return Ok(());
}

#[test]
fn a_new_snapshot_brings_only_what_is_different() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);
	let mut snapshot = value(SNAPSHOT)?;

	// A host that restarted ended the turn, and lost the last change.
	snapshot["turn"] = json!({ "state": "idle", "stopReason": "hostStopped" });
	snapshot["transcript"][2]["status"] = json!("cancelled");
	snapshot["transcript"].as_array_mut().ok_or("no transcript")?.pop();
	topic.receive_at(90, snapshot)?;

	let changes = share.look(&topic.reading).ok_or("the session changed")?;
	let transcript = changes.transcript.ok_or("the transcript changed")?;
	assert_eq!((transcript.length, places(&transcript)), (3, vec![2]));
	assert_eq!(changes.turn.and_then(|current| return current.turn.stop_reason), Some(StopReason::HostStopped));
	assert_eq!(changes.options, None);

	return Ok(());
}

#[test]
fn a_prompt_leaves_the_queue_in_the_change_that_brings_its_message() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	let prompt = |kind: &str, message: &str| {
		return json!({
			"kind": kind,
			"session": "session-1",
			"message": message,
			"role": "user",
			"content": [{ "type": "text", "text": message }],
		});
	};

	topic.receive(prompt("session/queuedPrompt", "first"))?;
	topic.receive(prompt("session/queuedPrompt", "second"))?;
	topic.receive(json!({
		"kind": "session/queue", "session": "session-1", "prompts": ["second", "first"], "paused": "addedLater",
	}))?;

	let changes = share.0.update(&topic.reading).ok_or("two prompts wait")?;
	let queue = &to_json(&changes)?["queue"];

	assert_eq!((&queue["prompts"][0]["message"], &queue["paused"]), (&json!("second"), &json!("addedLater")));
	assert_eq!(changes.0.transcript, None);

	topic.receive(prompt("session/message", "second"))?;

	let changes = share.look(&topic.reading).ok_or("a prompt started")?;
	let waiting = changes.queue.ok_or("it left the queue")?.prompts;

	assert_eq!(waiting.iter().map(|prompt| return prompt.message.as_str()).collect::<Vec<_>>(), ["first"]);
	assert_eq!(changes.transcript.map(|transcript| return places(&transcript)), Some(vec![4]));

	return Ok(());
}

#[test]
fn a_request_has_what_it_approves_also_when_this_version_cannot_show_all_of_it() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	let content = json!([
		{ "type": "change", "path": "notes.txt", "oldText": "one", "newText": "two", "scope": "everyPlace" },
		{ "type": "change", "path": "new.txt", "newText": "one", "scope": "lines", "charactersLeftOut": 7 },
		{ "type": "plan", "text": "1. Read" },
		{ "type": "table", "rows": [] },
	]);

	topic.receive(json!({
		"kind": "session/permissionRequest",
		"session": "session-1",
		"request": "request-1",
		"title": "Edit notes.txt",
		"detail": "Puts the date in the notes",
		"content": content,
		"options": [],
		"status": "pending",
	}))?;

	let changes = share.0.update(&topic.reading).ok_or("a request came")?;
	let request = &to_json(&changes)?["waiting"][0];

	assert_eq!((&request["kind"], &request["identifier"]), (&json!("permission"), &json!("request-1")));
	assert_eq!((&request["detail"], &request["content"]), (&json!("Puts the date in the notes"), &content));

	return Ok(());
}

/// The host counts what the texts of a request lack beside those of its content
/// (T-0206).
#[test]
fn what_a_permission_or_a_question_lacks_arrives_with_it() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);

	topic.receive(json!({
		"kind": "session/permissionRequest",
		"session": "session-1",
		"request": "request-1",
		"title": "Run ls…",
		"charactersLeftOut": 3,
		"options": [{ "identifier": "allow", "name": "Allow…", "kind": "allowOnce", "charactersLeftOut": 4 }],
		"status": "pending",
	}))?;
	topic.receive(json!({
		"kind": "session/question",
		"session": "session-1",
		"question": "question-1",
		"title": "Which one…",
		"charactersLeftOut": 5,
		"input": {
			"type": "choice",
			"multiple": false,
			"options": [{ "identifier": "one", "label": "One…", "charactersLeftOut": 6 }],
		},
		"status": "pending",
	}))?;

	let changes = to_json(&share.0.update(&topic.reading).ok_or("both came")?)?;
	let [request, question] = [&changes["waiting"][0], &changes["waiting"][1]];

	assert_eq!((&request["charactersLeftOut"], &request["options"][0]["charactersLeftOut"]), (&json!(3), &json!(4)));
	assert_eq!(
		(&question["charactersLeftOut"], &question["input"]["options"][0]["charactersLeftOut"]),
		(&json!(5), &json!(6))
	);

	return Ok(());
}

#[test]
fn a_request_waits_until_a_client_answers_it() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);
	let mut request = json!({
		"kind": "session/permissionRequest",
		"session": "session-1",
		"request": "request-1",
		"title": "Run touch marker.txt",
		"options": [{ "identifier": "allow", "name": "Allow", "kind": "allowOnce" }],
		"status": "pending",
	});

	topic.receive(request.clone())?;
	let changes = share.look(&topic.reading).ok_or("a request came")?;
	assert!(matches!(changes.waiting.as_deref(), Some([Ask::Permission(_)])));

	request["status"] = json!("answered");
	request["selectedOption"] = json!("allow");
	request["answeredBy"] = json!({ "name": "Phone" });
	topic.receive(request)?;

	let changes = share.look(&topic.reading).ok_or("the request closed")?;
	assert_eq!((changes.waiting, changes.transcript), (Some(Vec::new()), None));

	assert_eq!(changes.closed, topic.reading.closed);

	let [Ask::Permission(request)] = changes.closed.as_slice() else {
		return Err("one permission request closed".into());
	};

	assert_eq!(request.selected_option.as_ref().map(ToString::to_string).as_deref(), Some("allow"));
	assert_eq!(share.look(&topic.reading), None);

	return Ok(());
}

#[test]
fn the_usage_comes_whole_when_it_changes() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::default();
	let usage = |share: &mut Follower, topic: &Topic| {
		return share.look(&topic.reading).and_then(|changes| return changes.usage);
	};

	let first = usage(&mut share, &topic).ok_or("the snapshot has the usage")?;
	assert_eq!((first.used_tokens, first.context_window), (Some(1200), Some(200_000)));
	assert_eq!(first.cost.map(|cost| return (cost.amount, cost.currency)), Some((0.01, "USD".to_owned())));

	topic.receive(chunk("text", " now"))?;
	assert_eq!(usage(&mut share, &topic), None);

	// What the agent does not say any more is gone.
	topic.receive(json!({ "kind": "session/usage", "session": "session-1", "usage": { "usedTokens": 5 } }))?;

	assert_eq!(usage(&mut share, &topic), Some(Usage { used_tokens: Some(5), ..Usage::default() }));

	return Ok(());
}

#[test]
fn a_session_that_is_gone_says_so() {
	let mut topic = Topic::new();
	topic.fail(SubscriptionError::Rejected(ErrorObject::new(error_code::UNKNOWN_TOPIC, "no topic")));

	let changes = Follower::default().look(&topic.reading);

	assert_eq!(
		changes.map(|changes| return (changes.status, changes.failure)),
		Some((ListState::Failed, Some(LocalFailure::SessionNotFound.into())))
	);
}

/// The recordings of Claude Code and Pi, with a reader that looks after each update and with slower ones.
#[test]
fn the_changes_of_a_recording_build_its_transcript() -> TestResult {
	for (_, name) in names()? {
		for pause in [1, 2, 7] {
			let mut topic = Topic::new();
			let mut share = Follower::default();
			let mut entries = Vec::new();
			let mut look = |reading: &SessionReading| {
				if let Some(changes) = share.look(reading).and_then(|changes| return changes.transcript) {
					apply(&mut entries, changes);
				}
			};

			for (count, (sequence, update)) in (1..).zip(recorded(&name)?) {
				topic.receive_update(sequence, update);

				if count % pause == 0 {
					look(&topic.reading);
				}
			}

			look(&topic.reading);

			assert_eq!(entries, state(&topic.reading)?.transcript, "{name}, with a look after each {pause} updates");
		}
	}

	return Ok(());
}

#[test]
fn an_image_that_comes_to_a_message_is_a_block_after_the_others() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = Follower::of(&topic);
	let image = json!(
		{ "type": "image", "image": "image-1", "mediaType": "image/png", "length": 68, "width": 30, "height": 20 }
	);

	topic.receive(json!({
		"kind": "session/messageChunk", "session": "session-1", "message": "message-2", "role": "assistant", "content": image,
	}))?;

	let changes = transcript(share.look(&topic.reading))?;
	assert_eq!((places(&changes), changes.pieces.len(), changes.pieces[0].block), (vec![], 1, 1));
	assert_eq!(serde_json::to_value(&changes.pieces[0].content)?, image);

	// The message has the same image when its text goes on.
	topic.receive(chunk("text", "This one"))?;
	assert_eq!(texts(&transcript(share.look(&topic.reading))?.pieces), [(1, 2, "This one")]);

	return Ok(());
}
