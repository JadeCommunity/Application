//! The host of this computer (D-0086): the connection to it, and how the application starts one.
//!
//! [`LocalHost`] connects through a [`Client`](crate::Client) when the application opens. When no host answers the
//! first attempt, it starts one with a [`HostLauncher`], and it brings back one that crashed, which [`HostTrace`] tells from
//! one that was stopped. The launcher of the application is [`HostProcess`]: `jade serve`, detached, so that the host keeps
//! running after the application quits. The program comes from the package of the
//! application or from a setting, [`PROGRAM_VARIABLE`], and never from a search. [`LocalHostState`] follows the state of
//! the client, and adds what became of the host that the application started.

pub use self::connection::LocalHost;
pub use self::failure::HostFailure;
pub use self::launcher::HostEnd;
pub use self::launcher::HostLauncher;
pub use self::log::log_path;
pub use self::process::HostProcess;
pub use self::settings::PROGRAM_VARIABLE;
pub use self::settings::STATE_DIRECTORY_VARIABLE;
pub use self::settings::host_program;
pub use self::settings::host_state_directory;
pub use self::state::LocalHostState;
pub use self::trace::HostTrace;

mod connection;
mod failure;
mod launcher;
mod log;
mod process;
mod progress;
mod settings;
mod state;
mod trace;

#[cfg(test)]
mod tests;
