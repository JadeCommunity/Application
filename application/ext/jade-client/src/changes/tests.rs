use super::ChangesReading;
use super::ViewsReading;
use crate::topic::Followed;
use crate::topic::Status;
use crate::topic::keeper::Keeper;
use serde_json::Value;
use serde_json::json;
use std::error::Error;

type TestResult = Result<(), Box<dyn Error>>;

fn marks(session: &str, added: Option<u64>) -> Value {
	return json!({
		"kind": "views/marks",
		"plugin": "git",
		"session": session,
		"marks": added.map(|added| return json!({ "linesAdded": added, "linesRemoved": 0 })),
	});
}

fn added(reading: &ViewsReading) -> Vec<(&str, u64)> {
	return reading
		.marks
		.iter()
		.filter_map(|held| return Some((held.session.as_str(), held.marks.as_ref()?.lines_added)))
		.collect();
}

#[test]
fn the_marks_of_a_session_follow_its_updates_and_a_snapshot_replaces_all() -> TestResult {
	let mut reading = ViewsReading::empty();
	let mut keeper = Keeper::default();
	let view = json!({ "plugin": "git", "kind": "changes", "name": "Changes" });
	let snapshot = json!({ "kind": "views/snapshot", "views": [view], "marks": [marks("a", Some(1))] });

	keeper.receive(&mut reading, 7, serde_json::from_value(snapshot)?);
	assert_eq!((added(&reading), reading.views.len(), &reading.status), (vec![("a", 1)], 1, &Status::Ready));

	assert!(
		keeper
			.receive(&mut reading, 8, serde_json::from_value(marks("b", Some(2)))?)
			.changed
	);
	assert!(
		!keeper
			.receive(&mut reading, 9, serde_json::from_value(marks("b", Some(2)))?)
			.changed
	);
	assert!(
		keeper
			.receive(&mut reading, 10, serde_json::from_value(marks("a", Some(3)))?)
			.changed
	);
	assert_eq!(added(&reading), [("a", 3), ("b", 2)]);

	assert!(
		keeper
			.receive(&mut reading, 11, serde_json::from_value(marks("a", None))?)
			.changed
	);
	assert!(
		!keeper
			.receive(&mut reading, 12, serde_json::from_value(marks("a", None))?)
			.changed
	);
	assert_eq!(added(&reading), [("b", 2)]);

	let off = json!({ "kind": "views/snapshot", "views": [], "marks": [] });

	assert!(keeper.receive(&mut reading, 13, serde_json::from_value(off)?).changed);
	assert_eq!((added(&reading), reading.views.len()), (vec![], 0));

	return Ok(());
}

#[test]
fn a_problem_comes_beside_the_changes_of_before() -> TestResult {
	let mut reading = ChangesReading::empty();
	let repository = json!({
		"folder": "/work/Host",
		"name": "Host",
		"comparedWith": "main",
		"edited": { "files": [], "count": 0, "linesAdded": 0, "linesRemoved": 0 },
	});

	let snapshot = json!({ "kind": "changes/snapshot", "repositories": [repository], "problem": "git ended with 128" });

	assert_eq!((reading.snapshot.repositories.is_none(), &reading.status), (true, &Status::Loading));
	assert!(reading.apply(serde_json::from_value(snapshot.clone())?));
	assert!(!reading.apply(serde_json::from_value(snapshot)?), "the same again is no change");
	assert_eq!(reading.snapshot.repositories.as_ref().map(Vec::len), Some(1));
	assert_eq!(reading.snapshot.problem.as_deref(), Some("git ended with 128"));

	return Ok(());
}
