use jade_protocol::location::default_state_directory;
use std::env;
use std::ffi::OsString;
use std::path::PathBuf;

/// The environment variable with the path of the `jade` program that runs the host (D-0065).
///
/// It is the setting of a development build. The package that ships `jade` with the application will name the program
/// itself (M-0005).
pub const PROGRAM_VARIABLE: &str = "JADE_HOST_PROGRAM";

/// The environment variable with the state directory of the host, for a build that must leave the person's own alone.
///
/// A worktree and a test set it. Every host of a state directory is the same one to the application, whichever program
/// started it, so without a directory of its own a worktree would share the host of the person.
pub const STATE_DIRECTORY_VARIABLE: &str = "JADE_STATE_DIRECTORY";

/// The program that [`PROGRAM_VARIABLE`] names, or `None` when it is not set or empty.
#[must_use]
pub fn program_from_environment() -> Option<PathBuf> {
	return path_of(env::var_os(PROGRAM_VARIABLE));
}

/// The state directory that [`STATE_DIRECTORY_VARIABLE`] names, or the default one (D-0076). `None` when there is
/// neither, because `HOME` is not usable.
#[must_use]
pub fn state_directory_from_environment() -> Option<PathBuf> {
	return path_of(env::var_os(STATE_DIRECTORY_VARIABLE)).or_else(default_state_directory);
}

fn path_of(value: Option<OsString>) -> Option<PathBuf> {
	return value.filter(|path| !path.is_empty()).map(PathBuf::from);
}

#[cfg(test)]
mod tests {
	use super::path_of;
	use std::ffi::OsString;
	use std::path::PathBuf;

	#[test]
	fn an_empty_setting_counts_as_none() {
		assert_eq!(path_of(None), None);
		assert_eq!(path_of(Some(OsString::new())), None);
		assert_eq!(path_of(Some(OsString::from("/state"))), Some(PathBuf::from("/state")));
	}
}
