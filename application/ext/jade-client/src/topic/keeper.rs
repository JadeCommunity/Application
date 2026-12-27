use super::Followed;
use super::Status;
use crate::SubscriptionError;
use jade_protocol::Update;

/// What an update did to a state.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Outcome {
	/// Whether the state changed, so that a reader must be told.
	pub changed: bool,

	/// Whether the update skipped a sequence number. It was not applied, and the host has to send the ones after
	/// [`Keeper::sequence`].
	pub gap: bool,
}

/// The rules of the [module documentation](super). It holds no connection, so it runs on recorded updates.
#[derive(Debug, Default)]
pub struct Keeper {
	/// The sequence number that the state reflects, or `None` while it waits for a snapshot.
	sequence: Option<u64>,
}

impl Keeper {
	pub const fn sequence(&self) -> Option<u64> {
		return self.sequence;
	}

	/// Waits for a new snapshot. The state stays until it arrives.
	pub fn restart<State>(&mut self, state: &mut State) -> Outcome
	where
		State: Followed,
	{
		self.sequence = None;

		return set_status(state, Status::Loading);
	}

	/// Takes a snapshot or an update, in the order it arrived.
	pub fn receive<State>(&mut self, state: &mut State, sequence: u64, update: Update) -> Outcome
	where
		State: Followed,
	{
		if !is_snapshot(&update) {
			match self.sequence {
				// The connection also drops a repeated update.
				Some(current) if sequence <= current => return Outcome::default(),
				Some(current) if sequence > current + 1 => return Outcome { changed: false, gap: true },
				Some(_) => {}
				// An update of the run that ended.
				None => return Outcome::default(),
			}
		}

		self.sequence = Some(sequence);

		let changed = state.apply(update);

		return Outcome { changed: set_status(state, Status::Ready).changed || changed, gap: false };
	}
}

/// Marks the state as stopped, with the reason.
pub fn fail<State>(state: &mut State, error: SubscriptionError) -> Outcome
where
	State: Followed,
{
	return set_status(state, Status::Failed(error));
}

/// Whether an update is the whole state of its topic (D-0083).
const fn is_snapshot(update: &Update) -> bool {
	return matches!(
		update,
		Update::AgentsSnapshot(_)
			| Update::ChangesSnapshot(_)
			| Update::IndexSnapshot(_)
			| Update::ProjectsSnapshot(_)
			| Update::SessionSnapshot(_)
			| Update::SettingsSnapshot(_)
			| Update::StartedSnapshot(_)
			| Update::ViewsSnapshot(_)
	);
}

fn set_status<State>(state: &mut State, status: Status) -> Outcome
where
	State: Followed,
{
	let held = state.status_mut();
	let changed = *held != status;
	*held = status;

	return Outcome { changed, gap: false };
}
