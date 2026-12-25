use super::RequestFailure;
use crate::interface::HostProject;
use crate::interface::HostSession;
use crate::interface::plain::Plain;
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
		session: HostSession,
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
		project: HostProject,
	},

	Failed {
		failure: Plain<RequestFailure>,
	},
}

impl From<Result<(), RequestFailure>> for RequestOutcome {
	fn from(result: Result<(), RequestFailure>) -> Self {
		return result.map_or_else(|failure| return Self::Failed { failure: Plain(failure) }, |()| return Self::Done);
	}
}

impl From<Result<HostProject, RequestFailure>> for ProjectOutcome {
	fn from(result: Result<HostProject, RequestFailure>) -> Self {
		return result.map_or_else(
			|failure| return Self::Failed { failure: Plain(failure) },
			|project| return Self::Done { project },
		);
	}
}

impl From<Result<HostSession, RequestFailure>> for SessionOutcome {
	fn from(result: Result<HostSession, RequestFailure>) -> Self {
		return result.map_or_else(
			|failure| return Self::Failed { failure: Plain(failure) },
			|session| return Self::Done { session },
		);
	}
}
