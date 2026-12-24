use crate::RequestError;
use jade_protocol::AgentState;
use jade_protocol::PermissionAnswerError;
use jade_protocol::PermissionRequestStatus;
use jade_protocol::QuestionAnswerError;
use jade_protocol::QuestionStatus;
use jade_protocol::SessionCancelError;
use jade_protocol::SessionCreateError;
use jade_protocol::SessionPromptError;
use jade_protocol::SessionSetConfigurationOptionError;
use jade_protocol::SessionSettleError;
use jade_protocol::method::reason;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// Why the host did not do what the person asked.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum RequestFailure {
	/// The host is away, and nothing was sent. The state of the connection says why.
	HostAway,

	/// The host restarted before it answered, so nobody knows whether it did it. The request is not sent again.
	Unanswered,

	SessionNotFound,

	/// No agent runs the session. Its error says why when the agent could not start.
	SessionNotOpen,

	/// A turn runs, and the host takes no prompt before it ends (D-0086).
	TurnRunning,

	ProjectNotFound,

	/// The folder of the project is gone, so no agent can run in it.
	ProjectFolderMissing {
		folder: String,
	},

	/// No plugin of the host has the agent.
	AgentNotFound,

	/// The agent cannot start. The hint is what the person can do about it, in the words of its plugin.
	AgentNotReady {
		state: HostAgentState,

		#[prop(skip_none)]
		hint: Option<String>,
	},

	/// The agent does not offer the model, or the model does not offer the effort.
	ModelNotOffered,

	/// The session has no such option, as before its agent said what it offers.
	OptionNotFound,

	/// The option does not take the value.
	OptionValueInvalid,

	/// The session has no such permission request or question.
	AskNotFound,

	/// The permission request or the question does not wait any more: someone answered it first, or its turn ended.
	AskNotPending {
		status: HostAskStatus,
	},

	/// The permission request or the question does not take the answer.
	AnswerInvalid,

	/// Anything else, in the words of the host or of the library.
	Other {
		reason: String,
	},
}

/// Whether an agent can start. `unknown` is a state of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostAgentState {
	Ready,

	/// Its program is not on the computer of the host.
	Missing,

	/// The person has to sign in to it, with the agent itself.
	SignInRequired,

	/// Its plugin does not support the installed version.
	VersionUnsupported,

	#[default]
	Unknown,
}

/// Where a permission request or a question is. `unknown` is a status of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostAskStatus {
	/// It waits for the person.
	Pending,

	Answered,

	/// The turn ended before anyone answered.
	Cancelled,

	#[default]
	Unknown,
}

impl<E> From<RequestError<E>> for RequestFailure
where
	Self: From<E>,
{
	fn from(error: RequestError<E>) -> Self {
		return match error {
			RequestError::Method(error) => Self::from(error),
			RequestError::HostRestarted | RequestError::Stopped => Self::Unanswered,
			RequestError::VersionNotSupported(_) => Self::HostAway,
			RequestError::Host(error) => Self::Other { reason: error.message },
			RequestError::InvalidParameters(error) | RequestError::InvalidResult(error) => {
				Self::Other { reason: error.to_string() }
			}
		};
	}
}

/// Takes the errors of a method apart into their reasons, each of which has its kind below.
macro_rules! from_reasons {
	($($error:ident { $($reason:ident),+ })+) => {
		$(
			impl From<$error> for RequestFailure {
				fn from(error: $error) -> Self {
					return match error {
						$($error::$reason(reason) => Self::from(reason),)+
					};
				}
			}
		)+
	};
}

from_reasons! {
	SessionCreateError { ProjectNotFound, ProjectFolderMissing, AgentNotFound, AgentNotReady, ModelNotOffered }
	SessionPromptError { SessionNotFound, SessionNotOpen, TurnRunning, ProjectFolderMissing, AgentNotReady }
	SessionCancelError { SessionNotFound, SessionNotOpen }
	SessionSettleError { SessionNotFound }
	SessionSetConfigurationOptionError {
		SessionNotFound,
		SessionNotOpen,
		ConfigurationOptionNotFound,
		ConfigurationOptionValueInvalid,
		ProjectFolderMissing,
		AgentNotReady
	}
	PermissionAnswerError {
		SessionNotFound,
		PermissionRequestNotFound,
		PermissionRequestNotPending,
		PermissionOptionNotFound
	}
	QuestionAnswerError { SessionNotFound, QuestionNotFound, QuestionNotPending, AnswerInvalid }
}

/// The reasons that say no more than their kind.
macro_rules! from_plain_reasons {
	($($reason:ident => $kind:ident,)+) => {
		$(
			impl From<reason::$reason> for RequestFailure {
				fn from(_: reason::$reason) -> Self {
					return Self::$kind;
				}
			}
		)+
	};
}

from_plain_reasons! {
	SessionNotFound => SessionNotFound,
	SessionNotOpen => SessionNotOpen,
	TurnRunning => TurnRunning,
	ProjectNotFound => ProjectNotFound,
	AgentNotFound => AgentNotFound,
	ModelNotOffered => ModelNotOffered,
	ConfigurationOptionNotFound => OptionNotFound,
	ConfigurationOptionValueInvalid => OptionValueInvalid,
	PermissionRequestNotFound => AskNotFound,
	PermissionOptionNotFound => AnswerInvalid,
	QuestionNotFound => AskNotFound,
	AnswerInvalid => AnswerInvalid,
}

impl From<reason::ProjectFolderMissing> for RequestFailure {
	fn from(reason: reason::ProjectFolderMissing) -> Self {
		return Self::ProjectFolderMissing { folder: reason.folder };
	}
}

impl From<reason::AgentNotReady> for RequestFailure {
	fn from(reason: reason::AgentNotReady) -> Self {
		return Self::AgentNotReady { state: HostAgentState::from(&reason.state), hint: reason.hint };
	}
}

impl From<reason::PermissionRequestNotPending> for RequestFailure {
	fn from(reason: reason::PermissionRequestNotPending) -> Self {
		return Self::AskNotPending { status: HostAskStatus::from(&reason.status) };
	}
}

impl From<reason::QuestionNotPending> for RequestFailure {
	fn from(reason: reason::QuestionNotPending) -> Self {
		return Self::AskNotPending { status: HostAskStatus::from(&reason.status) };
	}
}

impl From<&AgentState> for HostAgentState {
	fn from(state: &AgentState) -> Self {
		return match state {
			AgentState::Installed => Self::Ready,
			AgentState::Missing => Self::Missing,
			AgentState::SignInRequired => Self::SignInRequired,
			AgentState::VersionUnsupported => Self::VersionUnsupported,
			AgentState::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&PermissionRequestStatus> for HostAskStatus {
	fn from(status: &PermissionRequestStatus) -> Self {
		return match status {
			PermissionRequestStatus::Pending => Self::Pending,
			PermissionRequestStatus::Answered => Self::Answered,
			PermissionRequestStatus::Cancelled => Self::Cancelled,
			PermissionRequestStatus::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&QuestionStatus> for HostAskStatus {
	fn from(status: &QuestionStatus) -> Self {
		return match status {
			QuestionStatus::Pending => Self::Pending,
			QuestionStatus::Answered => Self::Answered,
			QuestionStatus::Cancelled => Self::Cancelled,
			QuestionStatus::Unknown(_) => Self::Unknown,
		};
	}
}

#[cfg(test)]
mod tests {
	use super::HostAgentState;
	use super::HostAskStatus;
	use super::RequestFailure;
	use crate::RequestError;
	use jade_protocol::AgentIdentifier;
	use jade_protocol::AgentState;
	use jade_protocol::ErrorObject;
	use jade_protocol::PermissionAnswerError;
	use jade_protocol::PermissionRequestIdentifier;
	use jade_protocol::PermissionRequestStatus;
	use jade_protocol::SessionIdentifier;
	use jade_protocol::SessionPromptError;
	use jade_protocol::error_code;
	use jade_protocol::method::reason;

	type PromptError = RequestError<SessionPromptError>;

	#[test]
	fn a_request_that_the_host_did_not_answer_is_told_from_one_that_it_refused() {
		let session = SessionIdentifier::new("session");
		let refused = PromptError::Method(reason::TurnRunning { session }.into());

		assert_eq!(RequestFailure::from(PromptError::HostRestarted), RequestFailure::Unanswered);
		assert_eq!(RequestFailure::from(refused), RequestFailure::TurnRunning);
	}

	#[test]
	fn a_failure_keeps_what_a_text_about_it_needs() {
		let hint = Some("Run `pi login`.".to_owned());
		let not_ready = reason::AgentNotReady {
			agent: AgentIdentifier::new("pi"),
			state: AgentState::SignInRequired,
			hint: hint.clone(),
		};

		let answered = reason::PermissionRequestNotPending {
			session: SessionIdentifier::new("session"),
			request: PermissionRequestIdentifier::new("request"),
			status: PermissionRequestStatus::Answered,
		};

		assert_eq!(
			RequestFailure::from(PromptError::Method(not_ready.into())),
			RequestFailure::AgentNotReady { state: HostAgentState::SignInRequired, hint }
		);

		assert_eq!(
			RequestFailure::from(PermissionAnswerError::from(answered)),
			RequestFailure::AskNotPending { status: HostAskStatus::Answered }
		);
	}

	#[test]
	fn an_error_without_a_kind_keeps_the_words_of_the_host() {
		let error = PromptError::Host(ErrorObject::new(error_code::INTERNAL_ERROR, "the disk is full"));

		assert_eq!(RequestFailure::from(error), RequestFailure::Other { reason: "the disk is full".to_owned() });
	}
}
