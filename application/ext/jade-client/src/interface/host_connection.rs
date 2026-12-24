use super::agent::AgentChanges;
use super::connection::Connection;
use super::folder::FolderOutcome;
use super::folder::pick;
use super::open_session::OpenSessionChanges;
use super::plugin::FailedPluginsOutcome;
use super::plugin::HostSettingValue;
use super::plugin::PluginChanges;
use super::request::HostAnswer;
use super::request::HostNewSession;
use super::request::ProjectOutcome;
use super::request::RequestFailure;
use super::request::RequestOutcome;
use super::request::SessionOutcome;
use super::request::send;
use super::values::HostProject;
use super::values::HostSession;
use super::values::HostState;
use super::values::ProjectChanges;
use super::values::SessionChanges;
use crate::Client;
use crate::local_host::log_path;
use jade_protocol::ConfigurationOptionIdentifier;
use jade_protocol::ConfigurationOptionValue;
use jade_protocol::PermissionAnswerParameters;
use jade_protocol::PermissionOptionIdentifier;
use jade_protocol::PermissionRequestIdentifier;
use jade_protocol::PluginIdentifier;
use jade_protocol::ProjectAddParameters;
use jade_protocol::ProjectIdentifier;
use jade_protocol::ProjectRemoveParameters;
use jade_protocol::ProjectRenameParameters;
use jade_protocol::PromptContent;
use jade_protocol::QuestionAnswerParameters;
use jade_protocol::QuestionIdentifier;
use jade_protocol::SelectValue;
use jade_protocol::SessionIdentifier;
use jade_protocol::SessionPromptParameters;
use jade_protocol::SessionSetConfigurationOptionParameters;
use jade_protocol::SettingSetParameters;
use jade_protocol::TextContent;
use jade_protocol::method::AgentRefresh;
use jade_protocol::method::Empty;
use jade_protocol::method::HostStatus;
use jade_protocol::method::Method;
use jade_protocol::method::PermissionAnswer;
use jade_protocol::method::ProjectAdd;
use jade_protocol::method::ProjectRemove;
use jade_protocol::method::ProjectRename;
use jade_protocol::method::QuestionAnswer;
use jade_protocol::method::SessionBringBack;
use jade_protocol::method::SessionCancel;
use jade_protocol::method::SessionCreate;
use jade_protocol::method::SessionParameters;
use jade_protocol::method::SessionPrompt;
use jade_protocol::method::SessionSetConfigurationOption;
use jade_protocol::method::SessionSettle;
use jade_protocol::method::SettingSet;
use nsh_core::prelude::Callback;
use nsh_core::prelude::Instance;
use nsh_core::prelude::Stop;
use nsh_core::prelude::class;
use nsh_core::prelude::open_path;
use std::rc::Rc;

/// The connection to the host of this computer. Only the engine that claimed the host has one.
#[class(interface)]
pub struct HostConnection {
	connection: Rc<Connection>,
}

// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it. It runs only an `async`
// function as such a task, with a Tokio runtime at hand.
#[allow(clippy::future_not_send, clippy::unused_async)]
#[class]
impl HostConnection {
	/// Follows the state of the connection. The function gets the state now, and again each time that it changes.
	#[must_use]
	pub fn on_state(&self, listener: Callback<HostState>) -> Stop {
		return self.connection.state().follow(listener);
	}

	/// Follows the agents of the host with their models. The first call brings all of them, and the next ones only what
	/// changed.
	#[must_use]
	pub fn on_agents(&self, listener: Callback<AgentChanges>) -> Stop {
		return self.connection.agents().follow(listener);
	}

	/// Follows the plugins that the host loaded, with their settings. The first call brings all of them, and the next ones
	/// only what changed.
	#[must_use]
	pub fn on_plugins(&self, listener: Callback<PluginChanges>) -> Stop {
		return self.connection.plugins().follow(listener);
	}

	/// Follows the projects of the host. The first call brings all of them, and the next ones only what changed.
	#[must_use]
	pub fn on_projects(&self, listener: Callback<ProjectChanges>) -> Stop {
		return self.connection.projects().follow(listener);
	}

	/// Follows the sessions of the host, without their transcripts. The first call brings all of them, and the next ones
	/// only what changed.
	#[must_use]
	pub fn on_sessions(&self, listener: Callback<SessionChanges>) -> Stop {
		return self.connection.sessions().follow(listener);
	}

	/// Follows one session with its transcript. The first calls bring all of it, and the next ones only what changed. There
	/// is one open session: opening another ends this one, and so does the function that this returns.
	#[must_use]
	pub fn open_session(&self, session: String, listener: Callback<OpenSessionChanges>) -> Stop {
		return self.connection.open_session().open(SessionIdentifier::new(session), listener);
	}

	/// Starts a session. Its agent runs when this resolves, and says what it offers a moment later.
	pub async fn create_session(this: Instance<Self>, session: HostNewSession) -> SessionOutcome {
		return send::<SessionCreate>(&client(&this), &session.into())
			.await
			.map(|session| return HostSession::from(&session))
			.into();
	}

	/// Sends a prompt, which starts a turn. A settled session is active again. The agent starts first when none runs the
	/// session.
	pub async fn send_prompt(this: Instance<Self>, session: String, text: String) -> RequestOutcome {
		let parameters = SessionPromptParameters {
			session: SessionIdentifier::new(session),
			prompt: vec![PromptContent::Text(TextContent::new(text))],
		};

		return send::<SessionPrompt>(&client(&this), &parameters).await.map(drop).into();
	}

	/// Asks the agent to stop the turn that runs, which ends when the agent says so. What waits for the person is cancelled
	/// at once. Without a turn it does nothing.
	pub async fn cancel_turn(this: Instance<Self>, session: String) -> RequestOutcome {
		return request::<SessionCancel>(this, SessionParameters { session: SessionIdentifier::new(session) }).await;
	}

	/// Gives an option of a session, such as its model or its effort, another of its values. The agent starts first when
	/// none runs the session.
	pub async fn choose_option(this: Instance<Self>, session: String, option: String, value: String) -> RequestOutcome {
		let parameters = SessionSetConfigurationOptionParameters {
			session: SessionIdentifier::new(session),
			option: ConfigurationOptionIdentifier::new(option),
			value: ConfigurationOptionValue::Select(SelectValue { value }),
		};

		return request::<SessionSetConfigurationOption>(this, parameters).await;
	}

	/// Answers a permission request with one of its options. The first answer wins, whichever client it comes from.
	pub async fn answer_permission(
		this: Instance<Self>,
		session: String,
		permission_request: String,
		option: String,
	) -> RequestOutcome {
		let parameters = PermissionAnswerParameters {
			session: SessionIdentifier::new(session),
			request: PermissionRequestIdentifier::new(permission_request),
			option: PermissionOptionIdentifier::new(option),
		};

		return request::<PermissionAnswer>(this, parameters).await;
	}

	/// Answers a question of the agent, or dismisses it. The first answer wins, whichever client it comes from.
	pub async fn answer_question(
		this: Instance<Self>,
		session: String,
		question: String,
		answer: HostAnswer,
	) -> RequestOutcome {
		let parameters = QuestionAnswerParameters {
			session: SessionIdentifier::new(session),
			question: QuestionIdentifier::new(question),
			answer: answer.into(),
		};

		return request::<QuestionAnswer>(this, parameters).await;
	}

	/// Settles a session (D-0069). One that runs a turn settles when the turn ends.
	pub async fn settle_session(this: Instance<Self>, session: String) -> RequestOutcome {
		return request::<SessionSettle>(this, SessionParameters { session: SessionIdentifier::new(session) }).await;
	}

	/// Makes a settled session active again. One that settles when its turn ends stays active instead.
	pub async fn bring_back_session(this: Instance<Self>, session: String) -> RequestOutcome {
		return request::<SessionBringBack>(this, SessionParameters { session: SessionIdentifier::new(session) }).await;
	}

	/// Has the host detect its agents again, such as after the person installed one or signed in to one. What it finds comes
	/// to `onAgents`, and the models of each agent a moment later. It takes about as long as the agents take to start.
	pub async fn refresh_agents(this: Instance<Self>) -> RequestOutcome {
		return send::<AgentRefresh>(&client(&this), &Empty {}).await.map(drop).into();
	}

	/// Gives a setting of a plugin another value, which the host keeps for the profile. Without a value the setting goes back
	/// to its default. The host then detects its agents again. An agent that runs keeps the values that it started with.
	pub async fn change_setting(
		this: Instance<Self>,
		plugin: String,
		key: String,
		value: Option<HostSettingValue>,
	) -> RequestOutcome {
		let parameters =
			SettingSetParameters { plugin: PluginIdentifier::new(plugin), key, value: value.map(Into::into) };

		return send::<SettingSet>(&client(&this), &parameters).await.map(drop).into();
	}

	/// The plugins that the host did not load. It loads them once, when it starts, so they stay the same until the next host.
	pub async fn failed_plugins(this: Instance<Self>) -> FailedPluginsOutcome {
		return send::<HostStatus>(&client(&this), &Empty {}).await.into();
	}

	/// Shows the dialog of the system that picks a folder of this computer, for `addProject`. `buttonLabel` is the text of the
	/// button that picks.
	pub async fn pick_folder(this: Instance<Self>, button_label: String) -> FolderOutcome {
		// NSH wants the parameter by this name. The dialog needs nothing of the host, and is here so that only the engine
		// that claimed the host can show it.
		let _ = this;

		return pick(button_label).await;
	}

	/// Adds a folder as a project. `folder` is an absolute path on the computer of the host. Without a name, the project has
	/// that of its folder.
	pub async fn add_project(this: Instance<Self>, folder: String, name: Option<String>) -> ProjectOutcome {
		return send::<ProjectAdd>(&client(&this), &ProjectAddParameters { folder, name })
			.await
			.map(|project| return HostProject::from(&project))
			.into();
	}

	/// Gives a project another name.
	pub async fn rename_project(this: Instance<Self>, project: String, name: String) -> RequestOutcome {
		let parameters = ProjectRenameParameters { project: ProjectIdentifier::new(project), name };

		return send::<ProjectRename>(&client(&this), &parameters).await.map(drop).into();
	}

	/// Removes a project, with its sessions and their transcripts, and ends their agents (D-0045). The folder and what the
	/// agents keep of their own stay.
	pub async fn remove_project(this: Instance<Self>, project: String) -> RequestOutcome {
		return request::<ProjectRemove>(this, ProjectRemoveParameters { project: ProjectIdentifier::new(project) })
			.await;
	}

	/// Looks for a host again and starts one when none runs, after the state `notStarted` or `versionNotSupported`. In
	/// another state it does nothing, because the connection goes on by itself.
	pub async fn try_again(this: Instance<Self>) {
		this.with(|held| held.connection.try_again());
	}

	/// Opens the log of the host in the application of the person for such files.
	///
	/// # Errors
	///
	/// Rejects when there is no log, and when nothing opens it.
	pub async fn open_log(this: Instance<Self>) -> Result<(), String> {
		let path = this.with(|held| return log_path(held.connection.state_directory()));

		return open_path(path).await;
	}
}

impl HostConnection {
	pub(super) const fn new(connection: Rc<Connection>) -> Self {
		return Self { connection };
	}
}

fn client(connection: &Instance<HostConnection>) -> Client {
	return connection.with(|held| return held.connection.client());
}

/// Sends a request whose result is only that the host did it.
// As above.
#[allow(clippy::future_not_send)]
async fn request<M>(connection: Instance<HostConnection>, parameters: M::Parameters) -> RequestOutcome
where
	M: Method<Parameters: Sync, Result = ()>,
	RequestFailure: From<M::Error>,
{
	return send::<M>(&client(&connection), &parameters).await.into();
}
