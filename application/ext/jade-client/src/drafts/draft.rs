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

	/// The files that the text names.
	#[serde(default)]
	pub mentions: Vec<MentionDraft>,

	#[serde(default)]
	pub images: Vec<DraftImage>,

	/// The comments on lines of a change that go with the text.
	#[serde(default)]
	pub comments: Vec<CommentDraft>,

	/// The answers to questions of the agent.
	#[serde(default)]
	pub answers: Vec<AnswerDraft>,

	/// The change of a prompt that waits in the queue of the session. The text and the images above wait meanwhile.
	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub edit: Option<EditDraft>,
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

/// A file or a folder that a text names.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MentionDraft {
	/// What the text says for it, such as `@main.rs`.
	pub text: String,

	/// The path, as the host gave it.
	pub path: String,

	/// `file` or `folder`.
	pub kind: String,
}

/// An image that waits beside a text.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DraftImage {
	/// Its file, which can be in the folder of the draft. In the JSON of the draft, it is a name in that folder.
	pub file: PathBuf,

	pub media_type: String,
	pub width: u32,
	pub height: u32,

	#[serde(default, skip_serializing_if = "Option::is_none")]
	pub name: Option<String>,
}

/// A comment on lines of a file that changed.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CommentDraft {
	pub identifier: String,

	/// The absolute path of the file.
	pub file: String,

	/// `old` for lines of before the change, and `new` for those of now.
	pub side: String,

	/// The numbers of the first and the last line in the file, from 1.
	pub start: u32,
	pub end: u32,

	/// The lines as they were when the person wrote, each after its sign.
	pub lines: String,

	/// What the change was compared with then.
	pub comparison: String,

	pub text: String,

	/// The file has other lines there now.
	#[serde(default)]
	pub is_outdated: bool,
}

/// An answer that the person began: the options that they picked, and their text.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AnswerDraft {
	pub question: String,
	pub options: Vec<String>,
	pub text: String,
}

/// A change of a prompt of the queue that the person began.
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EditDraft {
	/// The identifier of the prompt.
	pub message: String,

	pub text: String,

	/// The files that the text names.
	#[serde(default)]
	pub mentions: Vec<MentionDraft>,

	/// The identifiers of the images that it keeps.
	#[serde(default)]
	pub images: Vec<String>,

	/// What the prompt had when the person began.
	pub original_text: String,

	#[serde(default)]
	pub original_images: Vec<String>,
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
	/// Whether the file of one of its images is in the folder of the draft `identifier`.
	pub fn has_image_of(&self, identifier: &str) -> bool {
		return self
			.images
			.iter()
			.filter_map(|image| return image.file.parent())
			.any(|folder| return folder.ends_with(identifier));
	}

	/// Puts `later` after this one, which two copies of the application wrote for the same session.
	pub fn join(mut self, later: Self) -> Self {
		add(&mut self.text, &later.text);

		self.mentions.extend(later.mentions);
		self.images.extend(later.images);
		self.comments
			.retain(|comment| return later.comments.iter().all(|other| return other.identifier != comment.identifier));
		self.comments.extend(later.comments);
		self.answers
			.retain(|answer| return later.answers.iter().all(|other| return other.question != answer.question));
		self.answers.extend(later.answers);

		// There is room for one change, so the text of the earlier one stays as a part of the draft.
		if let Some(edit) = later.edit
			&& let Some(earlier) = self.edit.replace(edit)
		{
			add(&mut self.text, &earlier.text);
			self.mentions.extend(earlier.mentions);
		}

		return self;
	}
}

/// Puts `later` after `text`, unless one of both says nothing or they are the same.
fn add(text: &mut String, later: &str) {
	if later.trim().is_empty() || text == later {
		return;
	}

	let space = if text.trim().is_empty() { "" } else { "\n\n" };

	*text = [text.as_str(), space, later].concat();
}
