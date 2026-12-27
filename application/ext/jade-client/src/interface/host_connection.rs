use super::changes::OpenChanges;
use super::changes::ViewsChanges;
use super::connection::Connection;
use super::draft::HostDraft;
use super::draft::bring;
use super::image::FittedImages;
use super::image::HostImage;
use super::image::ImageOutcome;
use super::image::MessageImageOutcome;
use super::image::add_files;
use super::image::copy;
use super::image::save;
use super::open_session::OpenSessionChanges;
use super::plain::Plain;
use super::request::ChangedContentOutcome;
use super::request::FailedPluginsOutcome;
use super::request::FileSearchOutcome;
use super::request::LocalFailure;
use super::request::ProjectOutcome;
use super::request::RequestFailure;
use super::request::RequestOutcome;
use super::request::SessionOutcome;
use super::request::send;
use super::session_summary::SessionSummary;
use super::share::ListChanges;
use super::started::StartedChanges;
use super::values::HostState;
use crate::Client;
use crate::drafts::DraftKeeper;
use crate::images::ImageFiles;
use crate::images::MessageImage;
use crate::local_host::log_path;
use jade_protocol::Agent;
use jade_protocol::ChangesParameters;
use jade_protocol::ChangesReadFileParameters;
use jade_protocol::ConfigurationOptionIdentifier;
use jade_protocol::ConfigurationOptionValue;
use jade_protocol::FileMention;
use jade_protocol::ImageIdentifier;
use jade_protocol::ImageMediaType;
use jade_protocol::MAXIMUM_PROMPT_LENGTH;
use jade_protocol::MessageIdentifier;
use jade_protocol::PermissionAnswerParameters;
use jade_protocol::PermissionOptionIdentifier;
use jade_protocol::PermissionRequestIdentifier;
use jade_protocol::PluginIdentifier;
use jade_protocol::PluginSettings;
use jade_protocol::PluginSwitchParameters;
use jade_protocol::Project;
use jade_protocol::ProjectAddParameters;
use jade_protocol::ProjectIdentifier;
use jade_protocol::ProjectRemoveParameters;
use jade_protocol::ProjectRenameParameters;
use jade_protocol::ProjectSearchFilesParameters;
use jade_protocol::ProjectSetMarkParameters;
use jade_protocol::PromptContent;
use jade_protocol::QuestionAnswerParameters;
use jade_protocol::QuestionIdentifier;
use jade_protocol::QueueEditParameters;
use jade_protocol::QueueMoveParameters;
use jade_protocol::QueuedContent;
use jade_protocol::QueuedImage;
use jade_protocol::QueuedPromptParameters;
use jade_protocol::SelectValue;
use jade_protocol::Session;
use jade_protocol::SessionCreateParameters;
use jade_protocol::SessionIdentifier;
use jade_protocol::SessionPromptError;
use jade_protocol::SessionPromptParameters;
use jade_protocol::SessionReadImageParameters;
use jade_protocol::SessionSearchFilesParameters;
use jade_protocol::SessionSetConfigurationOptionParameters;
use jade_protocol::SettingSetParameters;
use jade_protocol::SettingValue;
use jade_protocol::TextContent;
use jade_protocol::Topic;
use jade_protocol::method::AgentRefresh;
use jade_protocol::method::ChangesReadFile;
use jade_protocol::method::ChangesRefresh;
use jade_protocol::method::Empty;
use jade_protocol::method::HostStatus;
use jade_protocol::method::Method;
use jade_protocol::method::PermissionAnswer;
use jade_protocol::method::PluginSwitch;
use jade_protocol::method::ProjectAdd;
use jade_protocol::method::ProjectRemove;
use jade_protocol::method::ProjectRename;
use jade_protocol::method::ProjectSearchFiles;
use jade_protocol::method::ProjectSetMark;
use jade_protocol::method::QuestionAnswer;
use jade_protocol::method::QueueContinue;
use jade_protocol::method::QueueEdit;
use jade_protocol::method::QueueMove;
use jade_protocol::method::QueueRemove;
use jade_protocol::method::QueueSendNow;
use jade_protocol::method::SessionBringBack;
use jade_protocol::method::SessionCancel;
use jade_protocol::method::SessionCancelStarted;
use jade_protocol::method::SessionCreate;
use jade_protocol::method::SessionParameters;
use jade_protocol::method::SessionPrompt;
use jade_protocol::method::SessionReadImage;
use jade_protocol::method::SessionSearchFiles;
use jade_protocol::method::SessionSetConfigurationOption;
use jade_protocol::method::SessionSettle;
use jade_protocol::method::SettingSet;
use jade_protocol::method::reason::PromptTooLarge;
use jade_protocol::prompt_length;
use nsh_core::prelude::Callback;
use nsh_core::prelude::Instance;
use nsh_core::prelude::Stop;
use nsh_core::prelude::class;
use nsh_core::prelude::open_path;
use std::path::Path;
use std::path::PathBuf;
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
		return self.connection.feeds.state.follow(listener);
	}

	/// Follows the agents of the host with their models. The first call brings all of them, and the next ones only what
	/// changed.
	#[must_use]
	pub fn on_agents(&self, listener: Callback<Plain<ListChanges<Agent>>>) -> Stop {
		return self.connection.feeds.agents.follow(listener);
	}

	/// Follows the plugins that the host loaded, with their settings. The first call brings all of them, and the next ones
	/// only what changed.
	#[must_use]
	pub fn on_plugins(&self, listener: Callback<Plain<ListChanges<PluginSettings>>>) -> Stop {
		return self.connection.feeds.plugins.follow(listener);
	}

	/// Follows the projects of the host. The first call brings all of them, and the next ones only what changed.
	#[must_use]
	pub fn on_projects(&self, listener: Callback<Plain<ListChanges<Project>>>) -> Stop {
		return self.connection.feeds.projects.follow(listener);
	}

	/// Follows the sessions of the host, without their transcripts. The first call brings all of them, and the next ones
	/// only what changed.
	#[must_use]
	pub fn on_sessions(&self, listener: Callback<Plain<ListChanges<Session>>>) -> Stop {
		return self.connection.feeds.sessions.follow(listener);
	}

	/// Follows the views that plugins give, and what they mark on the sessions. The first call brings all of it, and the
	/// next ones only what changed. A host that is older than them brings nothing.
	#[must_use]
	pub fn on_views(&self, listener: Callback<Plain<ViewsChanges>>) -> Stop {
		return self.connection.feeds.views.follow(listener);
	}

	/// Follows one session with its transcript. The first calls bring all of it, and the next ones only what changed. There
	/// is one open session: opening another ends this one, and so does the function that this returns.
	#[must_use]
	pub fn open_session(&self, session: String, listener: Callback<Plain<OpenSessionChanges>>) -> Stop {
		return self
			.connection
			.open
			.session
			.open(Topic::Session(SessionIdentifier::new(session)), listener);
	}

	/// Follows what the sessions do that one started: what each does now, its cost and what it asks. As with
	/// `open_session`, it is of one session at a time. A host that does not tell it brings nothing.
	#[must_use]
	pub fn open_started(&self, session: String, listener: Callback<Plain<StartedChanges>>) -> Stop {
		return self
			.connection
			.open
			.started
			.open(Topic::Started(SessionIdentifier::new(session)), listener);
	}

	/// Follows what a plugin says about the changes of a session. As with `open_session`, it is of one at a time. The host
	/// asks the plugin only while somebody follows it, so follow it while the changes show.
	#[must_use]
	pub fn open_changes(&self, changes: Plain<ChangesParameters>, listener: Callback<Plain<OpenChanges>>) -> Stop {
		return self.connection.open.changes.open(Topic::Changes(changes.0), listener);
	}

	/// Has the plugin look again at the changes that `open_changes` follows. What it finds comes there. It resolves before
	/// that, and does nothing for changes that nobody follows.
	pub async fn refresh_changes(this: Instance<Self>, changes: Plain<ChangesParameters>) -> RequestOutcome {
		return request::<ChangesRefresh>(this, changes.0).await;
	}

	/// Gets the change of one file as it is now, which the list does not have.
	pub async fn read_changed_file(
		this: Instance<Self>,
		file: Plain<ChangesReadFileParameters>,
	) -> ChangedContentOutcome {
		return send::<ChangesReadFile>(&client(&this), &file.0)
			.await
			.map(|read| return read.content)
			.into();
	}

	/// Tells how the last turn of a session ended and what waits for the person, for a notification. The session need not be
	/// the open one, which stays open. It gives nothing when the host does not have the session, and when the host does not
	/// answer within 3 seconds.
	pub async fn summarize_session(this: Instance<Self>, session: String) -> Option<Plain<SessionSummary>> {
		return SessionSummary::read(&client(&this), SessionIdentifier::new(session))
			.await
			.map(Plain);
	}

	/// Starts a session. Its agent runs when this resolves, and says what it offers a moment later.
	pub async fn create_session(this: Instance<Self>, session: Plain<SessionCreateParameters>) -> SessionOutcome {
		return send::<SessionCreate>(&client(&this), &session.0).await.into();
	}

	/// Sends a prompt, which starts a turn, or waits in the queue of the session while one runs. A settled session is active
	/// again. The agent starts first when none runs the session. `images` are the files of images that were added, which come
	/// before the text. `comments` are texts that come after it, each as a block of its own. With an image or a comment, the
	/// text can be blank. `mentions` says where the text names files, which the host checks.
	pub async fn send_prompt(
		this: Instance<Self>,
		session: String,
		text: String,
		images: Vec<String>,
		comments: Vec<String>,
		mentions: Vec<Plain<FileMention>>,
	) -> RequestOutcome {
		let prompt = match read_prompt(&image_files(&this), text_content(text, mentions), images, comments).await {
			Ok(prompt) => prompt,
			Err(failure) => return RequestOutcome::Failed { failure: Plain(failure) },
		};

		let parameters = SessionPromptParameters { session: SessionIdentifier::new(session), prompt };

		return request::<SessionPrompt>(this, parameters).await;
	}

	/// Gives a prompt that waits another text, the ones of its images that `images` names, and `comments` and `mentions` as
	/// `send_prompt` has them. An edit adds no image. `message` names the prompt here and below.
	pub async fn edit_queued_prompt(
		this: Instance<Self>,
		session: String,
		message: String,
		text: String,
		images: Vec<String>,
		comments: Vec<String>,
		mentions: Vec<Plain<FileMention>>,
	) -> RequestOutcome {
		let parameters = QueueEditParameters {
			session: SessionIdentifier::new(session),
			message: MessageIdentifier::new(message),
			content: queued_content(text_content(text, mentions), images, comments),
		};

		return request::<QueueEdit>(this, parameters).await;
	}

	/// Looks for files and folders where a session works, by parts of their paths in any order, for a mention. What the
	/// session changed comes first.
	pub async fn search_session_files(this: Instance<Self>, session: String, query: String) -> FileSearchOutcome {
		let parameters = SessionSearchFilesParameters { session: SessionIdentifier::new(session), query };

		return send::<SessionSearchFiles>(&client(&this), &parameters).await.into();
	}

	/// Looks for files and folders of a project, for a mention in the first message of a new session.
	pub async fn search_project_files(this: Instance<Self>, project: String, query: String) -> FileSearchOutcome {
		let parameters = ProjectSearchFilesParameters { project: ProjectIdentifier::new(project), query };

		return send::<ProjectSearchFiles>(&client(&this), &parameters).await.into();
	}

	/// Takes a prompt that waits out of the queue, with its images. The agent never gets it.
	pub async fn remove_queued_prompt(this: Instance<Self>, session: String, message: String) -> RequestOutcome {
		return request::<QueueRemove>(this, queued_prompt(session, message)).await;
	}

	/// Moves a prompt that waits before the prompt `before`, or to the end of the queue without one.
	pub async fn move_queued_prompt(
		this: Instance<Self>,
		session: String,
		message: String,
		before: Option<String>,
	) -> RequestOutcome {
		let parameters = QueueMoveParameters {
			session: SessionIdentifier::new(session),
			message: MessageIdentifier::new(message),
			before: before.map(MessageIdentifier::new),
		};

		return request::<QueueMove>(this, parameters).await;
	}

	/// Sends a prompt that waits before the others. A turn that runs is cancelled first, which does not pause the queue.
	pub async fn send_queued_prompt(this: Instance<Self>, session: String, message: String) -> RequestOutcome {
		return request::<QueueSendNow>(this, queued_prompt(session, message)).await;
	}

	/// Lets a paused queue go on. The first prompt goes at once, or when the turn that runs finished.
	pub async fn continue_queue(this: Instance<Self>, session: String) -> RequestOutcome {
		return request::<QueueContinue>(this, SessionParameters { session: SessionIdentifier::new(session) }).await;
	}

	/// Adds the images of files of this computer, which `files` name as `file:` URLs or as absolute paths. An image that no
	/// host takes becomes one that they take, when the system can do that. The files stay as they are.
	pub async fn add_image_files(this: Instance<Self>, files: Vec<String>) -> Vec<ImageOutcome> {
		return add_files(&image_files(&this), files).await;
	}

	/// Adds an image that is in no file, such as one of the clipboard, as `addImageFiles` does.
	pub async fn add_image(this: Instance<Self>, bytes: Vec<u8>) -> ImageOutcome {
		return ImageOutcome::new(image_files(&this).add(bytes).await, None);
	}

	/// Makes images that were added fit in one prompt for a model that takes `mediaTypes`: one of another type is converted,
	/// and the largest get smaller until all of them fit.
	pub async fn fit_images(this: Instance<Self>, images: Vec<String>, media_types: Vec<String>) -> FittedImages {
		let paths: Vec<PathBuf> = images.into_iter().map(PathBuf::from).collect();
		let taken: Vec<ImageMediaType> = media_types.into_iter().map(ImageMediaType::from).collect();
		let (images, fit) = image_files(&this).fit(&paths, &taken).await;

		return FittedImages { images: images.iter().map(HostImage::from).collect(), fit };
	}

	/// Removes images that were added, once no prompt needs them.
	pub async fn forget_images(this: Instance<Self>, images: Vec<String>) {
		image_files(&this).forget(images.into_iter().map(PathBuf::from).collect()).await;
	}

	/// Gets an image of a conversation from the host, unless its file is here already.
	pub async fn read_image(this: Instance<Self>, session: String, image: String) -> MessageImageOutcome {
		return read_message_image(&client(&this), &image_files(&this), session, image)
			.await
			.into();
	}

	/// Puts an image on the clipboard. `image` is the file of one that shows.
	pub async fn copy_image(this: Instance<Self>, image: String) -> RequestOutcome {
		return copy(&image_files(&this), image).await;
	}

	/// Saves an image in the file `destination`, an absolute path that the person chose. `image` is the file of one that shows.
	pub async fn save_image(this: Instance<Self>, image: String, destination: String) -> RequestOutcome {
		return save(&image_files(&this), image, destination).await;
	}

	/// Gives what the person wrote and did not send, from the disk of this device. A copy of the application that runs at the
	/// same time keeps its own drafts, which the next start brings.
	pub async fn read_drafts(this: Instance<Self>) -> Vec<HostDraft> {
		let files = image_files(&this);
		let kept = drafts(&this).read().await;
		let mut brought = Vec::with_capacity(kept.len());

		for draft in kept {
			brought.push(bring(draft, &files).await);
		}

		return brought;
	}

	/// Keeps a draft on the disk, in the place of the last one of its session. It is there about 250 milliseconds later, as a
	/// whole or not at all.
	pub fn keep_draft(&self, draft: HostDraft) {
		self.connection.drafts.keep(draft.into());
	}

	/// Takes the draft of a session from the disk, with its images.
	pub fn remove_draft(&self, session: String) {
		self.connection.drafts.remove(session);
	}

	/// Resolves once the disk has every change of the drafts, or did not take it.
	pub async fn flush_drafts(this: Instance<Self>) {
		drafts(&this).flush().await;
	}

	/// Follows whether the disk took the drafts. What it did not take is written again every few seconds.
	#[must_use]
	pub fn on_drafts_saved(&self, listener: Callback<bool>) -> Stop {
		return self.connection.drafts_saved.follow(listener);
	}

	/// Asks the agent to stop the turn that runs, which ends when the agent says so. What waits for the person is cancelled
	/// at once. Without a turn it does nothing.
	pub async fn cancel_turn(this: Instance<Self>, session: String) -> RequestOutcome {
		return request::<SessionCancel>(this, SessionParameters { session: SessionIdentifier::new(session) }).await;
	}

	/// Asks the agent of every session under this one, at any level, to stop its turn. The queue of this one pauses, so that
	/// what they report does not wake its agent, and its own turn goes on.
	pub async fn cancel_started(this: Instance<Self>, session: String) -> RequestOutcome {
		return request::<SessionCancelStarted>(this, SessionParameters { session: SessionIdentifier::new(session) })
			.await;
	}

	/// Gives an option of a session, such as its model or its effort, another of its values. The agent starts first when
	/// none runs the session. With a model it can take an effort of that one, and then answers once the agent runs with
	/// both. A prompt that comes meanwhile waits in the host.
	pub async fn choose_option(
		this: Instance<Self>,
		session: String,
		option: String,
		value: String,
		effort: Option<String>,
	) -> RequestOutcome {
		let parameters = SessionSetConfigurationOptionParameters {
			session: SessionIdentifier::new(session),
			option: ConfigurationOptionIdentifier::new(option),
			value: ConfigurationOptionValue::Select(SelectValue { value }),
			effort,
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
		answer: Plain<jade_protocol::QuestionAnswer>,
	) -> RequestOutcome {
		let parameters = QuestionAnswerParameters {
			session: SessionIdentifier::new(session),
			question: QuestionIdentifier::new(question),
			answer: answer.0,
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
		return request::<AgentRefresh>(this, Empty {}).await;
	}

	/// Gives a setting of a plugin another value, which the host keeps. Without a value the setting goes back to its
	/// default. The host then detects its agents again. An agent that runs keeps the values that it started with.
	pub async fn change_setting(
		this: Instance<Self>,
		plugin: String,
		key: String,
		value: Option<Plain<SettingValue>>,
	) -> RequestOutcome {
		let parameters = SettingSetParameters {
			plugin: PluginIdentifier::new(plugin),
			key,
			value: value.map(|value| return value.0),
		};

		return request::<SettingSet>(this, parameters).await;
	}

	/// Turns a plugin off, which ends what runs of it, or on again. It resolves once that is done. While its sessions work
	/// or wait for the person, turning it off fails with `sessionsWorking` and their count, unless `endsWork` says that the
	/// person agreed. The change comes to `onPlugins` and `onAgents`.
	pub async fn switch_plugin(this: Instance<Self>, plugin: String, enabled: bool, ends_work: bool) -> RequestOutcome {
		let parameters = PluginSwitchParameters { plugin: PluginIdentifier::new(plugin), enabled, ends_work };

		return request::<PluginSwitch>(this, parameters).await;
	}

	/// The plugins that the host did not load. It loads them once, when it starts, so they stay the same until the next host.
	pub async fn failed_plugins(this: Instance<Self>) -> FailedPluginsOutcome {
		return send::<HostStatus>(&client(&this), &Empty {}).await.into();
	}

	/// Adds a folder as a project. `folder` is an absolute path on the computer of the host. Without a name, the project has
	/// that of its folder.
	pub async fn add_project(this: Instance<Self>, folder: String, name: Option<String>) -> ProjectOutcome {
		return send::<ProjectAdd>(&client(&this), &ProjectAddParameters { folder, name })
			.await
			.into();
	}

	/// Gives a project another name.
	pub async fn rename_project(this: Instance<Self>, project: String, name: String) -> RequestOutcome {
		let parameters = ProjectRenameParameters { project: ProjectIdentifier::new(project), name };

		return request::<ProjectRename>(this, parameters).await;
	}

	/// Chooses the icon in the mark of a project by its name, or takes that choice back without one. The host keeps the name
	/// and does not know the icons.
	pub async fn choose_project_icon(this: Instance<Self>, project: String, icon: Option<String>) -> RequestOutcome {
		let parameters =
			ProjectSetMarkParameters { project: ProjectIdentifier::new(project), icon: Some(icon), color: None };

		return request::<ProjectSetMark>(this, parameters).await;
	}

	/// Chooses the color of the mark of a project, as with its icon.
	pub async fn choose_project_color(this: Instance<Self>, project: String, color: Option<String>) -> RequestOutcome {
		let parameters =
			ProjectSetMarkParameters { project: ProjectIdentifier::new(project), icon: None, color: Some(color) };

		return request::<ProjectSetMark>(this, parameters).await;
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
		let path = this.with(|held| return log_path(&held.connection.state_directory));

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

fn image_files(connection: &Instance<HostConnection>) -> Rc<ImageFiles> {
	return connection.with(|held| return Rc::clone(&held.connection.images));
}

fn drafts(connection: &Instance<HostConnection>) -> Rc<DraftKeeper> {
	return connection.with(|held| return Rc::clone(&held.connection.drafts));
}

fn queued_prompt(session: String, message: String) -> QueuedPromptParameters {
	return QueuedPromptParameters {
		session: SessionIdentifier::new(session),
		message: MessageIdentifier::new(message),
	};
}

fn text_content(text: String, mentions: Vec<Plain<FileMention>>) -> TextContent {
	return TextContent { text, mentions: mentions.into_iter().map(|mention| return mention.0).collect() };
}

/// The blocks of a prompt after an edit, in the order that `read_prompt` gives them.
fn queued_content(text: TextContent, images: Vec<String>, comments: Vec<String>) -> Vec<QueuedContent> {
	let mut content: Vec<QueuedContent> = images
		.into_iter()
		.map(|image| return QueuedContent::Image(QueuedImage { image: ImageIdentifier::new(image) }))
		.collect();

	if (content.is_empty() && comments.is_empty()) || !text.text.trim().is_empty() {
		content.push(QueuedContent::Text(text));
	}

	content.extend(
		comments
			.into_iter()
			.map(|comment| return QueuedContent::Text(TextContent::new(comment))),
	);

	return content;
}

/// The blocks of a prompt. The images come first, where a person sees them over the text, and the comments last.
async fn read_prompt(
	files: &ImageFiles,
	text: TextContent,
	images: Vec<String>,
	comments: Vec<String>,
) -> Result<Vec<PromptContent>, RequestFailure> {
	let mut prompt = Vec::with_capacity(images.len() + 1 + comments.len());

	for (position, image) in (0..).zip(images) {
		let image = files
			.read(Path::new(&image))
			.await
			.map_err(|_| return LocalFailure::ImageInvalid { position })?;

		prompt.push(PromptContent::Image(image));
	}

	if (prompt.is_empty() && comments.is_empty()) || !text.text.trim().is_empty() {
		prompt.push(PromptContent::Text(text));
	}

	prompt.extend(
		comments
			.into_iter()
			.map(|comment| return PromptContent::Text(TextContent::new(comment))),
	);

	// The host would refuse it after all of it went there.
	let length = prompt_length(&prompt);

	if length > MAXIMUM_PROMPT_LENGTH {
		let error = SessionPromptError::from(PromptTooLarge { length, maximum: MAXIMUM_PROMPT_LENGTH });

		return Err(error.into());
	}

	return Ok(prompt);
}

async fn read_message_image(
	client: &Client,
	files: &ImageFiles,
	session: String,
	image: String,
) -> Result<PathBuf, RequestFailure> {
	let parameters = SessionReadImageParameters {
		session: SessionIdentifier::new(session.clone()),
		image: ImageIdentifier::new(image.clone()),
	};

	let image = MessageImage { session, image };

	if let Some(path) = files.held(&image) {
		return Ok(path);
	}

	let sent = send::<SessionReadImage>(client, &parameters).await?;

	return files
		.hold(image, sent)
		.await
		.map_err(|refusal| return LocalFailure::Other { message: refusal.to_string() }.into());
}

/// Sends a request whose result nobody reads, because what changed comes to the functions that follow the host.
// As above.
#[allow(clippy::future_not_send)]
async fn request<M>(connection: Instance<HostConnection>, parameters: M::Parameters) -> RequestOutcome
where
	M: Method<Parameters: Sync>,
	RequestFailure: From<M::Error>,
{
	return send::<M>(&client(&connection), &parameters).await.map(drop).into();
}
