//! What TSX imports from `jade-client` (D-0111). This folder is the only part of the crate that knows NSH.
//!
//! `Host.claim()` gives the application its [`HostConnection`], and refuses every other engine of the process (D-0112). The
//! application follows a part of the host with a function: `onState`, `onAgents`, `onPlugins`, `onProjects` and
//! `onSessions`. The function gets what is there now, and after that only what is different from what it had, so an update
//! of one session does not carry the whole list to TSX. `openSession` does the same for one session with its transcript, in which a piece of an answer
//! carries only the text of the piece.
//!
//! What the person asks for is a function such as `sendPrompt`. It resolves with what came of it, and a failure has a
//! reason that the application writes a text for ([`RequestFailure`]). None of them runs twice on the host.

pub use self::agent::AgentChanges;
pub use self::agent::HostAgent;
pub use self::agent::HostAgentState;
pub use self::agent::HostChoice;
pub use self::agent::HostModel;
pub use self::draft::HostAnswerDraft;
pub use self::draft::HostDraft;
pub use self::draft::HostDraftImage;
pub use self::draft::HostNewSessionDraft;
pub use self::host_connection::HostConnection;
pub use self::image::FittedImages;
pub use self::image::HostImage;
pub use self::image::HostImageRefusal;
pub use self::image::ImageOutcome;
pub use self::image::MessageImageOutcome;
pub use self::open_session::HostAsk;
pub use self::open_session::HostAskStatus;
pub use self::open_session::HostBlock;
pub use self::open_session::HostBlockKind;
pub use self::open_session::HostChangeScope;
pub use self::open_session::HostClosedAsk;
pub use self::open_session::HostContextPart;
pub use self::open_session::HostContextPartKind;
pub use self::open_session::HostCost;
pub use self::open_session::HostEntry;
pub use self::open_session::HostEntryChange;
pub use self::open_session::HostMessageImage;
pub use self::open_session::HostOption;
pub use self::open_session::HostOptionCategory;
pub use self::open_session::HostPermissionContent;
pub use self::open_session::HostPermissionKind;
pub use self::open_session::HostPermissionOption;
pub use self::open_session::HostPiece;
pub use self::open_session::HostQuestionInput;
pub use self::open_session::HostQuestionOption;
pub use self::open_session::HostRole;
pub use self::open_session::HostSessionError;
pub use self::open_session::HostStopReason;
pub use self::open_session::HostToolCategory;
pub use self::open_session::HostToolStatus;
pub use self::open_session::HostTurn;
pub use self::open_session::HostTurnState;
pub use self::open_session::HostUsage;
pub use self::open_session::OpenSessionChanges;
pub use self::open_session::TranscriptChanges;
pub use self::plain::Plain;
pub use self::plugin::FailedPluginsOutcome;
pub use self::plugin::HostFailedPlugin;
pub use self::plugin::HostPlugin;
pub use self::plugin::HostSetting;
pub use self::plugin::HostSettingChoice;
pub use self::plugin::HostSettingControl;
pub use self::plugin::HostSettingSource;
pub use self::plugin::HostSettingValue;
pub use self::plugin::HostVariable;
pub use self::plugin::PluginChanges;
pub use self::request::HostAnswer;
pub use self::request::HostModelChoice;
pub use self::request::HostNewSession;
pub use self::request::LocalFailure;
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
use self::connection::Folders;
use crate::local_host::host_state_directory;
use nsh_core::cache_dir;
use nsh_core::data_dir;
use nsh_core::prelude::global;
use nsh_core::prelude::module;
use std::env::temp_dir;
use std::path::Path;
use std::path::PathBuf;
use std::rc::Rc;

mod agent;
mod claim;
mod connection;
mod draft;
mod feed;
mod host_connection;
mod image;
mod open_session;
mod plain;
mod plugin;
mod request;
mod share;
mod values;

/// The folder of the images in the cache directory of the application, for all of its processes.
const IMAGE_DIRECTORY: &str = "session-images";

/// The folder of what the person wrote and did not send, in the data directory of the application, where NSH keeps the
/// preferences too.
const DRAFT_DIRECTORY: &str = "drafts";

/// The profile that a host serves until a person can make others (D-0036).
const PROFILE: &str = "Default";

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
		let state_directory = host_state_directory().ok_or("no state directory: set HOME")?;

		// `nsh.json` lets `Image` read the folder with this name. Without a cache directory, as in a test, no image shows.
		let images = cache_dir().unwrap_or_else(temp_dir).join(IMAGE_DIRECTORY);
		let drafts = draft_directory(&data_dir().unwrap_or_else(|| return state_directory.clone()), &state_directory);
		let connection = Connection::start(claim, state_directory, Folders { images, drafts });

		held.set(Some(Rc::clone(&connection)));

		return Ok(HostConnection::new(connection));
	}
}

/// The folder of the drafts for the host of `state_directory`. A draft belongs to a session or a project of one host, and a
/// copy in development meets the hosts of several checkouts.
fn draft_directory(data_directory: &Path, state_directory: &Path) -> PathBuf {
	let host = state_directory.to_string_lossy().replace('/', "%");

	return data_directory.join(DRAFT_DIRECTORY).join(PROFILE).join(host);
}

#[cfg(test)]
mod tests {
	use super::draft_directory;
	use std::path::Path;

	#[test]
	fn the_drafts_of_each_host_have_a_folder_of_their_own_in_the_profile() {
		assert_eq!(
			draft_directory(Path::new("/data"), Path::new("/Users/person/.local/state/jade")),
			Path::new("/data/drafts/Default/%Users%person%.local%state%jade"),
		);
	}
}
