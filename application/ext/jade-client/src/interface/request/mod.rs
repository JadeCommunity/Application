//! What the person asks the host to do, and what came of it.

pub use self::answer::HostAnswer;
pub use self::failure::LocalFailure;
pub use self::failure::RequestFailure;
pub use self::outcome::ProjectOutcome;
pub use self::outcome::RequestOutcome;
pub use self::outcome::SessionOutcome;
pub use self::session::HostModelChoice;
pub use self::session::HostNewSession;

use crate::Client;
use crate::ConnectionState;
use crate::RequestError;
use jade_protocol::method::Method;

mod answer;
mod failure;
mod outcome;
mod session;

/// Sends a request of the person to the host, and never twice.
///
/// While the host is away it fails at once, so that nothing which the person forgot about happens when the host is back.
/// When the host goes before it answers, [`Client::request`] decides: the same run of the host gets the request again with
/// the same key and runs it once, and a host that restarted does not get it.
pub async fn send<M>(client: &Client, parameters: &M::Parameters) -> Result<M::Result, RequestFailure>
where
	M: Method<Parameters: Sync>,
	RequestFailure: From<M::Error>,
{
	if client.state() != ConnectionState::Connected {
		return Err(LocalFailure::HostAway.into());
	}

	return client
		.request::<M>(parameters)
		.await
		.map_err(<RequestFailure as From<RequestError<M::Error>>>::from);
}
