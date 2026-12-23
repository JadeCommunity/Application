//! What TSX imports from `jade-client` (D-0111). This folder is the only part of the crate that knows NSH.
//!
//! `Host.claim()` gives the application its [`HostConnection`], and refuses every other engine of the process (D-0112). The
//! application follows a part of the host with a function: `onState`, `onProjects` and `onSessions`. The function gets
//! what is there now, and after that only what is different from what it had, so an update of one session does not carry
//! the whole list to TSX.

pub use self::connection::HostConnection;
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
use jade_protocol::location::default_state_directory;
use nsh_core::prelude::global;
use nsh_core::prelude::module;
use std::rc::Rc;

mod claim;
mod connection;
mod feed;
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
		let state_directory = default_state_directory().ok_or("no state directory: set XDG_STATE_HOME or HOME")?;

		let connection = Connection::start(claim, state_directory);

		held.set(Some(Rc::clone(&connection)));

		return Ok(HostConnection::new(connection));
	}
}
