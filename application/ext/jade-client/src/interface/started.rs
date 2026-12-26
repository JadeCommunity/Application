//! What the sessions do that the open one started.

use super::plain::Plain;
use super::share::Share;
use crate::StartedReading;
use jade_protocol::Cost;
use jade_protocol::SessionIdentifier;
use jade_protocol::StartedEntry;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;

/// What changed since the last call. The first one brings all of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct StartedChanges {
	/// Each whole, in the place of the one of the same session.
	pub changed: Vec<StartedEntry>,

	/// Those that the person settled.
	pub removed: Vec<SessionIdentifier>,

	/// What all sessions under the open one cost, when that is another amount now.
	pub total: Option<Vec<Cost>>,
}

/// What the function that follows them has.
#[derive(Debug, Default)]
pub struct StartedShare {
	entries: Vec<StartedEntry>,
	total: Vec<Cost>,
}

impl Share for StartedShare {
	type Source = StartedReading;
	type Change = Plain<StartedChanges>;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let changed: Vec<_> = source
			.entries
			.iter()
			.filter(|entry| return !self.entries.contains(entry))
			.cloned()
			.collect();

		let removed: Vec<_> = self
			.entries
			.iter()
			.map(|held| return &held.session)
			.filter(|session| return !source.entries.iter().any(|entry| return entry.session == **session))
			.cloned()
			.collect();

		let total = (self.total != source.total).then(|| return source.total.clone());

		if changed.is_empty() && removed.is_empty() && total.is_none() {
			return None;
		}

		self.entries.clone_from(&source.entries);
		self.total.clone_from(&source.total);

		return Some(Plain(StartedChanges { changed, removed, total }));
	}
}

#[cfg(test)]
mod tests {
	use super::StartedShare;
	use crate::StartedReading;
	use crate::interface::share::Share;
	use crate::topic::Followed;
	use serde_json::Value;
	use serde_json::json;
	use std::error::Error;

	fn reading(sessions: &[(&str, &str)]) -> Result<StartedReading, serde_json::Error> {
		let entries: Vec<Value> = sessions
			.iter()
			.map(|(session, activity)| {
				return json!({ "session": session, "activity": activity, "permissionRequests": [], "questions": [] });
			})
			.collect();

		let mut reading = StartedReading::empty();

		reading.apply(serde_json::from_value(json!({
			"kind": "started/snapshot",
			"sessions": entries,
			"total": [{ "amount": 1.0, "currency": "USD" }],
		}))?);

		return Ok(reading);
	}

	#[test]
	fn a_change_of_one_session_carries_that_one_alone() -> Result<(), Box<dyn Error>> {
		let mut share = StartedShare::default();

		let first = share
			.update(&reading(&[("a", "Read"), ("b", "Write")])?)
			.ok_or("no first change")?
			.0;
		assert_eq!((first.changed.len(), first.removed.len(), first.total.is_some()), (2, 0, true));

		assert!(share.update(&reading(&[("a", "Read"), ("b", "Write")])?).is_none());

		let second = share.update(&reading(&[("b", "Test")])?).ok_or("no second change")?.0;
		assert_eq!(second.changed[0].session.as_str(), "b");
		assert_eq!((second.changed.len(), second.removed[0].as_str(), second.total), (1, "a", None));

		return Ok(());
	}
}
