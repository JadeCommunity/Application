use crate::Client;
use jade_protocol::PermissionContent;
use jade_protocol::PermissionRequest;
use jade_protocol::PermissionRequestStatus;
use jade_protocol::QuestionStatus;
use jade_protocol::SessionIdentifier;
use jade_protocol::SessionSnapshot;
use jade_protocol::StopReason;
use jade_protocol::ToolCallCategory;
use jade_protocol::Topic;
use jade_protocol::TranscriptEntry;
use jade_protocol::TurnState;
use jade_protocol::Update;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use std::time::Duration;
use tokio::time::timeout;

/// How long the host has for a summary. The notifications of the other sessions wait for it.
const PATIENCE: Duration = Duration::from_secs(3);

/// What a notification says of a session, which the list of sessions does not have. It holds no text of the agent and none
/// of the person, because a notification can show on a locked screen.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct SessionSummary {
	pub turn: TurnState,

	/// Why the last turn ended. An agent can leave it out, as when the turn failed.
	#[serde(rename = "stopReason")]
	pub stop_reason: Option<StopReason>,

	/// What waits for the person, the permission requests first.
	pub waiting: Vec<AskSummary>,

	/// How many prompts wait in the queue.
	pub queued: usize,
}

/// What an agent asks the person for, without its words.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AskSummary {
	Question,

	/// The permission to change files.
	Change,

	/// The permission to run a command.
	Command,

	/// The permission to carry out a plan.
	Plan,

	/// Any other permission.
	Permission,
}

impl SessionSummary {
	/// Asks the host for a session once. There is none when the host does not have the session, and when it does not answer
	/// within 3 seconds, as while it is away.
	pub async fn read(client: &Client, session: SessionIdentifier) -> Option<Self> {
		return timeout(PATIENCE, Self::wait(client, session)).await.ok().flatten();
	}

	async fn wait(client: &Client, session: SessionIdentifier) -> Option<Self> {
		let mut updates = client.subscribe(Topic::Session(session), None);

		// The host starts a subscription with a snapshot.
		loop {
			if let Update::SessionSnapshot(snapshot) = updates.next().await.ok()?.payload {
				return Some(Self::of(&snapshot));
			}
		}
	}

	fn of(session: &SessionSnapshot) -> Self {
		let requests = session
			.permission_requests
			.iter()
			.filter(|request| return request.status == PermissionRequestStatus::Pending)
			.map(|request| return AskSummary::of(request, &session.transcript));

		let questions = session
			.questions
			.iter()
			.filter(|question| return question.status == QuestionStatus::Pending)
			.map(|_| return AskSummary::Question);

		return Self {
			turn: session.turn.state.clone(),
			stop_reason: session.turn.stop_reason.clone(),
			waiting: requests.chain(questions).collect(),
			queued: session.queue.prompts.len(),
		};
	}
}

impl AskSummary {
	fn of(request: &PermissionRequest, transcript: &[TranscriptEntry]) -> Self {
		for content in &request.content {
			match content {
				PermissionContent::Plan(_) => return Self::Plan,
				PermissionContent::Change(_) => return Self::Change,
				_ => {}
			}
		}

		let category = transcript.iter().rev().find_map(|entry| match entry {
			TranscriptEntry::ToolCall(call) if Some(&call.identifier) == request.tool_call.as_ref() => {
				return Some(&call.category);
			}
			_ => return None,
		});

		return match category {
			Some(ToolCallCategory::Execute) => Self::Command,
			Some(ToolCallCategory::Edit | ToolCallCategory::Delete | ToolCallCategory::Move) => Self::Change,
			_ => Self::Permission,
		};
	}
}

#[cfg(test)]
mod tests {
	use super::AskSummary;
	use super::SessionSummary;
	use crate::session::tests::support::SNAPSHOT;
	use crate::session::tests::support::value;
	use jade_protocol::SessionSnapshot;
	use serde_json::Value;
	use serde_json::json;
	use std::error::Error;

	/// The recorded session, which has a tool call that runs a command, with other parts.
	fn summarize(parts: &Value) -> Result<SessionSummary, Box<dyn Error>> {
		let mut snapshot = value(SNAPSHOT)?;
		let held = snapshot.as_object_mut().ok_or("the snapshot is no object")?;

		held.extend(parts.as_object().ok_or("the parts are no object")?.clone());

		return Ok(SessionSummary::of(&serde_json::from_value::<SessionSnapshot>(snapshot)?));
	}

	fn permission(identifier: &str, tool_call: &str, content: &Value) -> Value {
		return json!({
			"identifier": identifier,
			"toolCall": tool_call,
			"title": "Run rm -rf secret",
			"content": content,
			"options": [],
			"status": "pending",
		});
	}

	fn tool_call(identifier: &str, category: &str) -> Value {
		return json!({
			"type": "toolCall",
			"identifier": identifier,
			"title": "Run rm -rf secret",
			"category": category,
			"status": "pending",
			"content": [],
			"locations": [],
		});
	}

	#[test]
	fn what_an_agent_asks_has_a_kind_and_none_of_its_words() -> Result<(), Box<dyn Error>> {
		let change = json!([{ "type": "change", "path": "secret.txt", "newText": "secret", "scope": "wholeFile" }]);
		let plan = json!([{ "type": "plan", "text": "secret" }]);

		let summary = summarize(&json!({
			"transcript": [tool_call("command", "execute"), tool_call("move", "move"), tool_call("read", "read")],
			"permissionRequests": [
				permission("1", "command", &json!([])),
				permission("2", "move", &json!([])),
				permission("3", "read", &json!([])),
				permission("4", "command", &change),
				permission("5", "gone", &plan),
				permission("6", "gone", &json!([])),
			],
			"questions": [
				{ "identifier": "7", "title": "secret?", "input": { "type": "confirmation" }, "status": "pending" },
			],
		}))?;

		assert_eq!(
			summary.waiting,
			[
				AskSummary::Command,
				AskSummary::Change,
				AskSummary::Permission,
				AskSummary::Change,
				AskSummary::Plan,
				AskSummary::Permission,
				AskSummary::Question,
			],
		);
		assert!(!serde_json::to_string(&summary)?.contains("secret"));

		return Ok(());
	}

	#[test]
	fn an_ending_has_its_reason_and_what_waits_after_it() -> Result<(), Box<dyn Error>> {
		let queue = json!({
			"prompts": [{ "message": "1", "content": [{ "type": "text", "text": "Go on." }] }],
			"paused": "turnNotFinished",
		});

		let failed = summarize(&json!({ "turn": { "state": "idle" }, "queue": queue }))?;
		assert_eq!((failed.stop_reason, failed.queued), (None, 1));

		let finished = summarize(&json!({ "turn": { "state": "idle", "stopReason": "turnEnded" } }))?;
		assert_eq!(serde_json::to_value(&finished)?["stopReason"], "turnEnded");

		return Ok(());
	}
}
