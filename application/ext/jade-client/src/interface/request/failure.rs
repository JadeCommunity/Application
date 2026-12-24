use crate::RequestError;
use crate::interface::HostAgentState;
use jade_protocol::PermissionAnswerError;
use jade_protocol::PermissionRequestStatus;
use jade_protocol::ProjectAddError;
use jade_protocol::ProjectRemoveError;
use jade_protocol::ProjectRenameError;
use jade_protocol::QuestionAnswerError;
use jade_protocol::QuestionStatus;
use jade_protocol::SessionCancelError;
use jade_protocol::SessionCreateError;
use jade_protocol::SessionPromptError;
use jade_protocol::SessionReadImageError;
use jade_protocol::SessionSetConfigurationOptionError;
use jade_protocol::SessionSettleError;
use jade_protocol::SettingSetError;
use jade_protocol::error_code;
use jade_protocol::method::NoError;
use jade_protocol::method::SessionBringBackError;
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

	/// The host stops, and did not take the request (T-0158). The next host takes it.
	HostStopping,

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

	/// The computer of the host has no such folder.
	FolderNotFound {
		folder: String,
	},

	/// The name has no letter in it.
	NameEmpty,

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

	/// The agent does not offer the mode.
	ModeNotOffered,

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

	/// The host has no such plugin any more.
	PluginNotFound,

	/// The plugin has no such setting any more.
	SettingNotFound,

	/// The configuration file of the host sets the setting, so nobody can change it here.
	SettingSetInFile,

	/// The setting does not take the value.
	SettingValueInvalid {
		/// Why, in the words of the host.
		problem: String,
	},

	/// The model of the session takes no images.
	ImagesNotTaken,

	/// The model of the session takes images, and none of the type of this one. `position` is the place of the image in the
	/// prompt, from 0, here and in the next two.
	ImageTypeNotTaken {
		position: u32,
	},

	/// An image has more bytes than the host takes.
	ImageTooLarge {
		position: u32,
	},

	/// An image is damaged, or its file is gone.
	ImageInvalid {
		position: u32,
	},

	/// The text and the images of a prompt are too long together.
	PromptTooLarge,

	/// The host does not have the image any more.
	ImageNotFound,

	/// What was asked, or the answer to it, does not fit in a message of the protocol.
	MessageTooLong,

	/// Anything else, in the words of the host or of the library.
	Other {
		reason: String,
	},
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
			RequestError::Host(error) if error.code == error_code::MESSAGE_TOO_LONG => Self::MessageTooLong,
			RequestError::Host(error) => Self::Other { reason: error.message },
			RequestError::InvalidParameters(error) | RequestError::InvalidResult(error) => {
				Self::Other { reason: error.to_string() }
			}
		};
	}
}

impl From<NoError> for RequestFailure {
	// Nothing makes such an error, and its type does not say so outside of its crate.
	fn from(error: NoError) -> Self {
		return Self::Other { reason: error.to_string() };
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
	SessionCreateError {
		ProjectNotFound,
		ProjectFolderMissing,
		AgentNotFound,
		AgentNotReady,
		ModelNotOffered,
		ModeNotOffered,
		HostStopping
	}
	SessionPromptError {
		SessionNotFound,
		SessionNotOpen,
		TurnRunning,
		ProjectFolderMissing,
		AgentNotReady,
		HostStopping,
		ImagesNotTaken,
		ImageTypeNotTaken,
		ImageTooLarge,
		ImageInvalid,
		PromptTooLarge
	}
	SessionReadImageError { SessionNotFound, ImageNotFound }
	SessionCancelError { SessionNotFound, SessionNotOpen }
	SessionSettleError { SessionNotFound }
	SessionBringBackError { SessionNotFound }
	SessionSetConfigurationOptionError {
		SessionNotFound,
		SessionNotOpen,
		ConfigurationOptionNotFound,
		ConfigurationOptionValueInvalid,
		ProjectFolderMissing,
		AgentNotReady,
		HostStopping
	}
	PermissionAnswerError {
		SessionNotFound,
		PermissionRequestNotFound,
		PermissionRequestNotPending,
		PermissionOptionNotFound
	}
	QuestionAnswerError { SessionNotFound, QuestionNotFound, QuestionNotPending, AnswerInvalid }
	ProjectAddError { FolderNotFound, NameEmpty }
	ProjectRenameError { ProjectNotFound, NameEmpty }
	ProjectRemoveError { ProjectNotFound }
	SettingSetError { PluginNotFound, SettingNotFound, SettingSetInFile, SettingValueInvalid }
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
	HostStopping => HostStopping,
	SessionNotFound => SessionNotFound,
	SessionNotOpen => SessionNotOpen,
	TurnRunning => TurnRunning,
	ProjectNotFound => ProjectNotFound,
	NameEmpty => NameEmpty,
	AgentNotFound => AgentNotFound,
	ModelNotOffered => ModelNotOffered,
	ModeNotOffered => ModeNotOffered,
	ConfigurationOptionNotFound => OptionNotFound,
	ConfigurationOptionValueInvalid => OptionValueInvalid,
	PermissionRequestNotFound => AskNotFound,
	PermissionOptionNotFound => AnswerInvalid,
	QuestionNotFound => AskNotFound,
	AnswerInvalid => AnswerInvalid,
	PluginNotFound => PluginNotFound,
	SettingNotFound => SettingNotFound,
	SettingSetInFile => SettingSetInFile,
	ImagesNotTaken => ImagesNotTaken,
	PromptTooLarge => PromptTooLarge,
	ImageNotFound => ImageNotFound,
}

/// The reasons that say which image of a prompt they are about.
macro_rules! from_image_reasons {
	($($reason:ident,)+) => {
		$(
			impl From<reason::$reason> for RequestFailure {
				fn from(reason: reason::$reason) -> Self {
					return Self::$reason { position: u32::try_from(reason.position).unwrap_or(u32::MAX) };
				}
			}
		)+
	};
}

from_image_reasons! {
	ImageTypeNotTaken,
	ImageTooLarge,
	ImageInvalid,
}

impl From<reason::ProjectFolderMissing> for RequestFailure {
	fn from(reason: reason::ProjectFolderMissing) -> Self {
		return Self::ProjectFolderMissing { folder: reason.folder };
	}
}

impl From<reason::FolderNotFound> for RequestFailure {
	fn from(reason: reason::FolderNotFound) -> Self {
		return Self::FolderNotFound { folder: reason.folder };
	}
}

impl From<reason::AgentNotReady> for RequestFailure {
	fn from(reason: reason::AgentNotReady) -> Self {
		return Self::AgentNotReady { state: HostAgentState::from(&reason.state), hint: reason.hint };
	}
}

impl From<reason::SettingValueInvalid> for RequestFailure {
	fn from(reason: reason::SettingValueInvalid) -> Self {
		return Self::SettingValueInvalid { problem: reason.problem };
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
	use super::HostAskStatus;
	use super::RequestFailure;
	use crate::RequestError;
	use crate::interface::HostAgentState;
	use jade_protocol::AgentIdentifier;
	use jade_protocol::AgentState;
	use jade_protocol::ErrorObject;
	use jade_protocol::ImageMediaType;
	use jade_protocol::PermissionAnswerError;
	use jade_protocol::PermissionRequestIdentifier;
	use jade_protocol::PermissionRequestStatus;
	use jade_protocol::SessionCreateError;
	use jade_protocol::SessionIdentifier;
	use jade_protocol::SessionPromptError;
	use jade_protocol::SessionSetConfigurationOptionError;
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
	fn a_host_that_stops_says_so_to_whatever_starts_a_turn_or_an_agent() {
		let failures = [
			RequestFailure::from(SessionCreateError::from(reason::HostStopping {})),
			RequestFailure::from(SessionPromptError::from(reason::HostStopping {})),
			RequestFailure::from(SessionSetConfigurationOptionError::from(reason::HostStopping {})),
		];

		assert_eq!(
			failures,
			[RequestFailure::HostStopping, RequestFailure::HostStopping, RequestFailure::HostStopping]
		);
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
	fn an_image_that_the_host_refuses_keeps_its_place_in_the_prompt() {
		let too_large = reason::ImageTooLarge { position: 2, length: 12, maximum: 10 };
		let invalid = reason::ImageInvalid { position: 1, media_type: ImageMediaType::Png };

		assert_eq!(
			RequestFailure::from(PromptError::Method(too_large.into())),
			RequestFailure::ImageTooLarge { position: 2 }
		);

		assert_eq!(
			RequestFailure::from(PromptError::Method(invalid.into())),
			RequestFailure::ImageInvalid { position: 1 }
		);
	}

	#[test]
	fn a_request_that_no_frame_carries_has_a_kind_of_its_own() {
		let error = PromptError::Host(ErrorObject::message_too_long(20_000_000));

		assert_eq!(RequestFailure::from(error), RequestFailure::MessageTooLong);
	}

	#[test]
	fn an_error_without_a_kind_keeps_the_words_of_the_host() {
		let error = PromptError::Host(ErrorObject::new(error_code::INTERNAL_ERROR, "the disk is full"));

		assert_eq!(RequestFailure::from(error), RequestFailure::Other { reason: "the disk is full".to_owned() });
	}
}
