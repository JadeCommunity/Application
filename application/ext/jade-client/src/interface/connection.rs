use super::changes::ChangesShare;
use super::changes::ViewsShare;
use super::claim::Claim;
use super::feed::Feed;
use super::open_session::OpenSessionShare;
use super::open_topic::OpenTopic;
use super::share::ListShare;
use super::share::SavedShare;
use super::share::StateShare;
use super::started::StartedShare;
use crate::Client;
use crate::ClientConfiguration;
use crate::Listing;
use crate::drafts::DraftKeeper;
use crate::images::ImageFiles;
use crate::local_host::HostProcess;
use crate::local_host::LocalHost;
use crate::local_host::LocalHostState;
use crate::local_host::host_program;
use crate::topic::follow;
use jade_protocol::Agent;
use jade_protocol::PluginSettings;
use jade_protocol::Project;
use jade_protocol::Session;
use jade_protocol::Topic;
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
	pub state_directory: PathBuf,
	host: RefCell<LocalHost>,
	pub feeds: Feeds,
	pub open: Open,
	pub images: Rc<ImageFiles>,
	pub drafts: Rc<DraftKeeper>,
	pub drafts_saved: Rc<Feed<SavedShare>>,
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
pub struct Feeds {
	pub state: Rc<Feed<StateShare>>,
	pub agents: Rc<Feed<ListShare<Agent>>>,
	pub plugins: Rc<Feed<ListShare<PluginSettings>>>,
	pub projects: Rc<Feed<ListShare<Project>>>,
	pub sessions: Rc<Feed<ListShare<Session>>>,
	pub views: Rc<Feed<ViewsShare>>,
}

/// What TSX follows of the open session alone.
pub struct Open {
	pub session: Rc<OpenTopic<OpenSessionShare>>,

	/// What the sessions do that it started.
	pub started: Rc<OpenTopic<StartedShare>>,

	/// What a plugin says about its changes, while the view of them shows.
	pub changes: Rc<OpenTopic<ChangesShare>>,
}

/// The tasks that tell TSX what changes, one for each feed and three for the open session.
type Tasks = [Spawned<()>; 9];

impl Connection {
	/// Connects to the host of `state_directory`, and starts one when none runs. It must be called in a task of the engine.
	pub fn start(claim: Claim, state_directory: PathBuf, folders: Folders) -> Rc<Self> {
		let host = connect(&state_directory);
		let feeds = Feeds::new(&host);
		let open = Open { session: OpenTopic::new(), started: OpenTopic::new(), changes: OpenTopic::new() };
		let tasks = RefCell::new(run(&feeds, &open, host.client()));
		let drafts = Rc::new(DraftKeeper::new(folders.drafts));
		let drafts_saved = Feed::new(drafts.watch());

		// As in `run`.
		let drafts_task = Owner::detached().run(|| return spawn(Rc::clone(&drafts_saved).run()));

		return Rc::new(Self {
			_claim: claim,
			state_directory,
			host: RefCell::new(host),
			feeds,
			open,
			images: Rc::new(ImageFiles::new(folders.images)),
			drafts,
			drafts_saved,
			_drafts_task: drafts_task,
			tasks,
		});
	}

	/// Starts a host again, or connects again from the start when the client stopped for good. It must be called in a task
	/// of the engine.
	pub fn try_again(&self) {
		let state = self.host.borrow().watch();

		if !matches!(*state.borrow(), LocalHostState::VersionNotSupported { .. }) {
			self.host.borrow().try_again();

			return;
		}

		let host = connect(&self.state_directory);

		self.feeds.replace(&host);

		for task in self.tasks.replace(run(&self.feeds, &self.open, host.client())) {
			task.cancel();
		}

		self.host.replace(host);
	}

	pub fn client(&self) -> Client {
		return self.host.borrow().client().clone();
	}
}

impl Feeds {
	fn new(host: &LocalHost) -> Self {
		return Self {
			state: Feed::new(host.watch()),
			agents: Feed::new(Listing::follow(host.client())),
			plugins: Feed::new(Listing::follow(host.client())),
			projects: Feed::new(Listing::follow(host.client())),
			sessions: Feed::new(Listing::follow(host.client())),
			views: Feed::new(follow(host.client(), Topic::Views)),
		};
	}

	/// Takes the parts from another connection. `run` has to start again for it.
	fn replace(&self, host: &LocalHost) {
		self.state.replace(host.watch());
		self.agents.replace(Listing::follow(host.client()));
		self.plugins.replace(Listing::follow(host.client()));
		self.projects.replace(Listing::follow(host.client()));
		self.sessions.replace(Listing::follow(host.client()));
		self.views.replace(follow(host.client(), Topic::Views));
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
fn run(feeds: &Feeds, open: &Open, client: &Client) -> Tasks {
	return Owner::detached().run(|| {
		return [
			spawn(Rc::clone(&feeds.state).run()),
			spawn(Rc::clone(&feeds.agents).run()),
			spawn(Rc::clone(&feeds.plugins).run()),
			spawn(Rc::clone(&feeds.projects).run()),
			spawn(Rc::clone(&feeds.sessions).run()),
			spawn(Rc::clone(&feeds.views).run()),
			spawn(Rc::clone(&open.session).run(client.clone())),
			spawn(Rc::clone(&open.started).run(client.clone())),
			spawn(Rc::clone(&open.changes).run(client.clone())),
		];
	});
}
