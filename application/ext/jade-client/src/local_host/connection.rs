use super::HostFailure;
use super::HostLauncher;
use super::LocalHostState;
use super::progress::Progress;
use crate::Client;
use crate::ClientConfiguration;
use std::future::pending;
use std::pin::Pin;
use tokio::select;
use tokio::sync::watch;
use tokio::task::JoinHandle;

/// The connection to the host of this computer, and the state of it that an interface shows.
///
/// Dropping it stops following the state of the connection, and leaves a host that it started running. The connection
/// ends once the last clone of its client is dropped.
#[derive(Debug)]
pub struct LocalHost {
	client: Client,
	states: watch::Receiver<LocalHostState>,
	supervisor: JoinHandle<()>,
}

impl LocalHost {
	/// Connects to the host of `configuration`, and starts one with `launcher` when the first attempt finds none.
	/// Returns at once. It must be called inside a Tokio runtime.
	#[must_use]
	pub fn start(configuration: ClientConfiguration, launcher: impl HostLauncher + 'static) -> Self {
		let client = Client::start(configuration);
		let (sender, states) = watch::channel(LocalHostState::Connecting);
		let supervisor = tokio::spawn(supervise(client.clone(), launcher, sender));

		return Self { client, states, supervisor };
	}

	/// The client of the connection, for the requests and the lists.
	#[must_use]
	pub const fn client(&self) -> &Client {
		return &self.client;
	}

	/// A receiver that tells when the state of the connection changes.
	#[must_use]
	pub fn watch(&self) -> watch::Receiver<LocalHostState> {
		return self.states.clone();
	}
}

impl Drop for LocalHost {
	fn drop(&mut self) {
		// A host started by the launcher is a process of its own, so aborting does not end it.
		self.supervisor.abort();
	}
}

type Launch<'launcher> = Pin<Box<dyn Future<Output = HostFailure> + Send + 'launcher>>;

async fn supervise(client: Client, launcher: impl HostLauncher, shown: watch::Sender<LocalHostState>) {
	let mut states = client.watch_state();
	let mut progress = Progress::default();
	let mut launch: Option<Launch<'_>> = None;

	loop {
		let state = *states.borrow_and_update();

		if progress.observe(&state) {
			launch = Some(Box::pin(launcher.start()));
		}

		let display = progress.display(&state, launcher.log_file());

		shown.send_if_modified(|current| {
			if *current == display {
				return false;
			}

			*current = display;

			return true;
		});

		select! {
			changed = states.changed() => {
				if changed.is_err() {
					return;
				}
			}
			failure = ended(&mut launch), if launch.is_some() => {
				launch = None;
				progress.record(failure);
			}
		}
	}
}

async fn ended(launch: &mut Option<Launch<'_>>) -> HostFailure {
	return match launch {
		Some(launch) => launch.await,
		None => pending().await,
	};
}
