use super::claim::Claim;
use super::feed::Feed;
use super::open_session::OpenSession;
use super::share::ListShare;
use super::share::SavedShare;
use super::share::StateShare;
use crate::Client;
use crate::ClientConfiguration;
use crate::List;
use crate::drafts::DraftKeeper;
use crate::images::ImageFiles;
use crate::local_host::HostProcess;
use crate::local_host::LocalHost;
use crate::local_host::LocalHostState;
use crate::local_host::host_program;
use jade_protocol::Agent;
use jade_protocol::PluginSettings;
use jade_protocol::Project;
use jade_protocol::Session;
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
	open_session: Rc<OpenSession>,
	images: Rc<ImageFiles>,
	drafts: Rc<DraftKeeper>,
	drafts_saved: Rc<Feed<SavedShare>>,
	_drafts_task: Spawned<()>,
	tasks: RefCell<Tasks>,
}

/// Where the application keeps files of its own.
pub struct Folders {
	/// The images that this process shows, which go with it.
	pub images: PathBuf,

	/// What the person wrote and did not send, which stays.
	pub drafts: PathBuf,
}

/// The parts of the host that functions of TSX follow.
struct Feeds {
	state: Rc<Feed<StateShare>>,
	agents: Rc<Feed<ListShare<Agent>>>,
	plugins: Rc<Feed<ListShare<PluginSettings>>>,
	projects: Rc<Feed<ListShare<Project>>>,
	sessions: Rc<Feed<ListShare<Session>>>,
}

/// The tasks that tell TSX what changes, one for each feed and one for the open session.
type Tasks = [Spawned<()>; 6];

impl Connection {
	/// Connects to the host of `state_directory`, and starts one when none runs. It must be called in a task of the engine.
	pub fn start(claim: Claim, state_directory: PathBuf, folders: Folders) -> Rc<Self> {
		let host = connect(&state_directory);
		let feeds = Feeds::new(&host);
		let open_session = OpenSession::new();
		let tasks = RefCell::new(run(&feeds, &open_session, host.client()));
		let drafts = Rc::new(DraftKeeper::new(folders.drafts));
		let drafts_saved = Feed::new(drafts.watch());

		// As in `run`.
		let drafts_task = Owner::detached().run(|| return spawn(Rc::clone(&drafts_saved).run()));

		return Rc::new(Self {
			_claim: claim,
			state_directory,
			host: RefCell::new(host),
			feeds,
			open_session,
			images: Rc::new(ImageFiles::new(folders.images)),
			drafts,
			drafts_saved,
			_drafts_task: drafts_task,
			tasks,
		});
	}

	/// Connects again from the start, when the last connection came to an end. It must be called in a task of the engine.
	pub fn try_again(&self) {
		let state = self.host.borrow().watch();

		if !matches!(*state.borrow(), LocalHostState::NotStarted(_) | LocalHostState::VersionNotSupported { .. }) {
			return;
		}

		let host = connect(&self.state_directory);

		self.feeds.replace(&host);

		for task in self.tasks.replace(run(&self.feeds, &self.open_session, host.client())) {
			task.cancel();
		}

		self.host.replace(host);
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

	pub const fn agents(&self) -> &Rc<Feed<ListShare<Agent>>> {
		return &self.feeds.agents;
	}

	pub const fn plugins(&self) -> &Rc<Feed<ListShare<PluginSettings>>> {
		return &self.feeds.plugins;
	}

	pub const fn projects(&self) -> &Rc<Feed<ListShare<Project>>> {
		return &self.feeds.projects;
	}

	pub const fn sessions(&self) -> &Rc<Feed<ListShare<Session>>> {
		return &self.feeds.sessions;
	}

	pub const fn open_session(&self) -> &Rc<OpenSession> {
		return &self.open_session;
	}

	pub const fn images(&self) -> &Rc<ImageFiles> {
		return &self.images;
	}

	pub const fn drafts(&self) -> &Rc<DraftKeeper> {
		return &self.drafts;
	}

	pub const fn drafts_saved(&self) -> &Rc<Feed<SavedShare>> {
		return &self.drafts_saved;
	}
}

impl Feeds {
	fn new(host: &LocalHost) -> Self {
		return Self {
			state: Feed::new(host.watch()),
			agents: Feed::new(List::start(host.client()).watch()),
			plugins: Feed::new(List::start(host.client()).watch()),
			projects: Feed::new(List::start(host.client()).watch()),
			sessions: Feed::new(List::start(host.client()).watch()),
		};
	}

	/// Takes the parts from another connection. `run` has to start again for it.
	fn replace(&self, host: &LocalHost) {
		self.state.replace(host.watch());
		self.agents.replace(List::start(host.client()).watch());
		self.plugins.replace(List::start(host.client()).watch());
		self.projects.replace(List::start(host.client()).watch());
		self.sessions.replace(List::start(host.client()).watch());
	}
}

fn connect(state_directory: &Path) -> LocalHost {
	let configuration = ClientConfiguration {
		name: Some(CLIENT_NAME.to_owned()),
		..ClientConfiguration::in_state_directory(state_directory)
	};

	return LocalHost::start(configuration, HostProcess::new(host_program(), state_directory));
}

/// Starts the tasks that tell TSX what changes.
///
/// A hot update runs the modules of the application again in the same engine, and claims the same connection. Without an
/// owner the tasks stay for it, until the engine ends.
fn run(feeds: &Feeds, open_session: &Rc<OpenSession>, client: &Client) -> Tasks {
	return Owner::detached().run(|| {
		return [
			spawn(Rc::clone(&feeds.state).run()),
			spawn(Rc::clone(&feeds.agents).run()),
			spawn(Rc::clone(&feeds.plugins).run()),
			spawn(Rc::clone(&feeds.projects).run()),
			spawn(Rc::clone(&feeds.sessions).run()),
			spawn(Rc::clone(open_session).run(client.clone())),
		];
	});
}
