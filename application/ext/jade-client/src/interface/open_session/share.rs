use super::transcript::TranscriptChanges;
use super::transcript::TranscriptShare;
use crate::Ask;
use crate::SessionReading;
use crate::Status;
use crate::SubscriptionError;
use crate::interface::ListState;
use crate::interface::RequestFailure;
use crate::interface::plain::Plain;
use crate::interface::request::LocalFailure;
use crate::interface::share::Share;
use jade_protocol::ConfigurationOption;
use jade_protocol::PromptQueue;
use jade_protocol::SessionError;
use jade_protocol::SessionSnapshot;
use jade_protocol::SlashCommand;
use jade_protocol::Turn;
use jade_protocol::TurnTimes;
use jade_protocol::Usage;
use jade_protocol::error_code;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;

/// What changed in the session that is open since the last call. A part that is not there did not change.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct OpenSessionChanges {
	pub status: ListState,

	/// Why the session stopped, when its status is `failed`.
	pub failure: Option<RequestFailure>,

	pub transcript: Option<TranscriptChanges>,
	pub turn: Option<CurrentTurn>,

	/// All that the person can change, such as the model. Empty until the agent said what it offers.
	pub options: Option<Vec<ConfigurationOption>>,

	/// All the commands that the agent has, which a message can begin with. Empty until the agent said them.
	pub commands: Option<Vec<SlashCommand>>,

	/// All that waits for the person.
	pub waiting: Option<Vec<Ask>>,

	/// All that the agent says about the context and the cost. What it says now takes the place of all it said before.
	pub usage: Option<Usage>,

	/// All the prompts that wait for the turn to end. One whose turn starts leaves in the change that brings its message.
	pub queue: Option<PromptQueue>,

	/// What stopped waiting since the last call, in order. What waited when the host stopped is not here. The application
	/// itself has the name `Jade`, as the one on a phone does, so whether this one answered is in the outcome of its answer.
	pub closed: Vec<Ask>,
}

/// The turn that runs, or the last one.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct CurrentTurn {
	#[serde(flatten)]
	pub turn: Turn,

	#[serde(flatten)]
	pub times: Option<TurnTimes>,

	/// What stopped the agent, until the agent starts again.
	pub error: Option<SessionError>,
}

/// What the function that follows the open session has of it.
#[derive(Debug, Default)]
pub struct OpenSessionShare {
	status: Option<Status>,
	transcript: TranscriptShare,
	turn: Option<CurrentTurn>,
	options: Option<Vec<ConfigurationOption>>,
	commands: Option<Vec<SlashCommand>>,
	waiting: Option<Vec<Ask>>,
	usage: Option<Usage>,
	queue: Option<PromptQueue>,

	/// How many of the asks that closed it has.
	closed: usize,
}

impl Share for OpenSessionShare {
	type Source = SessionReading;
	type Change = Plain<OpenSessionChanges>;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let is_other_status = self.status.as_ref() != Some(&source.status);

		let mut change = OpenSessionChanges {
			status: ListState::from(&source.status),
			failure: failure_of(&source.status),
			transcript: None,
			turn: None,
			options: None,
			commands: None,
			waiting: None,
			usage: None,
			queue: None,
			closed: source.closed.iter().skip(self.closed).cloned().collect(),
		};

		if let Some(state) = &source.state {
			change.transcript = self.transcript.update(&state.transcript, &source.marks);
			change.turn = changed(&mut self.turn, &CurrentTurn::of(state));
			change.options = changed(&mut self.options, &state.configuration_options);
			change.commands = changed(&mut self.commands, &state.slash_commands);
			change.waiting = changed(&mut self.waiting, &waiting_in(state));
			change.usage = changed(&mut self.usage, &state.usage);
			change.queue = changed(&mut self.queue, &state.queue);
		}

		self.status = Some(source.status.clone());
		self.closed = source.closed.len();

		let is_change = is_other_status
			|| change.transcript.is_some()
			|| change.turn.is_some()
			|| change.options.is_some()
			|| change.commands.is_some()
			|| change.waiting.is_some()
			|| change.usage.is_some()
			|| change.queue.is_some()
			|| !change.closed.is_empty();

		return is_change.then_some(Plain(change));
	}
}

impl CurrentTurn {
	fn of(state: &SessionSnapshot) -> Self {
		return Self {
			turn: state.turn.clone(),
			times: state.turn_times.last().cloned(),
			error: state.details.error.clone(),
		};
	}
}

fn waiting_in(state: &SessionSnapshot) -> Vec<Ask> {
	let requests = state.permission_requests.iter().cloned().map(Ask::Permission);
	let questions = state.questions.iter().cloned().map(Ask::Question);

	return requests.chain(questions).collect();
}

/// Gives what is there now when the function has something else, and keeps that it has it.
fn changed<Part>(held: &mut Option<Part>, now: &Part) -> Option<Part>
where
	Part: Clone + PartialEq,
{
	if held.as_ref() == Some(now) {
		return None;
	}

	*held = Some(now.clone());

	return held.clone();
}

/// Why the session stopped. The host has a topic for each session, so one that it does not have is of a session that is gone.
fn failure_of(status: &Status) -> Option<RequestFailure> {
	let Status::Failed(error) = status else {
		return None;
	};

	let failure = match error {
		SubscriptionError::Rejected(error) if error.code == error_code::UNKNOWN_TOPIC => LocalFailure::SessionNotFound,
		SubscriptionError::Rejected(error) => LocalFailure::Other { message: error.message.clone() },
		SubscriptionError::VersionNotSupported(_) | SubscriptionError::Stopped => LocalFailure::HostAway,
	};

	return Some(failure.into());
}
