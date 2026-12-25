use serde::Deserialize;
use serde::Serialize;
use std::fmt;
use std::path::PathBuf;

/// What a person wrote for a session and did not send.
#[derive(Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Draft {
	/// That of its session, also before the session starts.
	pub identifier: String,

	/// What the session starts with, when it has not started.
	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub new_session: Option<NewSessionDraft>,

	pub text: String,

	#[serde(default)]
	pub images: Vec<DraftImage>,

	/// The answers to questions of the agent.
	#[serde(default)]
	pub answers: Vec<AnswerDraft>,
}

/// What a session that has not started takes so far.
#[derive(Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct NewSessionDraft {
	/// When the person began it, in milliseconds since 1970.
	pub begun_at: u64,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub project: Option<String>,

	/// The name that the project had, to show while the host is away.
	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub project_name: Option<String>,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub agent: Option<String>,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub model: Option<String>,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub effort: Option<String>,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub mode: Option<String>,

	/// The text that a link brought, which someone else may have written.
	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub link_prompt: Option<String>,
}

/// An image that waits beside a text.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DraftImage {
	/// Its file. In the JSON of a draft, it is a name in the folder of the draft.
	pub file: PathBuf,

	pub media_type: String,
	pub width: u32,
	pub height: u32,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub name: Option<String>,
}

/// An answer that the person began: the options that they picked, and their text.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AnswerDraft {
	pub question: String,
	pub options: Vec<String>,
	pub text: String,
}

/// What a person writes stays out of the logs.
impl fmt::Debug for Draft {
	fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
		return formatter
			.debug_struct("Draft")
			.field("identifier", &self.identifier)
			.field("images", &self.images.len())
			.finish_non_exhaustive();
	}
}

impl Draft {
	/// Puts `later` after this one, which two copies of the application wrote for the same session.
	pub fn join(mut self, later: Self) -> Self {
		if !self.text.trim().is_empty() && !later.text.trim().is_empty() && self.text != later.text {
			self.text.push_str("\n\n");
			self.text.push_str(&later.text);
		}

		if self.text.trim().is_empty() {
			self.text = later.text;
		}

		self.images.extend(later.images);
		self.answers
			.retain(|answer| return later.answers.iter().all(|other| return other.question != answer.question));
		self.answers.extend(later.answers);

		return self;
	}
}
