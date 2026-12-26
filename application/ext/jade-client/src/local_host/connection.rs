use super::HostEnd;
use super::HostLauncher;
use super::LocalHostState;
use super::progress::Progress;
use crate::Client;
use crate::ClientConfiguration;
use std::future::pending;
use std::pin::Pin;
use std::sync::Arc;
use tokio::select;
use tokio::sync::Notify;
use tokio::sync::watch;
use tokio::task::JoinHandle;
use tokio::time::Instant;
use tokio::time::sleep_until;

/// The connection to the host of this computer, and the state of it that an interface shows.
///
/// Dropping it stops following the state of the connection, and leaves a host that it started running. The connection
/// ends once the last clone of its client is dropped.
#[derive(Debug)]
pub struct LocalHost {
	client: Client,
	states: watch::Receiver<LocalHostState>,
	again: Arc<Notify>,
	supervisor: JoinHandle<()>,
}

impl LocalHost {
	/// Connects to the host of `configuration`, and starts one with `launcher` when the first attempt finds none, and again
	/// when it crashes. Returns at once. It must be called inside a Tokio runtime.
	#[must_use]
	pub fn start(configuration: ClientConfiguration, launcher: impl HostLauncher + 'static) -> Self {
		let client = Client::start(configuration);
		let (sender, states) = watch::channel(LocalHostState::Connecting);
		let again = Arc::new(Notify::new());
		let supervisor = tokio::spawn(supervise(client.clone(), launcher, sender, Arc::clone(&again)));

		return Self { client, states, again, supervisor };
	}

	/// The client of the connection, for the requests and the lists.
	#[must_use]
	pub const fn client(&self) -> &Client {
		return &self.client;
	}

	/// Starts a host again after [`LocalHostState::NotStarted`]. The client stays, so what follows it goes on with the next
	/// host. In another state it does nothing.
	pub fn try_again(&self) {
		self.again.notify_one();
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

type Launch<'launcher> = Pin<Box<dyn Future<Output = HostEnd> + Send + 'launcher>>;

async fn supervise(
	client: Client,
	launcher: impl HostLauncher,
	shown: watch::Sender<LocalHostState>,
	again: Arc<Notify>,
) {
	let mut states = client.watch_state();
	let mut progress = Progress::default();
	let mut launch: Option<Launch<'_>> = None;
	let mut state = *states.borrow_and_update();

	progress.observe(&state, Instant::now());

	loop {
		if launch.is_none() && progress.is_start_due(&state, &launcher, Instant::now()) {
			launch = Some(Box::pin(launcher.start()));

			// After some failed attempts the client waits for seconds, and a host listens much sooner.
			client.connect_now();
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

				state = *states.borrow_and_update();
				progress.observe(&state, Instant::now());
			}
			end = ended(&mut launch), if launch.is_some() => {
				launch = None;
				progress.record(end, launcher.trace());
			}
			() = until(progress.due()) => {}
			() = again.notified() => progress.try_again(),
		}
	}
}

async fn ended(launch: &mut Option<Launch<'_>>) -> HostEnd {
	return match launch {
		Some(launch) => launch.await,
		None => pending().await,
	};
}

async fn until(due: Option<Instant>) {
	return match due {
		Some(due) => sleep_until(due).await,
		None => pending().await,
	};
}
