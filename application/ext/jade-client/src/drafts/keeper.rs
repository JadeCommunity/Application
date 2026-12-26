use super::Draft;
use super::DraftFolder;
use std::collections::HashMap;
use std::io;
use std::path::Path;
use std::path::PathBuf;
use std::sync::mpsc;
use std::sync::mpsc::Receiver;
use std::sync::mpsc::RecvTimeoutError;
use std::sync::mpsc::Sender;
use std::thread;
use std::thread::JoinHandle;
use std::time::Duration;
use std::time::Instant;
use tokio::sync::oneshot;
use tokio::sync::watch;

/// How long a change waits for others, such as the next key. A process that is killed loses no more than that.
const DELAY: Duration = Duration::from_millis(250);

/// How long what could not be written waits for the next try.
const RETRY_DELAY: Duration = Duration::from_secs(5);

/// Keeps the drafts on the disk, on a thread of its own.
#[derive(Debug)]
pub struct DraftKeeper {
	requests: Option<Sender<Request>>,
	thread: Option<JoinHandle<()>>,
	saved: watch::Receiver<bool>,
}

enum Request {
	Read(oneshot::Sender<Vec<Draft>>),
	Keep(Box<Draft>),
	Remove(String),
	Flush(oneshot::Sender<()>),
}

/// What the thread has.
struct Desk {
	parent: PathBuf,

	/// The folder of this process. It never has a draft that the application did not get, because the next change would take
	/// the place of that one.
	folder: Option<DraftFolder>,

	/// The last state of what is not on the disk yet, by the identifier of its session. `None` removes it.
	changes: HashMap<String, Option<Draft>>,

	/// When the changes are written.
	due: Option<Instant>,

	saved: watch::Sender<bool>,
}

impl DraftKeeper {
	/// The drafts are in folders of `parent`, one for each process. Nothing is read or made before the first request.
	pub fn new(parent: PathBuf) -> Self {
		let (requests, received) = mpsc::channel();
		let (sender, saved) = watch::channel(true);
		let desk = Desk { parent, folder: None, changes: HashMap::new(), due: None, saved: sender };
		let thread = thread::Builder::new()
			.name("drafts".to_owned())
			.spawn(move || return desk.run(&received))
			.ok();

		return Self { requests: Some(requests), thread, saved };
	}

	/// The drafts on the disk, those of processes that ended included. When they cannot be read there are none. They stay on
	/// the disk then, and the next process brings them together with what this one keeps.
	pub async fn read(&self) -> Vec<Draft> {
		let (sender, receiver) = oneshot::channel();
		self.send(Request::Read(sender));

		return receiver.await.unwrap_or_default();
	}

	/// Keeps a draft in the place of the last one of its session, a moment later.
	pub fn keep(&self, draft: Draft) {
		self.send(Request::Keep(Box::new(draft)));
	}

	pub fn remove(&self, identifier: String) {
		self.send(Request::Remove(identifier));
	}

	/// Resolves once what was given before is on the disk, or could not be written.
	pub async fn flush(&self) {
		let (sender, receiver) = oneshot::channel();
		self.send(Request::Flush(sender));

		let _ = receiver.await;
	}

	/// Whether the disk took everything that was given to it.
	pub fn watch(&self) -> watch::Receiver<bool> {
		return self.saved.clone();
	}

	/// Without its thread, as when the system has none left, everything stays in memory.
	fn send(&self, request: Request) {
		if let Some(requests) = &self.requests {
			let _ = requests.send(request);
		}
	}
}

/// Writes what waits before the application ends.
impl Drop for DraftKeeper {
	fn drop(&mut self) {
		self.requests = None;

		if let Some(thread) = self.thread.take() {
			let _ = thread.join();
		}
	}
}

impl Desk {
	fn run(mut self, requests: &Receiver<Request>) {
		loop {
			let request = self.due.map_or_else(
				|| return requests.recv().map_err(|_| return RecvTimeoutError::Disconnected),
				|due| return requests.recv_timeout(due.saturating_duration_since(Instant::now())),
			);

			match request {
				Ok(request) => self.take(request),
				Err(RecvTimeoutError::Timeout) => self.write(),
				Err(RecvTimeoutError::Disconnected) => return self.write(),
			}
		}
	}

	fn take(&mut self, request: Request) {
		match request {
			Request::Read(answer) => {
				self.write();
				let _ = answer.send(self.read());
			}
			Request::Keep(draft) => self.change(draft.identifier.clone(), Some(*draft)),
			Request::Remove(identifier) => self.change(identifier, None),
			Request::Flush(answer) => {
				self.write();
				let _ = answer.send(());
			}
		}
	}

	fn change(&mut self, identifier: String, draft: Option<Draft>) {
		self.changes.insert(identifier, draft);
		self.due.get_or_insert_with(|| return Instant::now() + DELAY);
	}

	fn read(&mut self) -> Vec<Draft> {
		let drafts = self.open(DraftFolder::claim).and_then(|folder| return folder.read());

		if drafts.is_err() {
			self.folder = None;
		}

		return drafts.unwrap_or_default();
	}

	/// Writes the changes. One that fails waits for the next try, and the draft before it is still on the disk.
	///
	/// A draft can take an image over from another one, as when a new session starts. So the other one goes after that is
	/// written.
	fn write(&mut self) {
		self.due = None;

		if self.changes.is_empty() {
			return;
		}

		let (mut kept, mut gone): (HashMap<_, _>, HashMap<_, _>) = std::mem::take(&mut self.changes)
			.into_iter()
			.partition(|(_, draft)| return draft.is_some());

		if let Ok(folder) = self.open(DraftFolder::create) {
			kept.retain(|_, draft| return draft.as_ref().is_some_and(|draft| return folder.write(draft).is_err()));
			gone.retain(|identifier, _| {
				let is_needed = kept.values().flatten().any(|draft| return draft.has_image_of(identifier));

				return is_needed || folder.remove(identifier).is_err();
			});
		}

		kept.extend(gone);

		let is_saved = kept.is_empty();
		self.changes = kept;
		self.due = (!is_saved).then(|| return Instant::now() + RETRY_DELAY);
		self.saved
			.send_if_modified(|saved| return std::mem::replace(saved, is_saved) != is_saved);
	}

	/// The folder of this process. Without one, `begin` gives it.
	fn open(&mut self, begin: fn(&Path) -> io::Result<DraftFolder>) -> io::Result<&mut DraftFolder> {
		let folder = match self.folder.take() {
			Some(folder) => folder,
			None => begin(&self.parent)?,
		};

		return Ok(self.folder.insert(folder));
	}
}
