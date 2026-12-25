use super::plain::Plain;
use crate::ListStatus;
use crate::local_host::LocalHostState;
use jade_protocol::VersionRange;
use nsh_core::prelude::JsObject;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;
use std::path::Path;

/// The state of the connection to the host. `logFile` is the path of what the host wrote, when there is such a file.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostState {
	Connecting,
	Connected,

	/// The host was there and went away.
	Reconnecting {
		#[prop(skip_none)]
		log_file: Option<String>,
	},

	VersionNotSupported {
		application: Plain<VersionRange>,
		host: Plain<VersionRange>,

		#[prop(skip_none)]
		log_file: Option<String>,
	},

	/// No host answers, and the one that the application started ended. The reason is what it said, in its own words.
	NotStarted {
		reason: String,

		#[prop(skip_none)]
		log_file: Option<String>,
	},
}

/// How far a list is from what the host holds.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum ListState {
	/// The list waits for the host. What it holds is empty or from before.
	Loading,

	/// The list is what the host holds.
	Ready,

	/// The list stopped following the host.
	Failed,
}

impl From<&LocalHostState> for HostState {
	fn from(state: &LocalHostState) -> Self {
		return match state {
			LocalHostState::Connecting => Self::Connecting,
			LocalHostState::Connected => Self::Connected,
			LocalHostState::Reconnecting { log_file } => Self::Reconnecting { log_file: text(log_file.as_deref()) },
			LocalHostState::VersionNotSupported { versions, log_file } => Self::VersionNotSupported {
				application: Plain(versions.client),
				host: Plain(versions.host),
				log_file: text(log_file.as_deref()),
			},
			LocalHostState::NotStarted(failure) => {
				Self::NotStarted { reason: failure.reason.clone(), log_file: text(failure.log_file.as_deref()) }
			}
		};
	}
}

fn text(path: Option<&Path>) -> Option<String> {
	return path.map(|path| return path.display().to_string());
}

impl ListState {
	/// The state of a list, and the reason when it stopped.
	pub(super) fn of(status: &ListStatus) -> (Self, Option<String>) {
		return match status {
			ListStatus::Loading => (Self::Loading, None),
			ListStatus::Ready => (Self::Ready, None),
			ListStatus::Failed(error) => (Self::Failed, Some(error.to_string())),
		};
	}
}
