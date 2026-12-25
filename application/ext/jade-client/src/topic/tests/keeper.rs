//! The rules of a topic, on recorded updates of a session and no connection.

use crate::Status;
use crate::SubscriptionError;
use crate::session::SessionReading;
use crate::session::tests::support::SNAPSHOT;
use crate::session::tests::support::TestResult;
use crate::session::tests::support::live;
use crate::session::tests::support::snapshot;
use crate::session::tests::support::state;
use crate::session::tests::support::update;
use crate::session::tests::support::value;
use crate::topic::Followed;
use crate::topic::keeper::Keeper;
use crate::topic::keeper::Outcome;
use crate::topic::keeper::fail;
use serde_json::json;

pub const CHANGED: Outcome = Outcome { changed: true, gap: false };
pub const UNCHANGED: Outcome = Outcome { changed: false, gap: false };
const GAP: Outcome = Outcome { changed: false, gap: true };

#[test]
fn a_state_starts_loading_and_empty() {
	let reading = SessionReading::empty();
	let keeper = Keeper::default();

	assert_eq!(reading.state, None);
	assert_eq!(reading.status, Status::Loading);
	assert_eq!(keeper.sequence(), None);
}

#[test]
fn an_update_before_the_first_snapshot_is_ignored() -> TestResult {
	let mut keeper = Keeper::default();
	let mut reading = SessionReading::empty();

	let turn = update(json!({ "kind": "session/turn", "session": "session-1", "state": "idle" }))?;

	assert_eq!(keeper.receive(&mut reading, 19, turn), UNCHANGED);
	assert_eq!(reading, SessionReading::empty());
	assert_eq!(keeper.sequence(), None);

	return Ok(());
}

#[test]
fn the_same_snapshot_again_changes_nothing() -> TestResult {
	let (mut keeper, mut reading) = live(20)?;

	assert_eq!(keeper.receive(&mut reading, 20, snapshot()?), UNCHANGED);

	return Ok(());
}

#[test]
fn a_gap_is_not_applied_and_asks_for_the_updates_after_the_last_one() -> TestResult {
	let (mut keeper, mut reading) = live(20)?;
	let before = reading.clone();

	let skipped = update(json!({ "kind": "session/turn", "session": "session-1", "state": "idle" }))?;
	let outcome = keeper.receive(&mut reading, 23, skipped);

	assert_eq!(outcome, GAP);
	assert_eq!(reading, before, "the update is not applied");
	assert_eq!(keeper.sequence(), Some(20), "the host is asked for the updates after 20");

	return Ok(());
}

#[test]
fn an_update_that_arrives_again_changes_nothing() -> TestResult {
	let (mut keeper, mut reading) = live(20)?;
	let before = reading.clone();

	let again = update(json!({ "kind": "session/turn", "session": "session-1", "state": "idle" }))?;

	assert_eq!(keeper.receive(&mut reading, 19, again.clone()), UNCHANGED);
	assert_eq!(keeper.receive(&mut reading, 20, again), UNCHANGED);
	assert_eq!(reading, before);
	assert_eq!(keeper.sequence(), Some(20));

	return Ok(());
}

#[test]
fn an_update_of_a_kind_nobody_knows_counts_in_the_sequence() -> TestResult {
	let (mut keeper, mut reading) = live(20)?;

	let outcome =
		keeper.receive(&mut reading, 21, update(json!({ "kind": "session/hologram", "session": "session-1" }))?);

	assert_eq!(outcome, UNCHANGED);
	assert_eq!(keeper.sequence(), Some(21));

	return Ok(());
}

#[test]
fn a_restart_keeps_the_state_until_the_new_snapshot() -> TestResult {
	let (mut keeper, mut reading) = live(20)?;

	let outcome = keeper.restart(&mut reading);

	assert_eq!(outcome, CHANGED);
	assert_eq!(reading.status, Status::Loading);
	assert_eq!(keeper.sequence(), None);
	assert_eq!(state(&reading)?.transcript.len(), 4, "the state stays, so a view can show it as stale");

	// A host that started again counts from the start.
	let mut replacement = value(SNAPSHOT)?;
	replacement["transcript"] = json!([]);

	keeper.receive(&mut reading, 1, update(replacement)?);

	assert_eq!(reading.status, Status::Ready);
	assert_eq!(state(&reading)?.transcript, []);
	assert_eq!(keeper.sequence(), Some(1));

	return Ok(());
}

#[test]
fn a_topic_that_failed_keeps_its_last_state() -> TestResult {
	let (_, mut reading) = live(20)?;

	let outcome = fail(&mut reading, SubscriptionError::Stopped);

	assert_eq!(outcome, CHANGED);
	assert_eq!(reading.status, Status::Failed(SubscriptionError::Stopped));
	assert!(reading.state.is_some());

	return Ok(());
}
