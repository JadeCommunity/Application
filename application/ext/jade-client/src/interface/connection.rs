use super::claim::Claim;
use super::feed::Feed;
use super::share::AgentShare;
use super::share::ProjectShare;
use super::share::SessionShare;
use super::share::StateShare;
use crate::Client;
use crate::ClientConfiguration;
use crate::List;
use crate::local_host::HostProcess;
use crate::local_host::LocalHost;
use crate::local_host::LocalHostState;
use crate::local_host::program_from_environment;
use nsh_core::element::Spawned;
use nsh_core::prelude::Owner;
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
	feeds: Feeds,
	tasks: RefCell<Tasks>,
}

/// The parts of the host that functions of TSX follow.
struct Feeds {
	state: Rc<Feed<StateShare>>,
	agents: Rc<Feed<AgentShare>>,
	projects: Rc<Feed<ProjectShare>>,
	sessions: Rc<Feed<SessionShare>>,
}

/// The tasks that tell TSX what changes, one for each feed.
type Tasks = [Spawned<()>; 4];

impl Connection {
	/// Connects to the host of `state_directory`, and starts one when none runs. It must be called in a task of the engine.
	pub fn start(claim: Claim, state_directory: PathBuf) -> Rc<Self> {
		let host = connect(&state_directory);
		let feeds = Feeds::new(&host);
		let tasks = RefCell::new(feeds.run());

		return Rc::new(Self { _claim: claim, state_directory, host: RefCell::new(host), feeds, tasks });
	}

	/// Connects again from the start, when the last connection came to an end. It must be called in a task of the engine.
	pub fn try_again(&self) {
		let state = self.host.borrow().watch();

		if !matches!(*state.borrow(), LocalHostState::NotStarted(_) | LocalHostState::VersionNotSupported { .. }) {
			return;
		}

		let host = connect(&self.state_directory);

		self.feeds.replace(&host);
		self.host.replace(host);

		for task in self.tasks.replace(self.feeds.run()) {
			task.cancel();
		}
	}

	pub fn client(&self) -> Client {
		return self.host.borrow().client().clone();
	}

	pub fn state_directory(&self) -> &Path {
		return &self.state_directory;
	}

	pub const fn state(&self) -> &Rc<Feed<StateShare>> {
		return &self.feeds.state;
	}

	pub const fn agents(&self) -> &Rc<Feed<AgentShare>> {
		return &self.feeds.agents;
	}

	pub const fn projects(&self) -> &Rc<Feed<ProjectShare>> {
		return &self.feeds.projects;
	}

	pub const fn sessions(&self) -> &Rc<Feed<SessionShare>> {
		return &self.feeds.sessions;
	}
}

impl Feeds {
	fn new(host: &LocalHost) -> Self {
		return Self {
			state: Feed::new(host.watch()),
			agents: Feed::new(List::start(host.client()).watch()),
			projects: Feed::new(List::start(host.client()).watch()),
			sessions: Feed::new(List::start(host.client()).watch()),
		};
	}

	/// Takes the parts from another connection. `run` has to start again for it.
	fn replace(&self, host: &LocalHost) {
		self.state.replace(host.watch());
		self.agents.replace(List::start(host.client()).watch());
		self.projects.replace(List::start(host.client()).watch());
		self.sessions.replace(List::start(host.client()).watch());
	}

	/// Starts the tasks that tell TSX what changes.
	///
	/// A hot update runs the modules of the application again in the same engine, and claims the same connection. Without an
	/// owner the tasks stay for it, until the engine ends.
	fn run(&self) -> Tasks {
		return Owner::detached().run(|| {
			return [
				spawn(Rc::clone(&self.state).run()),
				spawn(Rc::clone(&self.agents).run()),
				spawn(Rc::clone(&self.projects).run()),
				spawn(Rc::clone(&self.sessions).run()),
			];
		});
	}
}

fn connect(state_directory: &Path) -> LocalHost {
	let configuration = ClientConfiguration {
		name: Some(CLIENT_NAME.to_owned()),
		..ClientConfiguration::in_state_directory(state_directory)
	};

	return LocalHost::start(configuration, HostProcess::new(program_from_environment(), state_directory));
}
