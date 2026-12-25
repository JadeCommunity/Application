use super::plan::Target;
use std::path::Path;
use thiserror::Error;

/// The system did not make the image.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
#[error("the system cannot convert the image")]
pub struct NotConverted;

/// Writes the image of the file `from` as `target` into the file `to`.
///
/// macOS has a program for it, which reads whatever the system shows, such as the photos of an iPhone.
#[cfg(target_os = "macos")]
pub async fn convert(from: &Path, to: &Path, target: &Target) -> Result<(), NotConverted> {
	use jade_protocol::ImageMediaType;
	use std::process::Stdio;
	use std::time::Duration;
	use tokio::process::Command;
	use tokio::time::timeout;

	const PROGRAM: &str = "/usr/bin/sips";

	/// A photo of 50 megapixels takes about 2 seconds.
	const LONGEST: Duration = Duration::from_secs(30);

	let mut command = Command::new(PROGRAM);

	match target.media_type {
		ImageMediaType::Jpeg => command.args(["-s", "format", "jpeg", "-s", "formatOptions", "85"]),
		_ => command.args(["-s", "format", "png"]),
	};

	if let Some(side) = target.side {
		command.arg("-Z").arg(side.to_string());
	}

	command
		.arg(from)
		.arg("--out")
		.arg(to)
		.stdin(Stdio::null())
		.stdout(Stdio::null())
		.stderr(Stdio::null())
		.kill_on_drop(true);

	let status = timeout(LONGEST, command.status()).await;

	return match status {
		Ok(Ok(status)) if status.success() => Ok(()),
		_ => Err(NotConverted),
	};
}

/// No other system has a program for it that is always there.
#[cfg(not(target_os = "macos"))]
// It has the signature of the one of macOS.
#[allow(clippy::unused_async)]
pub async fn convert(_from: &Path, _to: &Path, _target: &Target) -> Result<(), NotConverted> {
	return Err(NotConverted);
}
