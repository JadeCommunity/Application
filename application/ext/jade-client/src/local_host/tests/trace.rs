use super::support::TestResult;
use crate::local_host::HostTrace;
use jade_host::state::HostLock;
use jade_host::state::LOCK_FILE_NAME;
use std::fs;
use tempfile::TempDir;

#[test]
fn trace_follows_the_lock_of_a_real_host() -> TestResult {
	let directory = TempDir::new()?;

	assert_eq!(HostTrace::read(directory.path()), HostTrace::Stopped);

	let lock = HostLock::acquire(directory.path())?;
	let written = fs::read(directory.path().join(LOCK_FILE_NAME))?;

	assert_eq!(HostTrace::read(directory.path()), HostTrace::Held);

	drop(lock);
	assert_eq!(HostTrace::read(directory.path()), HostTrace::Stopped);

	// What stays when the operating system ends a host: the file as the host wrote it, without its lock.
	fs::write(directory.path().join(LOCK_FILE_NAME), written)?;
	assert_eq!(HostTrace::read(directory.path()), HostTrace::Crashed);

	return Ok(());
}

#[test]
fn trace_leaves_the_lock_to_the_next_host() -> TestResult {
	let directory = TempDir::new()?;

	fs::write(directory.path().join(LOCK_FILE_NAME), "1")?;
	assert_eq!(HostTrace::read(directory.path()), HostTrace::Crashed);

	let _lock = HostLock::acquire(directory.path())?;

	return Ok(());
}
