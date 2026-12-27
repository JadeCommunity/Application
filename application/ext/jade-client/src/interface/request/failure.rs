use crate::RequestError;
use jade_protocol::ChangesReadFileError;
use jade_protocol::ChangesRefreshError;
use jade_protocol::PermissionAnswerError;
use jade_protocol::PluginSwitchError;
use jade_protocol::ProjectAddError;
use jade_protocol::ProjectRemoveError;
use jade_protocol::ProjectRenameError;
use jade_protocol::ProjectSetMarkError;
use jade_protocol::QuestionAnswerError;
use jade_protocol::QueueContinueError;
use jade_protocol::QueueEditError;
use jade_protocol::QueueMoveError;
use jade_protocol::QueueRemoveError;
use jade_protocol::QueueSendNowError;
use jade_protocol::SessionCancelError;
use jade_protocol::SessionCancelStartedError;
use jade_protocol::SessionCreateError;
use jade_protocol::SessionDeleteError;
use jade_protocol::SessionPromptError;
use jade_protocol::SessionReadImageError;
use jade_protocol::SessionSetConfigurationOptionError;
use jade_protocol::SessionSettleError;
use jade_protocol::SettingSetError;
use jade_protocol::error_code;
use jade_protocol::method::NoError;
use jade_protocol::method::SessionBringBackError;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use thiserror::Error;

/// Why the host did not do what the person asked: what the application knows by itself, or an error of the method as the
/// protocol has it. Its `reason` tells them apart.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema, Error)]
#[serde(untagged)]
#[error(transparent)]
pub enum RequestFailure {
	Local(#[from] LocalFailure),
	SessionCreate(#[from] SessionCreateError),
	SessionPrompt(#[from] SessionPromptError),
	SessionReadImage(#[from] SessionReadImageError),
	SessionCancel(#[from] SessionCancelError),
	SessionCancelStarted(#[from] SessionCancelStartedError),
	SessionSettle(#[from] SessionSettleError),
	SessionBringBack(#[from] SessionBringBackError),
	SessionDelete(#[from] SessionDeleteError),
	SessionSetConfigurationOption(#[from] SessionSetConfigurationOptionError),
	PermissionAnswer(#[from] PermissionAnswerError),
	QuestionAnswer(#[from] QuestionAnswerError),
	QueueEdit(#[from] QueueEditError),
	QueueRemove(#[from] QueueRemoveError),
	QueueMove(#[from] QueueMoveError),
	QueueSendNow(#[from] QueueSendNowError),
	QueueContinue(#[from] QueueContinueError),
	ProjectAdd(#[from] ProjectAddError),
	ProjectRename(#[from] ProjectRenameError),
	ProjectSetMark(#[from] ProjectSetMarkError),
	ProjectRemove(#[from] ProjectRemoveError),
	SettingSet(#[from] SettingSetError),
	PluginSwitch(#[from] PluginSwitchError),
	ChangesRefresh(#[from] ChangesRefreshError),
	ChangesReadFile(#[from] ChangesReadFileError),
}

/// A failure that no method of the host says.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema, Error)]
#[serde(tag = "reason", rename_all = "camelCase")]
pub enum LocalFailure {
	/// The host is away, and nothing was sent. The state of the connection says why.
	#[error("the host is away")]
	HostAway,

	/// The host restarted before it answered, so nobody knows whether it did it. The request is not sent again.
	#[error("the host restarted before it answered")]
	Unanswered,

	/// What was asked, or the answer to it, does not fit in a message of the protocol.
	#[error("the message is too long")]
	MessageTooLong,

	/// The host is from before sessions could be deleted. It settled the session, which is still there.
	#[error("the host settled the session instead")]
	SettledInstead,

	/// The session that opens is gone.
	#[error("the session is gone")]
	SessionNotFound,

	/// An image of a prompt was not added, or its file is gone. `position` is its place in the prompt, from 0.
	#[error("the image at {position} is gone")]
	ImageInvalid { position: usize },

	/// The file of an image that shows made room for others.
	#[error("the image is gone")]
	ImageNotFound,

	/// Anything else, in the words of the host or of the library.
	#[error("{message}")]
	Other { message: String },
}

impl<E> From<RequestError<E>> for RequestFailure
where
	Self: From<E>,
{
	fn from(error: RequestError<E>) -> Self {
		let failure = match error {
			RequestError::Method(error) => return Self::from(error),
			RequestError::HostRestarted | RequestError::Stopped => LocalFailure::Unanswered,
			RequestError::VersionNotSupported(_) => LocalFailure::HostAway,
			RequestError::Host(error) if error.code == error_code::MESSAGE_TOO_LONG => LocalFailure::MessageTooLong,
			RequestError::Host(error) => LocalFailure::Other { message: error.message },
			RequestError::InvalidParameters(error) | RequestError::InvalidResult(error) => {
				LocalFailure::Other { message: error.to_string() }
			}
		};

		return failure.into();
	}
}

impl From<NoError> for RequestFailure {
	// Nothing makes such an error, and its type does not say so outside of its crate.
	fn from(error: NoError) -> Self {
		return LocalFailure::Other { message: error.to_string() }.into();
	}
}

#[cfg(test)]
mod tests {
	use super::LocalFailure;
	use super::RequestFailure;
	use crate::RequestError;
	use crate::interface::Plain;
	use jade_protocol::AgentIdentifier;
	use jade_protocol::AgentState;
	use jade_protocol::ErrorObject;
	use jade_protocol::SessionIdentifier;
	use jade_protocol::SessionPromptError;
	use jade_protocol::error_code;
	use jade_protocol::method::reason;
	use nsh_core::element::to_json;
	use serde_json::json;

	type PromptError = RequestError<SessionPromptError>;

	#[test]
	fn a_request_that_the_host_did_not_answer_is_told_from_one_that_it_refused() {
		let session = SessionIdentifier::new("session");
		let refused = PromptError::Method(reason::TurnRunning { session }.into());

		let failures = [PromptError::HostRestarted, refused].map(|error| return Plain(RequestFailure::from(error)));

		assert_eq!(
			to_json(&failures.to_vec()).expect("a failure crosses"),
			json!([{ "reason": "unanswered" }, { "reason": "turnRunning", "session": "session" }])
		);
	}

	#[test]
	fn a_failure_keeps_what_a_text_about_it_needs() {
		let not_ready = reason::AgentNotReady {
			agent: AgentIdentifier::new("pi"),
			state: AgentState::SignInRequired,
			hint: Some("Run `pi login`.".to_owned()),
		};

		let failure = Plain(RequestFailure::from(PromptError::Method(not_ready.into())));

		assert_eq!(
			to_json(&failure).expect("a failure crosses"),
			json!({ "reason": "agentNotReady", "agent": "pi", "state": "signInRequired", "hint": "Run `pi login`." })
		);
	}

	#[test]
	fn a_request_that_no_frame_carries_has_a_reason_of_its_own() {
		let error = PromptError::Host(ErrorObject::message_too_long(20_000_000));

		assert_eq!(RequestFailure::from(error), LocalFailure::MessageTooLong.into());
	}

	#[test]
	fn an_error_that_is_not_of_the_method_keeps_the_words_of_the_host() {
		let error = PromptError::Host(ErrorObject::new(error_code::INTERNAL_ERROR, "the disk is full"));

		assert_eq!(RequestFailure::from(error), LocalFailure::Other { message: "the disk is full".to_owned() }.into());
	}
}
