use jade_protocol::location::default_state_directory;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::path::Path;
use std::path::PathBuf;

/// The environment variable with the path of the `jade` program that runs the host (D-0065), for a copy in development.
/// The installed application has the program in it and does not read the variable.
pub const PROGRAM_VARIABLE: &str = "JADE_HOST_PROGRAM";

/// The environment variable with the state directory of the host, for a copy in development. The installed application
/// does not read it.
///
/// A worktree and a test set it. Every host of a state directory is the same one to the application, whichever program
/// started it, so without a directory of its own a worktree would share the host of the main checkout.
pub const STATE_DIRECTORY_VARIABLE: &str = "JADE_STATE_DIRECTORY";

/// The name of the state directory of a copy in development, beside the default one. `devenv.nix` has it too.
const DEVELOPMENT_DIRECTORY: &str = "jade-development";

/// The program that runs the host of this copy of the application. `None` when neither the package nor
/// [`PROGRAM_VARIABLE`] has one.
#[must_use]
pub fn host_program() -> Option<PathBuf> {
	return Package::of_this_process()
		.map(|package| return package.program())
		.or_else(|| return path_of(env::var_os(PROGRAM_VARIABLE)));
}

/// The state directory of the host of this copy of the application (D-0146). `None` when `HOME` is not usable.
///
/// The installed application has the default one (D-0076). A copy in development has the one that
/// [`STATE_DIRECTORY_VARIABLE`] names, or one beside the default, so it never meets the host of the installed one.
#[must_use]
pub fn host_state_directory() -> Option<PathBuf> {
	if let Some(package) = Package::of_this_process() {
		return package.state_directory().or_else(default_state_directory);
	}

	return path_of(env::var_os(STATE_DIRECTORY_VARIABLE))
		.or_else(|| return Some(default_state_directory()?.with_file_name(DEVELOPMENT_DIRECTORY)));
}

/// The folder `Contents` of an application that has its host in it, which `devenv tasks run application:install` makes.
///
/// What is in it counts, and not the environment: `open` gives an application the variables of the shell that it runs in,
/// and the shell of a checkout names the host in development.
struct Package(PathBuf);

impl Package {
	fn of_this_process() -> Option<Self> {
		return Self::of(&env::current_exe().ok()?);
	}

	/// The package of `executable`, which is in `Contents/MacOS`. `None` for a build without a host in it.
	fn of(executable: &Path) -> Option<Self> {
		let package = Self(executable.parent()?.parent()?.to_path_buf());

		return package.program().is_file().then_some(package);
	}

	/// The program is not beside the executable, which is `Jade`: a Mac takes `Jade` and `jade` for one file.
	fn program(&self) -> PathBuf {
		return self.0.join("Helpers/jade");
	}

	/// The state directory that the package names. Only a trial has one, so that it leaves that of the person alone.
	fn state_directory(&self) -> Option<PathBuf> {
		let path = fs::read_to_string(self.0.join("Resources/state-directory")).ok()?;

		return path_of(Some(path.trim_end().into()));
	}
}

fn path_of(value: Option<OsString>) -> Option<PathBuf> {
	return value.filter(|path| !path.is_empty()).map(PathBuf::from);
}

#[cfg(test)]
mod tests {
	use super::Package;
	use super::path_of;
	use std::ffi::OsString;
	use std::fs;
	use std::path::PathBuf;
	use tempfile::TempDir;

	type TestResult = Result<(), Box<dyn std::error::Error>>;

	#[test]
	fn an_empty_setting_counts_as_none() {
		assert_eq!(path_of(None), None);
		assert_eq!(path_of(Some(OsString::new())), None);
		assert_eq!(path_of(Some(OsString::from("/state"))), Some(PathBuf::from("/state")));
	}

	#[test]
	fn an_application_is_a_package_once_it_has_its_host() -> TestResult {
		let folder = TempDir::new()?;
		let contents = folder.path().join("Jade.app/Contents");
		let executable = contents.join("MacOS/Jade");

		assert!(Package::of(&executable).is_none());

		fs::create_dir_all(contents.join("Helpers"))?;
		fs::write(contents.join("Helpers/jade"), "")?;

		let package = Package::of(&executable).ok_or("the application has its host")?;

		assert_eq!(package.program(), contents.join("Helpers/jade"));
		assert_eq!(package.state_directory(), None);

		return Ok(());
	}

	#[test]
	fn a_trial_names_its_state_directory() -> TestResult {
		let folder = TempDir::new()?;
		let package = Package(folder.path().to_path_buf());

		fs::create_dir(folder.path().join("Resources"))?;
		fs::write(folder.path().join("Resources/state-directory"), "/tmp/trial/state\n")?;

		assert_eq!(package.state_directory(), Some(PathBuf::from("/tmp/trial/state")));

		return Ok(());
	}
}
