//! The views of plugins, the marks of the sessions, and the changes of the open one.

use super::plain::Plain;
use super::share::Share;
use super::values::ListState;
use crate::changes::ChangesReading;
use crate::changes::ViewsReading;
use jade_protocol::ChangedRepository;
use jade_protocol::ChangesSnapshot;
use jade_protocol::SessionMarks;
use jade_protocol::View;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;

/// What changed since the last call. The first one brings all of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct ViewsChanges {
	/// Every view, when one came or went.
	pub views: Option<Vec<View>>,

	/// The marks that are new or different. One without marks takes those of the session away.
	pub marks: Vec<SessionMarks>,
}

/// What the function that follows the views has.
#[derive(Debug, Default)]
pub struct ViewsShare {
	views: Vec<View>,
	marks: Vec<SessionMarks>,
}

impl Share for ViewsShare {
	type Source = ViewsReading;
	type Change = Plain<ViewsChanges>;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let is_same = |first: &SessionMarks, second: &SessionMarks| {
			return first.session == second.session && first.plugin == second.plugin;
		};

		let gone = self
			.marks
			.iter()
			.filter(|held| return !source.marks.iter().any(|marks| return is_same(marks, held)))
			.map(|held| return SessionMarks { marks: None, ..held.clone() });

		let changed = source.marks.iter().filter(|marks| return !self.marks.contains(marks)).cloned();
		let marks: Vec<_> = gone.chain(changed).collect();
		let views = (self.views != source.views).then(|| return source.views.clone());

		if marks.is_empty() && views.is_none() {
			return None;
		}

		self.views.clone_from(&source.views);
		self.marks.clone_from(&source.marks);

		return Some(Plain(ViewsChanges { views, marks }));
	}
}

/// What a plugin says about the changes of the open session. Each one replaces the one before whole.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct OpenChanges {
	/// Absent until the plugin answered for the first time. Empty when the session works in no repository.
	pub repositories: Option<Vec<ChangedRepository>>,

	/// Why the plugin could not say it the last time, in its words. The repositories are then from the time before.
	pub problem: Option<String>,

	pub status: ListState,
}

/// What the function that follows the changes has.
#[derive(Debug, Default)]
pub struct ChangesShare(Option<(ChangesSnapshot, ListState)>);

impl Share for ChangesShare {
	type Source = ChangesReading;
	type Change = Plain<OpenChanges>;

	fn update(&mut self, source: &Self::Source) -> Option<Self::Change> {
		let status = ListState::from(&source.status);

		if self
			.0
			.as_ref()
			.is_some_and(|(snapshot, held)| return *snapshot == source.snapshot && *held == status)
		{
			return None;
		}

		self.0 = Some((source.snapshot.clone(), status));

		let ChangesSnapshot { repositories, problem } = source.snapshot.clone();

		return Some(Plain(OpenChanges { repositories, problem, status }));
	}
}

#[cfg(test)]
mod tests {
	use super::ViewsShare;
	use crate::changes::ViewsReading;
	use crate::interface::share::Share;
	use crate::topic::Followed;
	use serde_json::Value;
	use serde_json::json;
	use std::error::Error;

	fn reading(marks: &[(&str, u64)]) -> Result<ViewsReading, serde_json::Error> {
		let marks: Vec<Value> = marks
			.iter()
			.map(|(session, added)| {
				return json!({
					"plugin": "git",
					"session": session,
					"marks": { "linesAdded": added, "linesRemoved": 0 },
				});
			})
			.collect();

		let views = json!([{ "plugin": "git", "kind": "changes", "name": "Changes" }]);
		let mut reading = ViewsReading::empty();

		reading.apply(serde_json::from_value(json!({ "kind": "views/snapshot", "views": views, "marks": marks }))?);

		return Ok(reading);
	}

	#[test]
	fn a_mark_of_one_session_carries_that_one_alone() -> Result<(), Box<dyn Error>> {
		let mut share = ViewsShare::default();
		let first = share.update(&reading(&[("a", 1), ("b", 2)])?).ok_or("no first change")?.0;

		assert_eq!((first.views.map(|views| return views.len()), first.marks.len()), (Some(1), 2));
		assert!(share.update(&reading(&[("a", 1), ("b", 2)])?).is_none());

		let second = share.update(&reading(&[("b", 3)])?).ok_or("no second change")?.0;
		let marks: Vec<_> = second
			.marks
			.iter()
			.map(|held| return (held.session.as_str(), held.marks.as_ref().map(|marks| return marks.lines_added)))
			.collect();

		assert_eq!((second.views, marks), (None, vec![("a", None), ("b", Some(3))]));

		return Ok(());
	}
}
