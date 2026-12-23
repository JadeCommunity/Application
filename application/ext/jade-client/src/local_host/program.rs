use std::env;
use std::path::PathBuf;

/// The environment variable with the path of the `jade` program that runs the host (D-0065).
///
/// It is the setting of a development build. The package that ships `jade` with the application will name the program
/// itself (M-0005).
pub const PROGRAM_VARIABLE: &str = "JADE_HOST_PROGRAM";

/// The program that [`PROGRAM_VARIABLE`] names, or `None` when it is not set or empty.
#[must_use]
pub fn program_from_environment() -> Option<PathBuf> {
	return env::var_os(PROGRAM_VARIABLE).filter(|path| !path.is_empty()).map(PathBuf::from);
}
