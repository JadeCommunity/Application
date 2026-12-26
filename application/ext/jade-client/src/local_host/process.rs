use super::HostEnd;
use super::HostFailure;
use super::HostLauncher;
use super::HostTrace;
use super::PROGRAM_VARIABLE;
use super::log::HostLog;
use super::log::log_path;
use std::io;
use std::os::unix::process::ExitStatusExt;
use std::path::PathBuf;
use std::process::ExitStatus;
use std::process::Stdio;
use thiserror::Error;
use tokio::process::Command;

/// Runs `jade serve` for a state directory, as a process of its own that outlives the application.
///
/// The process leads its own process group, so a signal that the terminal sends to the application does not
/// reach it, and nothing kills it when the application quits. Its standard output and error go to the log file
/// of the state directory.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HostProcess {
	/// The `jade` program. `None` fails the start and names the setting that is missing.
	program: Option<PathBuf>,

	state_directory: PathBuf,
}

impl HostProcess {
	/// A process of `program`, which [`host_program`](super::host_program) finds.
	#[must_use]
	pub fn new(program: Option<PathBuf>, state_directory: impl Into<PathBuf>) -> Self {
		return Self { program, state_directory: state_directory.into() };
	}

	/// Runs the host to its end. Gives what it said, and whether it ended without an error.
	async fn run(&self) -> Result<(String, bool), LaunchError> {
		let program = self.program.as_deref().ok_or(LaunchError::NoProgram)?;

		// Told apart from a program that fails, because then there is a command that helps, and no log.
		if !program.exists() {
			return Err(LaunchError::Missing { program: program.to_path_buf() });
		}

		let log = HostLog::open(&self.state_directory)
			.map_err(|source| LaunchError::Log { path: log_path(&self.state_directory), source })?;

		let (standard_output, standard_error) = log
			.outputs()
			.map_err(|source| LaunchError::Log { path: log.path().to_path_buf(), source })?;

		let mut child = Command::new(program)
			.arg("serve")
			.arg("--state-directory")
			.arg(&self.state_directory)
			.stdin(Stdio::null())
			.stdout(standard_output)
			.stderr(standard_error)
			.process_group(0)
			.spawn()
			.map_err(|source| LaunchError::Start { program: program.to_path_buf(), source })?;

		let status = child.wait().await.map_err(LaunchError::Wait)?;
		let written = log.written();

		let reason = if written.is_empty() { describe(status) } else { written };

		return Ok((reason, status.success()));
	}
}

impl HostLauncher for HostProcess {
	fn log_file(&self) -> Option<PathBuf> {
		return Some(log_path(&self.state_directory)).filter(|path| path.exists());
	}

	fn trace(&self) -> HostTrace {
		return HostTrace::read(&self.state_directory);
	}

	async fn start(&self) -> HostEnd {
		let outcome = self.run().await;
		let has_run = !matches!(outcome, Err(LaunchError::NoProgram | LaunchError::Missing { .. }));
		let log_file = has_run.then(|| log_path(&self.state_directory));

		let (reason, was_stopped) = outcome.unwrap_or_else(|error| return (error.to_string(), false));

		return HostEnd { failure: HostFailure { reason, log_file }, was_stopped };
	}
}

/// Why the application could not run the host program, or lost track of it.
#[derive(Debug, Error)]
enum LaunchError {
	#[error(
		"This copy of Jade has no host program in it, and {PROGRAM_VARIABLE} names none. Open the window from the devenv shell, which sets it."
	)]
	NoProgram,

	#[error("There is no program at {}. To build it, run: devenv tasks run application:host", program.display())]
	Missing { program: PathBuf },

	#[error("cannot open the log file {}: {source}", path.display())]
	Log { path: PathBuf, source: io::Error },

	#[error("cannot start {}: {source}", program.display())]
	Start { program: PathBuf, source: io::Error },

	#[error("cannot wait for the host: {0}")]
	Wait(io::Error),
}

fn describe(status: ExitStatus) -> String {
	if let Some(code) = status.code() {
		return format!("the host exited with code {code} and wrote nothing");
	}

	if let Some(signal) = status.signal() {
		return format!("a signal ended the host: {signal}");
	}

	return "the host ended".to_owned();
}
