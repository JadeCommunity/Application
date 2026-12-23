use super::share::Share;
use nsh_core::prelude::Callback;
use nsh_core::prelude::Stop;
use std::cell::Cell;
use std::cell::RefCell;
use std::collections::BTreeMap;
use std::rc::Rc;
use tokio::sync::watch;

/// A part of the host that functions of TSX follow, such as the list of sessions.
///
/// Each follower gets only what is different from what it had, so several changes that come close together reach it as
/// one.
#[derive(Debug)]
pub struct Feed<Part>
where
	Part: Share,
{
	source: RefCell<watch::Receiver<Part::Source>>,
	followers: RefCell<BTreeMap<u64, Follower<Part>>>,
	next_follower: Cell<u64>,
}

#[derive(Debug)]
struct Follower<Part>
where
	Part: Share,
{
	/// What the function has.
	share: Part,

	listener: Callback<Part::Change>,
}

impl<Part> Feed<Part>
where
	Part: Share,
{
	pub fn new(source: watch::Receiver<Part::Source>) -> Rc<Self> {
		return Rc::new(Self {
			source: RefCell::new(source),
			followers: RefCell::default(),
			next_follower: Cell::new(0),
		});
	}

	/// Takes the part from another connection. `run` has to start again for it.
	pub fn replace(&self, source: watch::Receiver<Part::Source>) {
		self.source.replace(source);
	}

	/// Gives `listener` what is there now, and what changes until the result stops it.
	pub fn follow(self: &Rc<Self>, listener: Callback<Part::Change>) -> Stop {
		let identifier = self.next_follower.get();
		self.next_follower.set(identifier + 1);

		let mut follower = Follower { share: Part::default(), listener };
		follower.update(&self.source.borrow().borrow());
		self.followers.borrow_mut().insert(identifier, follower);

		let feed = Rc::downgrade(self);

		return Stop::new(move || {
			if let Some(feed) = feed.upgrade() {
				feed.followers.borrow_mut().remove(&identifier);
			}
		});
	}

	/// Tells the followers what is there now and each change, until the source ends.
	// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it.
	#[allow(clippy::future_not_send)]
	pub async fn run(self: Rc<Self>) {
		let mut source = self.source.borrow().clone();

		loop {
			self.tell(&source.borrow_and_update());

			if source.changed().await.is_err() {
				return;
			}
		}
	}

	fn tell(&self, source: &Part::Source) {
		for follower in self.followers.borrow_mut().values_mut() {
			follower.update(source);
		}
	}
}

impl<Part> Follower<Part>
where
	Part: Share,
{
	fn update(&mut self, source: &Part::Source) {
		let Some(change) = self.share.update(source) else {
			return;
		};

		// It runs in the next turn of TSX, so the function cannot reach the followers while they are borrowed.
		self.listener.post(change);
	}
}
