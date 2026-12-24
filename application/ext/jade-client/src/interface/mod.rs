//! What TSX imports from `jade-client` (D-0111). This folder is the only part of the crate that knows NSH.
//!
//! `Host.claim()` gives the application its [`HostConnection`], and refuses every other engine of the process (D-0112). The
//! application follows a part of the host with a function: `onState`, `onAgents`, `onProjects` and `onSessions`. The function gets
//! what is there now, and after that only what is different from what it had, so an update of one session does not carry
//! the whole list to TSX.
//!
//! What the person asks for is a function such as `sendPrompt`. It resolves with what came of it, and a failure has a kind
//! that the application writes a text for ([`RequestFailure`]). None of them runs twice on the host.

pub use self::agent::AgentChanges;
pub use self::agent::HostAgent;
pub use self::agent::HostAgentState;
pub use self::agent::HostChoice;
pub use self::agent::HostModel;
pub use self::folder::FolderOutcome;
pub use self::host_connection::HostConnection;
pub use self::request::HostAnswer;
pub use self::request::HostAskStatus;
pub use self::request::HostModelChoice;
pub use self::request::HostNewSession;
pub use self::request::ProjectOutcome;
pub use self::request::RequestFailure;
pub use self::request::RequestOutcome;
pub use self::request::SessionOutcome;
pub use self::values::HostProject;
pub use self::values::HostSession;
pub use self::values::HostSessionState;
pub use self::values::HostState;
pub use self::values::HostVersions;
pub use self::values::ListState;
pub use self::values::ProjectChanges;
pub use self::values::SessionChanges;

use self::claim::Claim;
use self::connection::Connection;
use crate::local_host::state_directory_from_environment;
use nsh_core::prelude::global;
use nsh_core::prelude::module;
use std::rc::Rc;

mod agent;
mod claim;
mod connection;
mod feed;
mod folder;
mod host_connection;
mod request;
mod share;
mod values;

/// The host of this computer.
#[module]
pub struct Host;

#[module]
impl Host {
	/// Connects to the host of this computer, and starts one when none runs. The first engine that calls it gets the
	/// connection, also when it calls again. It rejects for every other engine, such as that of a plugin.
	///
	/// # Errors
	///
	/// Rejects while another engine holds the host, and when there is no folder for the state of a host.
	// NSH runs only an `async` function as a task of the engine, where its globals and a Tokio runtime are at hand.
	#[allow(clippy::unused_async)]
	pub async fn claim() -> Result<HostConnection, String> {
		let held = global::<Option<Rc<Connection>>>();

		if let Some(connection) = held.get_untracked() {
			return Ok(HostConnection::new(connection));
		}

		let claim = Claim::take().ok_or("another engine of this process holds the host")?;
		let state_directory = state_directory_from_environment().ok_or("no state directory: set HOME")?;

		let connection = Connection::start(claim, state_directory);

		held.set(Some(Rc::clone(&connection)));

		return Ok(HostConnection::new(connection));
	}
}
