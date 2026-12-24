use jade_protocol::SessionError;
use jade_protocol::StopReason;
use jade_protocol::Turn;
use jade_protocol::TurnState;
use jade_protocol::TurnTimes;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// The turn that runs, or the last one.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostTurn {
	pub state: HostTurnState,

	/// Why the last turn ended, when none runs and the agent said it.
	#[prop(skip_none)]
	pub stop_reason: Option<HostStopReason>,

	/// When it started, in milliseconds since the start of 1970.
	#[prop(skip_none)]
	pub started_at: Option<u64>,

	/// When it ended. A turn that the host did not see end has none.
	#[prop(skip_none)]
	pub ended_at: Option<u64>,

	/// What stopped the agent, until the agent starts again.
	#[prop(skip_none)]
	pub error: Option<HostSessionError>,
}

/// What a session does. `unknown` is a state of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostTurnState {
	Running,

	/// The agent waits for an answer to what it asked.
	WaitingForAnswer,

	Idle,

	#[default]
	Unknown,
}

/// Why a turn ended. `unknown` is a reason of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostStopReason {
	/// The agent finished.
	TurnEnded,

	/// The agent reached one of its limits, such as that of tokens.
	LimitReached,

	/// The agent refused to go on.
	Refused,

	/// The person cancelled it.
	Cancelled,

	/// The process of the agent ended meanwhile.
	AgentExited,

	/// The host stopped meanwhile.
	HostStopped,

	#[default]
	Unknown,
}

/// What stopped the agent of a session.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostSessionError {
	/// What went wrong, in the words of the host.
	pub message: String,

	/// The last lines that the agent wrote to its standard error, oldest first.
	pub standard_error: Vec<String>,
}

impl HostTurn {
	pub(super) fn new(turn: &Turn, times: Option<&TurnTimes>, error: Option<&SessionError>) -> Self {
		return Self {
			state: HostTurnState::from(&turn.state),
			stop_reason: turn.stop_reason.as_ref().map(HostStopReason::from),
			started_at: times.map(|times| return times.started_at.0),
			ended_at: times.and_then(|times| return times.ended_at).map(|ended_at| return ended_at.0),
			error: error.map(HostSessionError::from),
		};
	}
}

impl From<&TurnState> for HostTurnState {
	fn from(state: &TurnState) -> Self {
		return match state {
			TurnState::Running => Self::Running,
			TurnState::WaitingForAnswer => Self::WaitingForAnswer,
			TurnState::Idle => Self::Idle,
			TurnState::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&StopReason> for HostStopReason {
	fn from(reason: &StopReason) -> Self {
		return match reason {
			StopReason::TurnEnded => Self::TurnEnded,
			StopReason::LimitReached => Self::LimitReached,
			StopReason::Refused => Self::Refused,
			StopReason::Cancelled => Self::Cancelled,
			StopReason::AgentExited => Self::AgentExited,
			StopReason::HostStopped => Self::HostStopped,
			StopReason::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&SessionError> for HostSessionError {
	fn from(error: &SessionError) -> Self {
		return Self { message: error.message.clone(), standard_error: error.standard_error.clone() };
	}
}
