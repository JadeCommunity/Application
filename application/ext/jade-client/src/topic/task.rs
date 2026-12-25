use super::Followed;
use super::keeper::Keeper;
use super::keeper::Outcome;
use super::keeper::fail;
use crate::Client;
use jade_protocol::Topic;
use tokio::select;
use tokio::sync::watch;

/// Follows `topic` on the connection of `client`, for as long as anybody has the receiver. This returns at once, and the state
/// fills when the host sends the snapshot, also when the host is not running yet. It must be called inside a Tokio runtime.
///
/// The receiver keeps only the newest state, so a reader that is slow can miss one. Its `changed` returns an error once the
/// library stopped following the host, after the last change.
pub fn follow<State>(client: &Client, topic: Topic) -> watch::Receiver<State>
where
	State: Followed,
{
	let (sender, receiver) = watch::channel(State::empty());

	tokio::spawn(keep(client.clone(), topic, sender));

	return receiver;
}

/// Keeps a state current until every reader is gone or the host refuses the topic.
async fn keep<State>(client: Client, topic: Topic, sender: watch::Sender<State>)
where
	State: Followed,
{
	let mut runs = client.watch_run();
	let mut known_run = runs.borrow_and_update().clone();
	let mut keeper = Keeper::default();
	let mut last_gap = None;
	let mut subscription = client.subscribe(topic.clone(), None);

	loop {
		select! {
			// The client tells a new run before it hands over an update of it, and the snapshot has to come after the restart.
			biased;

			() = sender.closed() => return,
			changed = runs.changed() => {
				if changed.is_err() {
					return;
				}

				let run = runs.borrow_and_update().clone();

				// The connection subscribes again by itself, without a number of the old run.
				if known_run.is_some() && run != known_run {
					last_gap = None;

					publish(&sender, |state| return keeper.restart(state));
				}

				known_run = run;
			}
			update = subscription.next() => {
				let update = match update {
					Ok(update) => update,
					Err(error) => {
						publish(&sender, |state| return fail(state, error));

						return;
					}
				};

				if !publish(&sender, |state| return keeper.receive(state, update.sequence, update.payload)).gap {
					continue;
				}

				if last_gap == keeper.sequence() {
					publish(&sender, |state| return keeper.restart(state));
				}

				last_gap = keeper.sequence();
				subscription = client.subscribe(topic.clone(), last_gap);
			}
		}
	}
}

/// Changes the state, and tells the readers when it changed.
fn publish<State>(sender: &watch::Sender<State>, change: impl FnOnce(&mut State) -> Outcome) -> Outcome {
	let mut outcome = Outcome::default();

	sender.send_if_modified(|state| {
		outcome = change(state);

		return outcome.changed;
	});

	return outcome;
}
