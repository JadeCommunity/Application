use super::plain::Plain;
use crate::drafts::AnswerDraft;
use crate::drafts::CommentDraft;
use crate::drafts::Draft;
use crate::drafts::DraftImage;
use crate::drafts::EditDraft;
use crate::drafts::MentionDraft;
use crate::drafts::NewSessionDraft;
use crate::images::ImageFiles;
use jade_protocol::ImageMediaType;
use jade_protocol::ModelChoice;
use nsh_core::prelude::JsObject;
use std::path::PathBuf;

/// What the person wrote for a session and did not send.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostDraft {
	/// That of its session, also before the session starts.
	pub identifier: String,

	/// What the session starts with. A session that started has none.
	#[prop(skip_none)]
	pub new_session: Option<HostNewSessionDraft>,

	pub text: String,

	/// The files that the text names.
	pub mentions: Vec<HostMentionDraft>,

	pub images: Vec<HostDraftImage>,

	/// The comments on lines of a change that go with the text.
	pub comments: Vec<HostCommentDraft>,

	pub answers: Vec<HostAnswerDraft>,

	/// The change of a prompt that waits in the queue of the session. The text and the images above wait meanwhile.
	#[prop(skip_none)]
	pub edit: Option<HostEditDraft>,
}

/// What a session that has not started takes so far.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostNewSessionDraft {
	/// When the person began it, in milliseconds since the start of 1970.
	pub begun_at: u64,

	#[prop(skip_none)]
	pub project: Option<String>,

	/// The name that the project had, to show while the host is away.
	#[prop(skip_none)]
	pub project_name: Option<String>,

	#[prop(skip_none)]
	pub agent: Option<String>,

	#[prop(skip_none)]
	pub model: Option<Plain<ModelChoice>>,

	#[prop(skip_none)]
	pub mode: Option<String>,

	/// The text that a link brought, which someone else may have written.
	#[prop(skip_none)]
	pub link_prompt: Option<String>,
}

/// A file or a folder that a text names.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostMentionDraft {
	/// What the text says for it, such as `@main.rs`.
	pub text: String,

	/// The path, as the host gave it.
	pub path: String,

	/// `file` or `folder`.
	pub kind: String,
}

/// An image that waits beside a text.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostDraftImage {
	/// The `file` of a `HostImage`.
	pub file: String,

	/// Such as `image/png`.
	pub media_type: String,

	pub width: u32,
	pub height: u32,

	/// The name of the file that the person added.
	#[prop(skip_none)]
	pub name: Option<String>,
}

/// A comment on lines of a file that changed, which waits for the next message.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostCommentDraft {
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

	/// What the change was compared with then, as a `Comparison`.
	pub comparison: String,

	pub text: String,

	/// The file has other lines there now.
	pub is_outdated: bool,
}

/// An answer to a question of the agent that the person began.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostAnswerDraft {
	/// The identifier of the question.
	pub question: String,

	pub options: Vec<String>,
	pub text: String,
}

/// A change of a prompt of the queue that the person began.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostEditDraft {
	/// The identifier of the prompt.
	pub message: String,

	pub text: String,

	/// The files that the text names.
	pub mentions: Vec<HostMentionDraft>,

	/// The identifiers of the images that it keeps.
	pub images: Vec<String>,

	/// What the prompt had when the person began, which tells what they changed also before the host brings the prompt.
	pub original_text: String,
	pub original_images: Vec<String>,
}

/// Gives a draft of the disk to TSX. Its images can go into a prompt, as those that the person adds now. One whose file is
/// gone is left out.
pub async fn bring(draft: Draft, files: &ImageFiles) -> HostDraft {
	let mut images = Vec::with_capacity(draft.images.len());

	for DraftImage { file, media_type, width, height, name } in draft.images {
		let kept = files
			.add_kept(file, ImageMediaType::from(media_type.clone()), (width, height))
			.await;

		if let Some(image) = kept {
			images.push(HostDraftImage { file: image.path.display().to_string(), media_type, width, height, name });
		}
	}

	return HostDraft {
		identifier: draft.identifier,
		new_session: draft.new_session.map(HostNewSessionDraft::from),
		text: draft.text,
		mentions: draft.mentions.into_iter().map(HostMentionDraft::from).collect(),
		images,
		comments: draft.comments.into_iter().map(HostCommentDraft::from).collect(),
		answers: draft.answers.into_iter().map(HostAnswerDraft::from).collect(),
		edit: draft.edit.map(HostEditDraft::from),
	};
}

impl From<HostDraft> for Draft {
	fn from(draft: HostDraft) -> Self {
		return Self {
			identifier: draft.identifier,
			new_session: draft.new_session.map(NewSessionDraft::from),
			text: draft.text,
			mentions: draft.mentions.into_iter().map(MentionDraft::from).collect(),
			images: draft.images.into_iter().map(DraftImage::from).collect(),
			comments: draft.comments.into_iter().map(CommentDraft::from).collect(),
			answers: draft.answers.into_iter().map(AnswerDraft::from).collect(),
			edit: draft.edit.map(EditDraft::from),
		};
	}
}

impl From<MentionDraft> for HostMentionDraft {
	fn from(mention: MentionDraft) -> Self {
		return Self { text: mention.text, path: mention.path, kind: mention.kind };
	}
}

impl From<HostMentionDraft> for MentionDraft {
	fn from(mention: HostMentionDraft) -> Self {
		return Self { text: mention.text, path: mention.path, kind: mention.kind };
	}
}

impl From<HostDraftImage> for DraftImage {
	fn from(image: HostDraftImage) -> Self {
		return Self {
			file: PathBuf::from(image.file),
			media_type: image.media_type,
			width: image.width,
			height: image.height,
			name: image.name,
		};
	}
}

impl From<NewSessionDraft> for HostNewSessionDraft {
	fn from(session: NewSessionDraft) -> Self {
		let effort = session.effort;

		return Self {
			begun_at: session.begun_at,
			project: session.project,
			project_name: session.project_name,
			agent: session.agent,
			model: session.model.map(|model| return Plain(ModelChoice { model, effort })),
			mode: session.mode,
			link_prompt: session.link_prompt,
		};
	}
}

impl From<HostNewSessionDraft> for NewSessionDraft {
	fn from(session: HostNewSessionDraft) -> Self {
		let (model, effort) = session
			.model
			.map_or((None, None), |choice| return (Some(choice.0.model), choice.0.effort));

		return Self {
			begun_at: session.begun_at,
			project: session.project,
			project_name: session.project_name,
			agent: session.agent,
			model,
			effort,
			mode: session.mode,
			link_prompt: session.link_prompt,
		};
	}
}

impl From<CommentDraft> for HostCommentDraft {
	fn from(comment: CommentDraft) -> Self {
		return Self {
			identifier: comment.identifier,
			file: comment.file,
			side: comment.side,
			start: comment.start,
			end: comment.end,
			lines: comment.lines,
			comparison: comment.comparison,
			text: comment.text,
			is_outdated: comment.is_outdated,
		};
	}
}

impl From<HostCommentDraft> for CommentDraft {
	fn from(comment: HostCommentDraft) -> Self {
		return Self {
			identifier: comment.identifier,
			file: comment.file,
			side: comment.side,
			start: comment.start,
			end: comment.end,
			lines: comment.lines,
			comparison: comment.comparison,
			text: comment.text,
			is_outdated: comment.is_outdated,
		};
	}
}

impl From<AnswerDraft> for HostAnswerDraft {
	fn from(answer: AnswerDraft) -> Self {
		return Self { question: answer.question, options: answer.options, text: answer.text };
	}
}

impl From<HostAnswerDraft> for AnswerDraft {
	fn from(answer: HostAnswerDraft) -> Self {
		return Self { question: answer.question, options: answer.options, text: answer.text };
	}
}

impl From<EditDraft> for HostEditDraft {
	fn from(edit: EditDraft) -> Self {
		return Self {
			message: edit.message,
			text: edit.text,
			mentions: edit.mentions.into_iter().map(HostMentionDraft::from).collect(),
			images: edit.images,
			original_text: edit.original_text,
			original_images: edit.original_images,
		};
	}
}

impl From<HostEditDraft> for EditDraft {
	fn from(edit: HostEditDraft) -> Self {
		return Self {
			message: edit.message,
			text: edit.text,
			mentions: edit.mentions.into_iter().map(MentionDraft::from).collect(),
			images: edit.images,
			original_text: edit.original_text,
			original_images: edit.original_images,
		};
	}
}

#[cfg(test)]
mod tests {
	use super::bring;
	use crate::drafts::Draft;
	use crate::drafts::DraftImage;
	use crate::drafts::DraftKeeper;
	use crate::images::ImageFiles;
	use base64::Engine;
	use base64::prelude::BASE64_STANDARD;
	use std::error::Error;
	use std::fs;
	use std::path::Path;
	use std::path::PathBuf;
	use tempfile::tempdir;

	#[tokio::test]
	async fn an_image_that_cannot_be_taken_in_stays_in_its_draft_and_goes_with_the_prompt() -> Result<(), Box<dyn Error>>
	{
		let directory = tempdir()?;
		let parent = directory.path().join("drafts");
		let contents = ["The first", "The second"];
		let mut draft = Draft { identifier: "one".to_owned(), ..Draft::default() };

		for (number, content) in contents.iter().enumerate() {
			let file = directory.path().join(format!("{number}.png"));
			fs::write(&file, content)?;
			draft.images.push(image(file));
		}

		let keeper = DraftKeeper::new(parent.clone());
		keeper.keep(draft);
		drop(keeper);

		// The folder of the images of this process cannot be made.
		let blocked = directory.path().join("images");
		fs::write(&blocked, "a file in its place")?;
		let files = ImageFiles::new(blocked);
		let keeper = DraftKeeper::new(parent.clone());
		let mut brought = bring(keeper.read().await.remove(0), &files).await;

		for text in ["L", "Lo"] {
			text.clone_into(&mut brought.text);
			keeper.keep(brought.clone().into());
			keeper.flush().await;
		}

		let kept = DraftKeeper::new(parent.clone());
		drop(keeper);
		assert_eq!(kept.read().await[0].text, "Lo");

		let on_disk: Vec<String> = kept.read().await[0]
			.images
			.iter()
			.map(|image| return fs::read_to_string(&image.file))
			.collect::<Result<_, _>>()?;
		assert_eq!(on_disk, contents);

		for (image, content) in brought.images.iter().zip(contents) {
			let sent = files.read(Path::new(&image.file)).await?;
			assert_eq!(sent.data, BASE64_STANDARD.encode(content));

			assert!(files.has(Path::new(&image.file)));

			// The file goes with the draft.
			files.forget(vec![PathBuf::from(&image.file)]).await;
			assert!(Path::new(&image.file).exists());
		}

		return Ok(());
	}

	fn image(file: PathBuf) -> DraftImage {
		return DraftImage { file, media_type: "image/png".to_owned(), width: 4, height: 3, name: None };
	}
}
