//! A topic about the session that is open, of which TSX follows one at a time.

use super::share::Share;
use crate::Client;
use crate::topic::Followed;
use crate::topic::follow;
use jade_protocol::Topic;
use nsh_core::prelude::Callback;
use nsh_core::prelude::Stop;
use std::cell::Cell;
use std::future::pending;
use std::rc::Rc;
use tokio::select;
use tokio::sync::watch;

/// What TSX follows of one session. Following another topic ends the subscription of the first.
#[derive(Debug)]
pub struct OpenTopic<Part>
where
	Part: Share,
{
	opening: watch::Sender<Option<Opening<Part>>>,
	next_opening: Cell<u64>,
}

/// A topic that a function of TSX asked to follow.
#[derive(Debug)]
struct Opening<Part>
where
	Part: Share,
{
	/// Tells it from another opening of the same topic.
	identifier: u64,

	topic: Topic,
	listener: Callback<Part::Change>,
}

impl<Part> Clone for Opening<Part>
where
	Part: Share,
{
	fn clone(&self) -> Self {
		return Self { identifier: self.identifier, topic: self.topic.clone(), listener: self.listener.clone() };
	}
}

impl<Part> OpenTopic<Part>
where
	Part: Share + 'static,
	Part::Source: Followed,
{
	pub fn new() -> Rc<Self> {
		return Rc::new(Self { opening: watch::Sender::new(None), next_opening: Cell::new(0) });
	}

	/// Gives `listener` what the topic has and what changes in it, until the result stops it or another topic opens.
	pub fn open(self: &Rc<Self>, topic: Topic, listener: Callback<Part::Change>) -> Stop {
		let identifier = self.next_opening.get();
		self.next_opening.set(identifier + 1);
		self.opening.send_replace(Some(Opening { identifier, topic, listener }));

		let open = Rc::downgrade(self);

		return Stop::new(move || {
			if let Some(open) = open.upgrade() {
				open.close(identifier);
			}
		});
	}

	/// Follows on the connection of `client` whichever topic is open.
	// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it.
	#[allow(clippy::future_not_send)]
	pub async fn run(self: Rc<Self>, client: Client) {
		let mut openings = self.opening.subscribe();

		loop {
			let opening = openings.borrow_and_update().clone();

			select! {
				() = tell(&client, opening) => {}
				changed = openings.changed() => if changed.is_err() {
					return;
				},
			}
		}
	}

	/// Ends the opening `identifier`, unless another one took its place.
	fn close(&self, identifier: u64) {
		self.opening.send_if_modified(|opening| {
			let is_open = opening.as_ref().is_some_and(|opening| return opening.identifier == identifier);

			if is_open {
				*opening = None;
			}

			return is_open;
		});
	}
}

/// Tells the listener of `opening` what there is and each change. It never returns: dropping it ends the subscription.
// As above.
#[allow(clippy::future_not_send)]
async fn tell<Part>(client: &Client, opening: Option<Opening<Part>>)
where
	Part: Share,
	Part::Source: Followed,
{
	let Some(Opening { topic, listener, .. }) = opening else {
		return pending().await;
	};

	let mut readings = follow::<Part::Source>(client, topic);
	let mut share = Part::default();

	loop {
		let change = share.update(&readings.borrow_and_update());

		if let Some(change) = change {
			listener.post(change);
		}

		// The library stopped, and the last change said why.
		if readings.changed().await.is_err() {
			return pending().await;
		}
	}
}
