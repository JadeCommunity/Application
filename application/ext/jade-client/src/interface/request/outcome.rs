use super::RequestFailure;
use crate::interface::plain::Plain;
use jade_protocol::ChangedContent;
use jade_protocol::FileSearchResult;
use jade_protocol::HostStatusResult;
use jade_protocol::Project;
use jade_protocol::Session;
use jade_protocol::method::FailedPlugin;
use nsh_core::prelude::JsObject;

/// What came of a request.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum RequestOutcome {
	/// The host did it. What changed comes to the functions that follow the host.
	Done,

	Failed {
		failure: Plain<RequestFailure>,
	},
}

/// What came of asking for a new session.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum SessionOutcome {
	/// The session is there. It can come here before it comes to `onSessions`.
	Done {
		session: Plain<Session>,
	},

	Failed {
		failure: Plain<RequestFailure>,
	},
}

/// What came of adding a project.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum ProjectOutcome {
	/// The project is there. A folder that was a project already gives that one, with its old name.
	Done {
		project: Plain<Project>,
	},

	Failed {
		failure: Plain<RequestFailure>,
	},
}

/// What came of asking for the plugins that did not load.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum FailedPluginsOutcome {
	Done { plugins: Vec<Plain<FailedPlugin>> },

	Failed { failure: Plain<RequestFailure> },
}

/// What came of asking for the change of a file.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum ChangedContentOutcome {
	Done { content: Plain<ChangedContent> },

	Failed { failure: Plain<RequestFailure> },
}

/// What came of a search of files.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum FileSearchOutcome {
	Done { found: Plain<FileSearchResult> },

	Failed { failure: Plain<RequestFailure> },
}

impl From<Result<(), RequestFailure>> for RequestOutcome {
	fn from(result: Result<(), RequestFailure>) -> Self {
		return match result {
			Ok(()) => Self::Done,
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}

impl From<Result<Project, RequestFailure>> for ProjectOutcome {
	fn from(result: Result<Project, RequestFailure>) -> Self {
		return match result {
			Ok(project) => Self::Done { project: Plain(project) },
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}

impl From<Result<Session, RequestFailure>> for SessionOutcome {
	fn from(result: Result<Session, RequestFailure>) -> Self {
		return match result {
			Ok(session) => Self::Done { session: Plain(session) },
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}

impl From<Result<ChangedContent, RequestFailure>> for ChangedContentOutcome {
	fn from(result: Result<ChangedContent, RequestFailure>) -> Self {
		return match result {
			Ok(content) => Self::Done { content: Plain(content) },
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}

impl From<Result<FileSearchResult, RequestFailure>> for FileSearchOutcome {
	fn from(result: Result<FileSearchResult, RequestFailure>) -> Self {
		return match result {
			Ok(found) => Self::Done { found: Plain(found) },
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}

impl From<Result<HostStatusResult, RequestFailure>> for FailedPluginsOutcome {
	fn from(result: Result<HostStatusResult, RequestFailure>) -> Self {
		return match result {
			Ok(status) => Self::Done { plugins: status.failed_plugins.into_iter().map(Plain).collect() },
			Err(failure) => Self::Failed { failure: Plain(failure) },
		};
	}
}
