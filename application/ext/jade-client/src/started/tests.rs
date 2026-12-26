use super::StartedReading;
use crate::topic::Followed;
use crate::topic::Status;
use crate::topic::keeper::Keeper;
use serde_json::Value;
use serde_json::json;
use std::error::Error;

type TestResult = Result<(), Box<dyn Error>>;

fn entry(session: &str, activity: &str) -> Value {
	return json!({ "session": session, "activity": activity, "permissionRequests": [], "questions": [] });
}

fn cost(amount: f64) -> Value {
	return json!([{ "amount": amount, "currency": "USD" }]);
}

/// Applies an update of that kind, and tells whether it changed anything.
fn apply(reading: &mut StartedReading, kind: &str, mut update: Value) -> Result<bool, serde_json::Error> {
	update["kind"] = json!(kind);

	return Ok(reading.apply(serde_json::from_value(update)?));
}

fn activities(reading: &StartedReading) -> Vec<(&str, Option<&str>)> {
	return reading
		.entries
		.iter()
		.map(|entry| return (entry.session.as_str(), entry.activity.as_deref()))
		.collect();
}

#[test]
fn what_the_sessions_do_follows_its_updates() -> TestResult {
	let mut reading = StartedReading::empty();
	let snapshot = json!({ "sessions": [entry("a", "Read"), entry("b", "Write")], "total": cost(1.0) });

	assert!(apply(&mut reading, "started/snapshot", snapshot.clone())?);
	assert!(!apply(&mut reading, "started/snapshot", snapshot)?, "the same again is no change");

	assert!(apply(&mut reading, "started/session", entry("a", "Test"))?);
	assert!(!apply(&mut reading, "started/session", entry("a", "Test"))?);
	assert!(apply(&mut reading, "started/session", entry("c", "Search"))?);
	assert_eq!(activities(&reading), [("a", Some("Test")), ("b", Some("Write")), ("c", Some("Search"))]);

	assert!(apply(&mut reading, "started/sessionRemoved", json!({ "session": "b" }))?);
	assert!(!apply(&mut reading, "started/sessionRemoved", json!({ "session": "b" }))?);
	assert_eq!(activities(&reading), [("a", Some("Test")), ("c", Some("Search"))]);

	assert!(apply(&mut reading, "started/total", json!({ "total": cost(2.5) }))?);
	assert_eq!(serde_json::to_value(&reading.total)?, cost(2.5));

	return Ok(());
}

#[test]
fn a_subscription_starts_with_the_snapshot_and_goes_on_with_the_updates_after_it() -> TestResult {
	let mut reading = StartedReading::empty();
	let mut keeper = Keeper::default();
	let mut snapshot = json!({ "sessions": [entry("a", "Read")], "total": [] });
	let mut change = entry("a", "Test");

	snapshot["kind"] = json!("started/snapshot");
	change["kind"] = json!("started/session");

	keeper.receive(&mut reading, 7, serde_json::from_value(snapshot)?);
	assert_eq!((activities(&reading), &reading.status), (vec![("a", Some("Read"))], &Status::Ready));

	keeper.receive(&mut reading, 8, serde_json::from_value(change)?);
	assert_eq!(activities(&reading), [("a", Some("Test"))]);

	return Ok(());
}
