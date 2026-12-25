//! What TSX gets of a session, on recorded updates and no connection.

use super::HostAsk;
use super::HostBlock;
use super::HostBlockKind;
use super::HostChangeScope;
use super::HostClosedAsk;
use super::HostContextPart;
use super::HostContextPartKind;
use super::HostEntry;
use super::HostMessageImage;
use super::HostPermissionContent;
use super::HostPiece;
use super::HostStopReason;
use super::HostToolCategory;
use super::HostTurnState;
use super::HostUsage;
use super::OpenSessionChanges;
use super::TranscriptChanges;
use super::share::OpenSessionShare;
use crate::SessionReading;
use crate::SubscriptionError;
use crate::interface::HostAskStatus;
use crate::interface::ListState;
use crate::interface::LocalFailure;
use crate::interface::plain::Plain;
use crate::interface::share::Share;
use crate::session::tests::recordings::names;
use crate::session::tests::recordings::recorded;
use crate::session::tests::support::SNAPSHOT;
use crate::session::tests::support::TestResult;
use crate::session::tests::support::Topic;
use crate::session::tests::support::state;
use crate::session::tests::support::value;
use jade_protocol::ErrorObject;
use jade_protocol::error_code;
use serde_json::Value;
use serde_json::json;
use std::error::Error;

/// A function of TSX that follows the recorded session, and has all of it.
fn follower(topic: &Topic) -> OpenSessionShare {
	let mut share = OpenSessionShare::default();
	share.update(&topic.reading);

	return share;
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

	return Ok(change.transcript.ok_or("the transcript did not change")?);
}

fn texts(pieces: &[HostPiece]) -> Vec<(u32, u32, &str)> {
	return pieces
		.iter()
		.map(|piece| return (piece.index, piece.block, piece.text.as_str()))
		.collect();
}

fn places(changes: &TranscriptChanges) -> Vec<u32> {
	return changes.entries.iter().map(|change| return change.index).collect();
}

/// What TSX does with the changes of a transcript.
fn apply(entries: &mut Vec<HostEntry>, changes: TranscriptChanges) {
	entries.truncate(changes.length as usize);

	for change in changes.entries {
		match entries.get_mut(change.index as usize) {
			Some(entry) => *entry = change.entry,
			None => entries.push(change.entry),
		}
	}

	for piece in changes.pieces {
		let HostEntry::Message { blocks, .. } = &mut entries[piece.index as usize] else {
			panic!("a piece goes to a message");
		};

		match blocks.get_mut(piece.block as usize) {
			Some(block) => {
				block.text.push_str(&piece.text);
				block.thought_milliseconds = piece.thought_milliseconds;
			}
			None => blocks.push(HostBlock {
				kind: piece.kind,
				text: piece.text,
				image: None,
				thought_milliseconds: piece.thought_milliseconds,
			}),
		}
	}
}

#[test]
fn the_first_changes_are_the_whole_session() -> TestResult {
	let topic = Topic::live(20)?;
	let changes = OpenSessionShare::default()
		.update(&topic.reading)
		.ok_or("a new follower has nothing")?;

	assert_eq!((changes.status, changes.failure), (Plain(ListState::Ready), None));

	let transcript = changes.transcript.ok_or("no transcript")?;
	assert_eq!((transcript.length, places(&transcript)), (4, vec![0, 1, 2, 3]));
	assert_eq!(changes.turn.map(|turn| return turn.state), Some(HostTurnState::Running));
	assert_eq!(changes.waiting, Some(Vec::new()));

	let options = changes.options.ok_or("no options")?;
	assert_eq!((options[0].identifier.as_str(), options[0].value.as_str()), ("model", "haiku"));

	return Ok(());
}

#[test]
fn a_session_without_a_snapshot_says_only_that_it_loads() {
	let mut share = OpenSessionShare::default();
	let topic = Topic::new();
	let changes = share.update(&topic.reading);

	assert_eq!(
		changes,
		Some(OpenSessionChanges {
			status: Plain(ListState::Loading),
			failure: None,
			transcript: None,
			turn: None,
			options: None,
			waiting: None,
			usage: None,
			closed: Vec::new(),
		})
	);
	assert_eq!(share.update(&topic.reading), None);
}

#[test]
fn a_piece_of_an_answer_carries_only_its_text() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(chunk("text", "the té"))?;
	let changes = transcript(share.update(&topic.reading))?;
	assert_eq!((texts(&changes.pieces), places(&changes)), (vec![(1, 0, "the té")], vec![]));

	// The pieces that come close together are one.
	topic.receive(chunk("text", "sts"))?;
	topic.receive(chunk("text", " now"))?;
	assert_eq!(texts(&transcript(share.update(&topic.reading))?.pieces), [(1, 0, "sts now")]);

	assert_eq!(share.update(&topic.reading), None);

	return Ok(());
}

#[test]
fn a_piece_of_another_kind_starts_a_block() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(chunk("text", "tests"))?;
	topic.receive(chunk("thinking", "Which ones?"))?;
	topic.receive(chunk("text", "All"))?;

	let changes = transcript(share.update(&topic.reading))?;
	assert_eq!(texts(&changes.pieces), [(1, 0, "tests"), (1, 1, "Which ones?"), (1, 2, "All")]);

	return Ok(());
}

#[test]
fn a_thought_says_how_long_it_took() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	let mut think = |text: &str, times: Value| {
		let mut piece = chunk("thinking", text);
		piece["content"]
			.as_object_mut()
			.ok_or("no content")?
			.append(times.as_object().cloned().as_mut().ok_or("no times")?);
		topic.receive(piece)?;

		let changes = transcript(share.update(&topic.reading))?;
		let pieces = changes
			.pieces
			.into_iter()
			.map(|piece| return (piece.text, piece.thought_milliseconds));

		return Ok::<_, Box<dyn Error>>(pieces.collect::<Vec<_>>());
	};

	assert_eq!(think("Which", json!({ "startedAt": 1000, "endedAt": 1000 }))?, [("Which".to_owned(), Some(0))]);
	assert_eq!(think(" ones?", json!({ "endedAt": 4200 }))?, [(" ones?".to_owned(), Some(3200))]);

	// Only the time is new.
	assert_eq!(think("", json!({ "endedAt": 5000 }))?, [(String::new(), Some(4000))]);

	return Ok(());
}

#[test]
fn a_tool_call_says_which_one_it_runs_in() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(
		json!({ "kind": "session/toolCall", "session": "session-1", "toolCall": "script", "category": "runTools" }),
	)?;
	topic.receive(
		json!({ "kind": "session/toolCall", "session": "session-1", "toolCall": "read", "parent": "script" }),
	)?;

	let changes = transcript(share.update(&topic.reading))?;

	let [
		HostEntry::ToolCall { category: HostToolCategory::RunTools, parent: None, .. },
		HostEntry::ToolCall { parent: Some(parent), .. },
	] = changes.entries.iter().map(|change| return &change.entry).collect::<Vec<_>>()[..]
	else {
		return Err("a script and the call in it".into());
	};

	assert_eq!(parent, "script");

	return Ok(());
}

#[test]
fn a_message_that_comes_whole_as_it_grows_carries_only_its_new_text() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);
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
	assert_eq!(texts(&transcript(share.update(&topic.reading))?.pieces), [(1, 0, "the tests")]);

	// The agent wrote something else in its place.
	topic.receive(message("Done"))?;
	let changes = transcript(share.update(&topic.reading))?;
	assert_eq!((texts(&changes.pieces), places(&changes)), (vec![], vec![1]));

	return Ok(());
}

#[test]
fn an_entry_that_changed_comes_alone() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(json!({
		"kind": "session/toolCall", "session": "session-1", "toolCall": "tool-1", "status": "completed",
	}))?;

	let changes = transcript(share.update(&topic.reading))?;
	assert_eq!((changes.length, places(&changes)), (4, vec![2]));

	return Ok(());
}

#[test]
fn a_new_snapshot_brings_only_what_is_different() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);
	let mut snapshot = value(SNAPSHOT)?;

	// A host that restarted ended the turn, and lost the last change.
	snapshot["turn"] = json!({ "state": "idle", "stopReason": "hostStopped" });
	snapshot["transcript"][2]["status"] = json!("cancelled");
	snapshot["transcript"].as_array_mut().ok_or("no transcript")?.pop();
	topic.receive_at(90, snapshot)?;

	let changes = share.update(&topic.reading).ok_or("the session changed")?;
	let transcript = changes.transcript.ok_or("the transcript changed")?;
	assert_eq!((transcript.length, places(&transcript)), (3, vec![2]));
	assert_eq!(changes.turn.and_then(|turn| return turn.stop_reason), Some(HostStopReason::HostStopped));
	assert_eq!(changes.options, None);

	return Ok(());
}

#[test]
fn a_request_has_what_it_approves_also_when_this_version_cannot_show_all_of_it() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(json!({
		"kind": "session/permissionRequest",
		"session": "session-1",
		"request": "request-1",
		"title": "Edit notes.txt",
		"detail": "Puts the date in the notes",
		"content": [
			{ "type": "change", "path": "notes.txt", "oldText": "one", "newText": "two", "scope": "everyPlace" },
			{ "type": "change", "path": "new.txt", "newText": "one", "scope": "lines", "charactersLeftOut": 7 },
			{ "type": "plan", "text": "1. Read" },
			{ "type": "arguments", "text": "{}", "charactersLeftOut": 3 },
			{ "type": "table", "rows": [] },
		],
		"options": [],
		"status": "pending",
	}))?;

	let changes = share.update(&topic.reading).ok_or("a request came")?;

	let Some([HostAsk::Permission { detail, content, .. }]) = changes.waiting.as_deref() else {
		return Err("one permission request waits".into());
	};

	let change = |path: &str, old: Option<&str>, new: &str, scope, characters_left_out| {
		return HostPermissionContent::Change {
			path: path.to_owned(),
			old_text: old.map(str::to_owned),
			new_text: new.to_owned(),
			scope,
			characters_left_out,
		};
	};

	assert_eq!(detail.as_deref(), Some("Puts the date in the notes"));

	assert_eq!(
		content.as_slice(),
		[
			change("notes.txt", Some("one"), "two", HostChangeScope::EveryPlace, None),
			change("new.txt", None, "one", HostChangeScope::Unknown, Some(7)),
			HostPermissionContent::Plan { text: "1. Read".to_owned(), characters_left_out: None },
			HostPermissionContent::Arguments { text: "{}".to_owned(), characters_left_out: Some(3) },
			HostPermissionContent::Unknown,
		]
	);

	return Ok(());
}

#[test]
fn a_request_waits_until_a_client_answers_it() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);
	let mut request = json!({
		"kind": "session/permissionRequest",
		"session": "session-1",
		"request": "request-1",
		"title": "Run touch marker.txt",
		"options": [{ "identifier": "allow", "name": "Allow", "kind": "allowOnce" }],
		"status": "pending",
	});

	topic.receive(request.clone())?;
	let changes = share.update(&topic.reading).ok_or("a request came")?;
	assert!(matches!(changes.waiting.as_deref(), Some([HostAsk::Permission { .. }])));

	request["status"] = json!("answered");
	request["selectedOption"] = json!("allow");
	request["answeredBy"] = json!({ "name": "Phone" });
	topic.receive(request)?;

	let changes = share.update(&topic.reading).ok_or("the request closed")?;
	assert_eq!((changes.waiting, changes.transcript), (Some(Vec::new()), None));

	let [HostClosedAsk::Permission { status, answered_by, option, .. }] = changes.closed.as_slice() else {
		return Err("one permission request closed".into());
	};

	assert_eq!((*status, answered_by.as_deref()), (HostAskStatus::Answered, Some("Phone")));
	assert_eq!(option.as_ref().map(|option| return option.name.as_str()), Some("Allow"));
	assert_eq!(share.update(&topic.reading), None);

	return Ok(());
}

#[test]
fn the_usage_comes_whole_when_it_changes() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = OpenSessionShare::default();
	let usage = |share: &mut OpenSessionShare, topic: &Topic| {
		return share.update(&topic.reading).and_then(|changes| return changes.usage);
	};

	let first = usage(&mut share, &topic).ok_or("the snapshot has the usage")?;
	assert_eq!((first.used_tokens, first.context_window), (Some(1200), Some(200_000)));
	assert_eq!(first.cost.map(|cost| return (cost.amount, cost.currency)), Some((0.01, "USD".to_owned())));

	topic.receive(chunk("text", " now"))?;
	assert_eq!(usage(&mut share, &topic), None);

	// What the agent does not say any more is gone.
	topic.receive(json!({ "kind": "session/usage", "session": "session-1", "usage": { "usedTokens": 5 } }))?;

	assert_eq!(
		usage(&mut share, &topic),
		Some(HostUsage { used_tokens: Some(5), context_window: None, cost: None, parts: None })
	);

	return Ok(());
}

#[test]
fn the_usage_has_the_parts_of_the_context_in_the_order_of_the_agent() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(json!({
		"kind": "session/usage",
		"session": "session-1",
		"usage": {
			"usedTokens": 60,
			"parts": [
				{ "kind": "toolUses", "tokens": 30, "estimated": true },
				{ "kind": "systemPrompt", "tokens": 20 },
				{ "kind": "memories", "name": "Memories", "tokens": 10 },
			],
		},
	}))?;

	let usage = share.update(&topic.reading).and_then(|changes| return changes.usage);
	let part = |kind, name: Option<&str>, tokens, estimated| {
		return HostContextPart { kind, name: name.map(ToOwned::to_owned), tokens, estimated };
	};

	assert_eq!(
		usage.and_then(|usage| return usage.parts),
		Some(vec![
			part(HostContextPartKind::ToolUses, None, 30, true),
			part(HostContextPartKind::SystemPrompt, None, 20, false),
			// A kind of a newer host keeps the name that it comes with.
			part(HostContextPartKind::Other, Some("Memories"), 10, false),
		])
	);

	return Ok(());
}

#[test]
fn a_session_that_is_gone_says_so() {
	let mut topic = Topic::new();
	topic.fail(SubscriptionError::Rejected(ErrorObject::new(error_code::UNKNOWN_TOPIC, "no topic")));

	let changes = OpenSessionShare::default().update(&topic.reading);

	assert_eq!(
		changes.map(|changes| return (changes.status, changes.failure)),
		Some((Plain(ListState::Failed), Some(Plain(LocalFailure::SessionNotFound.into()))))
	);
}

/// The recordings of Claude Code and Pi, with a reader that looks after each update and with slower ones.
#[test]
fn the_changes_of_a_recording_build_its_transcript() -> TestResult {
	for (_, name) in names()? {
		for pause in [1, 2, 7] {
			let mut topic = Topic::new();
			let mut share = OpenSessionShare::default();
			let mut entries = Vec::new();
			let mut look = |reading: &SessionReading| {
				if let Some(changes) = share.update(reading).and_then(|changes| return changes.transcript) {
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

			let expected: Vec<HostEntry> = state(&topic.reading)?.transcript.iter().map(HostEntry::from).collect();
			assert_eq!(entries, expected, "{name}, with a look after each {pause} updates");
		}
	}

	return Ok(());
}

#[test]
fn an_image_of_a_message_comes_with_its_size_and_no_bytes() -> TestResult {
	let mut topic = Topic::live(20)?;
	let mut share = follower(&topic);

	topic.receive(json!({
		"kind": "session/message",
		"session": "session-1",
		"message": "message-9",
		"role": "user",
		"content": [
			{ "type": "image", "image": "image-1", "mediaType": "image/png", "length": 68, "width": 30, "height": 20 },
			{ "type": "text", "text": "What is this?" },
		],
	}))?;

	let changes = transcript(share.update(&topic.reading))?;

	let HostEntry::Message { blocks, .. } = &changes.entries[0].entry else {
		return Err("the entry is a message".into());
	};

	assert_eq!(blocks[0].kind, HostBlockKind::Image);
	assert_eq!(blocks[0].image, Some(HostMessageImage { identifier: "image-1".to_owned(), width: 30, height: 20 }));
	assert_eq!((blocks[1].kind, blocks[1].image.as_ref()), (HostBlockKind::Text, None));

	return Ok(());
}
