use super::ask::HostAsk;
use super::ask::HostClosedAsk;
use super::option::HostOption;
use super::transcript::TranscriptChanges;
use super::transcript::TranscriptShare;
use super::turn::HostTurn;
use super::usage::HostUsage;
use crate::SessionReading;
use crate::SessionStatus;
use crate::SubscriptionError;
use crate::interface::ListState;
use crate::interface::RequestFailure;
use crate::interface::plain::Plain;
use crate::interface::request::LocalFailure;
use crate::interface::share::Share;
use jade_protocol::ConfigurationOption;
use jade_protocol::PermissionRequest;
use jade_protocol::Question;
use jade_protocol::SessionError;
use jade_protocol::SessionSnapshot;
use jade_protocol::Turn;
use jade_protocol::TurnTimes;
use jade_protocol::Usage;
use jade_protocol::error_code;
use nsh_core::prelude::JsObject;

/// What changed in the session that is open since the last call. A part that is not there did not change.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct OpenSessionChanges {
	pub status: Plain<ListState>,

	/// Why the session stopped, when its status is `failed`.
	#[prop(skip_none)]
	pub failure: Option<Plain<RequestFailure>>,

	#[prop(skip_none)]
	pub transcript: Option<TranscriptChanges>,

	#[prop(skip_none)]
	pub turn: Option<HostTurn>,

	/// All that the person can change, such as the model. Empty until the agent said what it offers.
	#[prop(skip_none)]
	pub options: Option<Vec<HostOption>>,

	/// All that waits for the person.
	#[prop(skip_none)]
	pub waiting: Option<Vec<HostAsk>>,

	/// All that the agent says about the context and the cost. What it says now takes the place of all it said before.
	#[prop(skip_none)]
	pub usage: Option<HostUsage>,

	/// What stopped waiting since the last call, in order. What waited when the host stopped is not here.
	pub closed: Vec<HostClosedAsk>,
}

/// What the function that follows the open session has of it.
#[derive(Debug, Default)]
pub struct OpenSessionShare {
	status: Option<SessionStatus>,
	transcript: TranscriptShare,
	turn: Option<TurnParts>,
	options: Option<Vec<ConfigurationOption>>,
	waiting: Option<(Vec<PermissionRequest>, Vec<Question>)>,
	usage: Option<Usage>,

	/// How many of the asks that closed it has.
	closed: usize,
}

/// What a [`HostTurn`] is made of.
type TurnParts = (Turn, Option<TurnTimes>, Option<SessionError>);

impl Share for OpenSessionShare {
	type Source = SessionReading;
	type Change = OpenSessionChanges;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let is_other_status = self.status.as_ref() != Some(&source.status);
		let (status, failure) = status_of(&source.status);

		let mut change = OpenSessionChanges {
			status: Plain(status),
			failure,
			transcript: None,
			turn: None,
			options: None,
			waiting: None,
			usage: None,
			closed: source.closed.iter().skip(self.closed).map(HostClosedAsk::from).collect(),
		};

		if let Some(state) = &source.state {
			change.transcript = self.transcript.update(&state.transcript, &source.marks);
			change.turn = self.update_turn(state);
			change.options = self.update_options(state);
			change.waiting = self.update_waiting(state);
			change.usage = self.update_usage(state);
		}

		self.status = Some(source.status.clone());
		self.closed = source.closed.len();

		let is_change = is_other_status
			|| change.transcript.is_some()
			|| change.turn.is_some()
			|| change.options.is_some()
			|| change.waiting.is_some()
			|| change.usage.is_some()
			|| !change.closed.is_empty();

		return is_change.then_some(change);
	}
}

impl OpenSessionShare {
	fn update_turn(&mut self, state: &SessionSnapshot) -> Option<HostTurn> {
		let times = state.turn_times.last();
		let error = state.details.error.as_ref();

		let is_held = self.turn.as_ref().is_some_and(|(held_turn, held_times, held_error)| {
			return *held_turn == state.turn && held_times.as_ref() == times && held_error.as_ref() == error;
		});

		if is_held {
			return None;
		}

		self.turn = Some((state.turn.clone(), times.cloned(), error.cloned()));

		return Some(HostTurn::new(&state.turn, times, error));
	}

	fn update_options(&mut self, state: &SessionSnapshot) -> Option<Vec<HostOption>> {
		if self.options.as_ref() == Some(&state.configuration_options) {
			return None;
		}

		self.options = Some(state.configuration_options.clone());

		return Some(state.configuration_options.iter().filter_map(HostOption::of).collect());
	}

	fn update_waiting(&mut self, state: &SessionSnapshot) -> Option<Vec<HostAsk>> {
		let is_held = self.waiting.as_ref().is_some_and(|(requests, questions)| {
			return *requests == state.permission_requests && *questions == state.questions;
		});

		if is_held {
			return None;
		}

		self.waiting = Some((state.permission_requests.clone(), state.questions.clone()));

		let requests = state.permission_requests.iter().map(HostAsk::from);
		let questions = state.questions.iter().map(HostAsk::from);

		return Some(requests.chain(questions).collect());
	}

	fn update_usage(&mut self, state: &SessionSnapshot) -> Option<HostUsage> {
		if self.usage.as_ref() == Some(&state.usage) {
			return None;
		}

		self.usage = Some(state.usage.clone());

		return Some(HostUsage::from(&state.usage));
	}
}

fn status_of(status: &SessionStatus) -> (ListState, Option<Plain<RequestFailure>>) {
	return match status {
		SessionStatus::Loading => (ListState::Loading, None),
		SessionStatus::Ready => (ListState::Ready, None),
		SessionStatus::Failed(error) => (ListState::Failed, Some(Plain(failure_of(error).into()))),
	};
}

/// The host has a topic for each session, so one that it does not have is of a session that is gone.
fn failure_of(error: &SubscriptionError) -> LocalFailure {
	return match error {
		SubscriptionError::Rejected(error) if error.code == error_code::UNKNOWN_TOPIC => LocalFailure::SessionNotFound,
		SubscriptionError::Rejected(error) => LocalFailure::Other { message: error.message.clone() },
		SubscriptionError::VersionNotSupported(_) | SubscriptionError::Stopped => LocalFailure::HostAway,
	};
}
