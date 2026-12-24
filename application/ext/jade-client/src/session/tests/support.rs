use crate::SubscriptionError;
use crate::session::SessionReading;
use crate::session::keeper::SessionKeeper;
use crate::session::keeper::fail;
use jade_protocol::MessageIdentifier;
use jade_protocol::SessionSnapshot;
use jade_protocol::ToolCall;
use jade_protocol::ToolCallIdentifier;
use jade_protocol::TranscriptEntry;
use jade_protocol::TranscriptMessage;
use jade_protocol::Update;
use serde_json::Value;
use std::error::Error;

pub type TestResult = Result<(), Box<dyn Error>>;

/// A session with a user message, a streaming reply, a running tool call, a
/// diff, a plan, a configuration option, a slash command, usage and a turn.
pub const SNAPSHOT: &str = include_str!("fixtures/snapshot.json");

pub fn value(recorded: &str) -> Result<Value, serde_json::Error> {
	return serde_json::from_str(recorded);
}

pub fn update(value: Value) -> Result<Update, serde_json::Error> {
	return serde_json::from_value(value);
}

/// The recorded snapshot as an update.
pub fn snapshot() -> Result<Update, serde_json::Error> {
	return update(value(SNAPSHOT)?);
}

/// A keeper and a reading that took the recorded snapshot at `sequence`.
pub fn live(sequence: u64) -> Result<(SessionKeeper, SessionReading), Box<dyn Error>> {
	let mut keeper = SessionKeeper::new();
	let mut reading = SessionReading::empty();

	keeper.receive(&mut reading, sequence, snapshot()?);

	return Ok((keeper, reading));
}

/// The topic of a session as a client follows it, for the tests of what the interface makes of it.
pub struct Topic {
	pub reading: SessionReading,
	keeper: SessionKeeper,
}

impl Topic {
	/// A session that waits for its first snapshot.
	pub fn new() -> Self {
		return Self { reading: SessionReading::empty(), keeper: SessionKeeper::new() };
	}

	/// A session that took the recorded snapshot at `sequence`.
	pub fn live(sequence: u64) -> Result<Self, Box<dyn Error>> {
		let (keeper, reading) = live(sequence)?;

		return Ok(Self { reading, keeper });
	}

	/// Takes the update that follows the last one.
	pub fn receive(&mut self, update: Value) -> TestResult {
		let next = self.keeper.sequence().ok_or("the session has no snapshot yet")? + 1;

		return self.receive_at(next, update);
	}

	pub fn receive_at(&mut self, sequence: u64, recorded: Value) -> TestResult {
		self.receive_update(sequence, update(recorded)?);

		return Ok(());
	}

	pub fn receive_update(&mut self, sequence: u64, update: Update) {
		self.keeper.receive(&mut self.reading, sequence, update);
	}

	/// Ends the topic, as when the host refuses it.
	pub fn fail(&mut self, error: SubscriptionError) {
		fail(&mut self.reading, error);
	}
}

pub fn state(reading: &SessionReading) -> Result<&SessionSnapshot, Box<dyn Error>> {
	return Ok(reading.state.as_ref().ok_or("the session has no state yet")?);
}

pub fn message<'a>(reading: &'a SessionReading, identifier: &str) -> Result<&'a TranscriptMessage, Box<dyn Error>> {
	let identifier = MessageIdentifier::new(identifier);

	return state(reading)?
		.transcript
		.iter()
		.find_map(|entry| {
			return match entry {
				TranscriptEntry::Message(message) if message.identifier == identifier => Some(message),
				_ => None,
			};
		})
		.ok_or_else(|| return format!("no message {identifier}").into());
}

pub fn tool_call<'a>(reading: &'a SessionReading, identifier: &str) -> Result<&'a ToolCall, Box<dyn Error>> {
	let identifier = ToolCallIdentifier::new(identifier);

	return state(reading)?
		.transcript
		.iter()
		.find_map(|entry| {
			return match entry {
				TranscriptEntry::ToolCall(tool_call) if tool_call.identifier == identifier => Some(tool_call),
				_ => None,
			};
		})
		.ok_or_else(|| return format!("no tool call {identifier}").into());
}
