//! The session that the person has open, with its transcript.

pub use self::ask::HostAsk;
pub use self::ask::HostAskStatus;
pub use self::ask::HostClosedAsk;
pub use self::ask::HostPermissionKind;
pub use self::ask::HostPermissionOption;
pub use self::ask::HostQuestionInput;
pub use self::ask::HostQuestionOption;
pub use self::option::HostOption;
pub use self::option::HostOptionCategory;
pub use self::permission_content::HostChangeScope;
pub use self::permission_content::HostPermissionContent;
pub use self::share::OpenSessionChanges;
pub use self::transcript::HostBlock;
pub use self::transcript::HostBlockKind;
pub use self::transcript::HostEntry;
pub use self::transcript::HostEntryChange;
pub use self::transcript::HostMessageImage;
pub use self::transcript::HostPiece;
pub use self::transcript::HostRole;
pub use self::transcript::HostToolCategory;
pub use self::transcript::HostToolStatus;
pub use self::transcript::TranscriptChanges;
pub use self::turn::HostSessionError;
pub use self::turn::HostStopReason;
pub use self::turn::HostTurn;
pub use self::turn::HostTurnState;
pub use self::usage::HostContextPart;
pub use self::usage::HostContextPartKind;
pub use self::usage::HostCost;
pub use self::usage::HostUsage;

use self::share::OpenSessionShare;
use super::share::Share;
use crate::Client;
use crate::LiveSession;
use jade_protocol::SessionIdentifier;
use nsh_core::prelude::Callback;
use nsh_core::prelude::Stop;
use std::cell::Cell;
use std::future::pending;
use std::rc::Rc;
use tokio::select;
use tokio::sync::watch;

mod ask;
mod option;
mod permission_content;
mod share;
mod transcript;
mod turn;
mod usage;

#[cfg(test)]
mod tests;

/// The one session that TSX follows with its transcript. Opening another ends the subscription of the first.
#[derive(Debug)]
pub struct OpenSession {
	opening: watch::Sender<Option<Opening>>,
	next_opening: Cell<u64>,
}

/// A session that a function of TSX asked to follow.
#[derive(Debug, Clone)]
struct Opening {
	/// Tells it from another opening of the same session.
	identifier: u64,

	session: SessionIdentifier,
	listener: Callback<OpenSessionChanges>,
}

impl OpenSession {
	pub fn new() -> Rc<Self> {
		return Rc::new(Self { opening: watch::Sender::new(None), next_opening: Cell::new(0) });
	}

	/// Gives `listener` the session and what changes in it, until the result stops it or another session opens.
	pub fn open(self: &Rc<Self>, session: SessionIdentifier, listener: Callback<OpenSessionChanges>) -> Stop {
		let identifier = self.next_opening.get();
		self.next_opening.set(identifier + 1);
		self.opening.send_replace(Some(Opening { identifier, session, listener }));

		let open = Rc::downgrade(self);

		return Stop::new(move || {
			if let Some(open) = open.upgrade() {
				open.close(identifier);
			}
		});
	}

	/// Follows on the connection of `client` whichever session is open.
	// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it.
	#[allow(clippy::future_not_send)]
	pub async fn run(self: Rc<Self>, client: Client) {
		let mut openings = self.opening.subscribe();

		loop {
			let opening = openings.borrow_and_update().clone();

			select! {
				() = follow(&client, opening) => {}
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
async fn follow(client: &Client, opening: Option<Opening>) {
	let Some(Opening { session, listener, .. }) = opening else {
		return pending().await;
	};

	let mut readings = LiveSession::start(client, session).watch();
	let mut share = OpenSessionShare::default();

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
