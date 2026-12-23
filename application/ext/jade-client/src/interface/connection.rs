use super::claim::Claim;
use super::feed::Feed;
use super::share::ProjectShare;
use super::share::SessionShare;
use super::share::StateShare;
use super::values::HostState;
use super::values::ProjectChanges;
use super::values::SessionChanges;
use crate::Client;
use crate::ClientConfiguration;
use crate::List;
use crate::local_host::HostProcess;
use crate::local_host::LocalHost;
use crate::local_host::LocalHostState;
use crate::local_host::log_path;
use crate::local_host::program_from_environment;
use jade_protocol::SessionIdentifier;
use jade_protocol::method::SessionParameters;
use jade_protocol::method::SessionSettle;
use nsh_core::element::Spawned;
use nsh_core::prelude::Callback;
use nsh_core::prelude::Instance;
use nsh_core::prelude::Owner;
use nsh_core::prelude::Stop;
use nsh_core::prelude::class;
use nsh_core::prelude::open_path;
use nsh_core::prelude::spawn;
use std::cell::RefCell;
use std::path::Path;
use std::path::PathBuf;
use std::rc::Rc;

/// The name that the application gives the host at `initialize`. The host stamps the answers of a person with it, and the
/// other clients show it (D-0097).
const CLIENT_NAME: &str = "Jade";

/// What the engine that claimed the host holds, for as long as the engine runs.
pub struct Connection {
	_claim: Claim,
	state_directory: PathBuf,
	host: RefCell<LocalHost>,
	state: Rc<Feed<StateShare>>,
	projects: Rc<Feed<ProjectShare>>,
	sessions: Rc<Feed<SessionShare>>,
	tasks: RefCell<[Spawned<()>; 3]>,
}

impl Connection {
	/// Connects to the host of `state_directory`, and starts one when none runs. It must be called in a task of the engine.
	pub fn start(claim: Claim, state_directory: PathBuf) -> Rc<Self> {
		let host = connect(&state_directory);
		let state = Feed::new(host.watch());
		let projects = Feed::new(List::start(host.client()).watch());
		let sessions = Feed::new(List::start(host.client()).watch());
		let tasks = RefCell::new(run(&state, &projects, &sessions));

		return Rc::new(Self {
			_claim: claim,
			state_directory,
			host: RefCell::new(host),
			state,
			projects,
			sessions,
			tasks,
		});
	}

	/// Connects again from the start, when the last connection came to an end. It must be called in a task of the engine.
	fn try_again(&self) {
		let state = self.host.borrow().watch();

		if !matches!(*state.borrow(), LocalHostState::NotStarted(_) | LocalHostState::VersionNotSupported { .. }) {
			return;
		}

		let host = connect(&self.state_directory);

		self.state.replace(host.watch());
		self.projects.replace(List::start(host.client()).watch());
		self.sessions.replace(List::start(host.client()).watch());
		self.host.replace(host);

		for task in self.tasks.replace(run(&self.state, &self.projects, &self.sessions)) {
			task.cancel();
		}
	}

	fn client(&self) -> Client {
		return self.host.borrow().client().clone();
	}
}

fn connect(state_directory: &Path) -> LocalHost {
	let configuration = ClientConfiguration {
		name: Some(CLIENT_NAME.to_owned()),
		..ClientConfiguration::in_state_directory(state_directory)
	};

	return LocalHost::start(configuration, HostProcess::new(program_from_environment(), state_directory));
}

/// Starts the tasks that tell TSX what changes.
///
/// A hot update runs the modules of the application again in the same engine, and claims the same connection. Without an
/// owner the tasks stay for it, until the engine ends.
fn run(
	state: &Rc<Feed<StateShare>>,
	projects: &Rc<Feed<ProjectShare>>,
	sessions: &Rc<Feed<SessionShare>>,
) -> [Spawned<()>; 3] {
	return Owner::detached()
		.run(|| [spawn(Rc::clone(state).run()), spawn(Rc::clone(projects).run()), spawn(Rc::clone(sessions).run())]);
}

/// The connection to the host of this computer. Only the engine that claimed the host has one.
#[class(interface)]
pub struct HostConnection {
	connection: Rc<Connection>,
}

// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it. It runs only an `async`
// function as such a task, with a Tokio runtime at hand.
#[allow(clippy::future_not_send, clippy::unused_async)]
#[class]
impl HostConnection {
	/// Follows the state of the connection. The function gets the state now, and again each time that it changes.
	#[must_use]
	pub fn on_state(&self, listener: Callback<HostState>) -> Stop {
		return self.connection.state.follow(listener);
	}

	/// Follows the projects of the host. The first call brings all of them, and the next ones only what changed.
	#[must_use]
	pub fn on_projects(&self, listener: Callback<ProjectChanges>) -> Stop {
		return self.connection.projects.follow(listener);
	}

	/// Follows the sessions of the host, without their transcripts. The first call brings all of them, and the next ones
	/// only what changed.
	#[must_use]
	pub fn on_sessions(&self, listener: Callback<SessionChanges>) -> Stop {
		return self.connection.sessions.follow(listener);
	}

	/// Settles a session (D-0069). The change comes to `onSessions`. While the host is away the call waits for it.
	///
	/// # Errors
	///
	/// Rejects with the message of the host, as for a session that it does not have.
	pub async fn settle_session(this: Instance<Self>, session: String) -> Result<(), String> {
		let client = this.with(|held| return held.connection.client());
		let parameters = SessionParameters { session: SessionIdentifier::new(session) };

		return client
			.request::<SessionSettle>(&parameters)
			.await
			.map_err(|error| return error.to_string());
	}

	/// Looks for a host again and starts one when none runs, after the state `notStarted` or `versionNotSupported`. In
	/// another state it does nothing, because the connection goes on by itself.
	pub async fn try_again(this: Instance<Self>) {
		this.with(|held| held.connection.try_again());
	}

	/// Opens the log of the host in the application of the person for such files.
	///
	/// # Errors
	///
	/// Rejects when there is no log, and when nothing opens it.
	pub async fn open_log(this: Instance<Self>) -> Result<(), String> {
		let path = this.with(|held| return log_path(&held.connection.state_directory));

		return open_path(path).await;
	}
}

impl HostConnection {
	pub(super) const fn new(connection: Rc<Connection>) -> Self {
		return Self { connection };
	}
}
