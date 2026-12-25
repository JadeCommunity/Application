use super::Failure;
use super::plugin::Turn;
use super::plugin::write_script;
use jade_client::Client;
use jade_client::ClientConfiguration;
use jade_client::List;
use jade_client::ListStatus;
use jade_host::session_store::SessionStore;
use jade_host::session_store::StoredProject;
use jade_protocol::AgentIdentifier;
use jade_protocol::PermissionAnswerParameters;
use jade_protocol::PermissionOptionIdentifier;
use jade_protocol::PermissionRequestIdentifier;
use jade_protocol::ProjectIdentifier;
use jade_protocol::PromptContent;
use jade_protocol::Session;
use jade_protocol::SessionCreateParameters;
use jade_protocol::SessionPromptParameters;
use jade_protocol::SessionState;
use jade_protocol::TextContent;
use jade_protocol::Timestamp;
use jade_protocol::method::PermissionAnswer;
use jade_protocol::method::SessionCreate;
use jade_protocol::method::SessionParameters;
use jade_protocol::method::SessionPrompt;
use jade_protocol::method::SessionSettle;
use std::fs;
use std::path::Path;
use std::time::Duration;
use tokio::time::sleep;

/// A session for each state, told apart by its project, because the scripted agent gives no titles.
struct Sample {
	project: &'static str,
	agent: &'static str,
	turn: Turn,
	settled: bool,
}

const SAMPLES: [Sample; 5] = [
	Sample { project: "Application", agent: "claude-code", turn: Turn::Asks, settled: false },
	Sample { project: "Host", agent: "pi", turn: Turn::GoesOn, settled: false },
	Sample { project: "Plugins", agent: "pi", turn: Turn::Ends, settled: false },
	Sample { project: "Database", agent: "claude-code", turn: Turn::Ends, settled: false },
	Sample { project: "Documentation", agent: "claude-code", turn: Turn::Ends, settled: true },
];

/// The project whose sessions the other device answers.
const ANSWERED_ELSEWHERE: &str = "documentation";

/// How long the other device takes to answer, which is long enough to see the request wait.
const ANSWER_PAUSE: Duration = Duration::from_millis(300);

/// Adds a project for each sample to a new database. The folder of each project is in `folder`.
pub fn add_projects(store: &SessionStore, folder: &Path) -> Result<(), Failure> {
	for (position, sample) in (1..).zip(&SAMPLES) {
		let folder = folder.join(sample.project);
		fs::create_dir_all(&folder)?;

		store.insert_project(&StoredProject {
			identifier: ProjectIdentifier::new(sample.project.to_lowercase()),
			name: sample.project.to_owned(),
			folder,
			created_at: Timestamp(position),
		})?;
	}

	return Ok(());
}

/// Starts the sessions on the host of `state_directory`, one after the other, and brings each to its state.
pub async fn start_sessions(state_directory: &Path) -> Result<(), Failure> {
	let client = Client::start(ClientConfiguration::in_state_directory(state_directory));
	let mut sessions = List::<Session>::start(&client).watch();

	for sample in SAMPLES {
		// The agent reads the steps as it starts.
		write_script(state_directory, sample.agent, sample.turn)?;

		let created = client
			.request::<SessionCreate>(&SessionCreateParameters {
				project: Some(ProjectIdentifier::new(sample.project.to_lowercase())),
				agent: AgentIdentifier::new(sample.agent),
				model: None,
				mode: None,
			})
			.await?;

		let session = created.identifier;

		client
			.request::<SessionPrompt>(&SessionPromptParameters {
				session: session.clone(),
				prompt: vec![PromptContent::Text(TextContent::new("Start with the first step."))],
			})
			.await?;

		sessions
			.wait_for(|listing| {
				return listing
					.entries
					.iter()
					.any(|entry| return entry.identifier == session && sample.turn.is_reached(entry));
			})
			.await?;

		if sample.settled {
			client.request::<SessionSettle>(&SessionParameters { session }).await?;
		}
	}

	// The agents that start from now on wait for the person, each in its own way.
	write_script(state_directory, "claude-code", Turn::Asks)?;
	write_script(state_directory, "pi", Turn::AsksQuestion)?;

	return Ok(());
}

/// Waits until a session is active. Without one, a host that came back would go again at once.
pub async fn until_one_active(state_directory: &Path) -> Result<(), Failure> {
	let client = Client::start(ClientConfiguration::in_state_directory(state_directory));
	let mut sessions = List::<Session>::start(&client).watch();

	sessions
		.wait_for(|listing| return listing.entries.iter().any(is_active))
		.await?;

	return Ok(());
}

/// Waits until the person settles the last active session. A session that works or waits is not one, because settling it
/// takes effect when its turn ends (D-0041).
///
/// It can be settled before this looks for the first time, because a test sees a session as soon as the host has it.
pub async fn until_none_active(state_directory: &Path) -> Result<(), Failure> {
	let client = Client::start(ClientConfiguration::in_state_directory(state_directory));
	let mut sessions = List::<Session>::start(&client).watch();

	sessions
		.wait_for(|listing| {
			return listing.status == ListStatus::Ready && !listing.entries.iter().any(is_active);
		})
		.await?;

	return Ok(());
}

fn is_active(session: &Session) -> bool {
	return session.state == SessionState::Active;
}

/// Allows what the sessions of one project ask for, as another device of the person does.
pub async fn answer_elsewhere(state_directory: &Path) -> Result<(), Failure> {
	let client = Client::start(ClientConfiguration {
		name: Some("Phone".to_owned()),
		..ClientConfiguration::in_state_directory(state_directory)
	});

	let mut sessions = List::<Session>::start(&client).watch();
	let project = ProjectIdentifier::new(ANSWERED_ELSEWHERE);
	let waits = |session: &Session| return session.project.as_ref() == Some(&project) && session.waiting_for_person;

	loop {
		let waiting = sessions
			.wait_for(|listing| return listing.entries.iter().any(waits))
			.await?
			.entries
			.iter()
			.find(|session| return waits(session))
			.map(|session| return session.identifier.clone());

		sleep(ANSWER_PAUSE).await;

		if let Some(session) = waiting {
			// The plugin gives its only request these names.
			client
				.request::<PermissionAnswer>(&PermissionAnswerParameters {
					session,
					request: PermissionRequestIdentifier::new("request"),
					option: PermissionOptionIdentifier::new("allow"),
				})
				.await?;
		}

		sessions.wait_for(|listing| return !listing.entries.iter().any(waits)).await?;
	}
}

impl Turn {
	/// Whether the turn of `session` came to the point where this one stays. The agent gave its own session, so it also
	/// read its steps, and those of the next agent can replace them.
	fn is_reached(self, session: &Session) -> bool {
		return session.agent_session.is_some()
			&& match self {
				Self::Asks | Self::AsksQuestion => session.waiting_for_person,
				Self::GoesOn => session.state == SessionState::Working,
				Self::Ends => session.state == SessionState::Active,
			};
	}
}
