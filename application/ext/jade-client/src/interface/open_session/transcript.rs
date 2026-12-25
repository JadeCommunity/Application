use crate::EntryChange;
use crate::TranscriptMarks;
use jade_protocol::ContentBlock;
use jade_protocol::ImageContent;
use jade_protocol::MessageRole;
use jade_protocol::ToolCallCategory;
use jade_protocol::ToolCallStatus;
use jade_protocol::TranscriptEntry;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// What changed in a transcript since the last call. An entry keeps its place for as long as the session is there.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct TranscriptChanges {
	/// How many entries there are now. The ones after them are gone, as when a host lost its last changes.
	pub length: u32,

	/// The entries that are new or different.
	pub entries: Vec<HostEntryChange>,

	/// What came to the end of messages that TSX has.
	pub pieces: Vec<HostPiece>,
}

/// An entry that is new or different.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostEntryChange {
	/// Its place in the transcript, from 0.
	pub index: u32,

	pub entry: HostEntry,
}

/// A piece of a message that is still being written.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostPiece {
	/// The place of the message in the transcript.
	pub index: u32,

	/// The place of the block in the message. It is the last one that TSX has, whose text goes on, or a new one after it.
	pub block: u32,

	pub kind: HostBlockKind,
	pub text: String,

	/// How long the thought took until this piece, as in `HostBlock`.
	#[prop(skip_none)]
	pub thought_milliseconds: Option<u64>,
}

/// An entry of a transcript.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostEntry {
	Message {
		identifier: String,
		role: HostRole,
		blocks: Vec<HostBlock>,
	},

	/// Something that the agent does with a tool.
	ToolCall {
		identifier: String,

		/// The identifier of the tool call that it runs in, such as a script that calls tools. One that the agent of the
		/// session called itself has none.
		#[prop(skip_none)]
		parent: Option<String>,

		title: String,
		category: HostToolCategory,
		status: HostToolStatus,

		/// What came of it, such as the output of a command.
		blocks: Vec<HostBlock>,

		/// The paths of the files that it reads or changes.
		locations: Vec<String>,
	},

	/// A change of one file.
	Diff {
		identifier: String,

		/// The identifier of the tool call that made it, when the agent says which.
		#[prop(skip_none)]
		tool_call: Option<String>,

		path: String,

		/// The text before it. A new file has none.
		#[prop(skip_none)]
		old_text: Option<String>,

		new_text: String,
	},

	/// An entry of a newer host.
	Unknown,
}

/// Who wrote a message. `unknown` is a role of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostRole {
	Person,
	Agent,

	#[default]
	Unknown,
}

/// A part of a message, or of what came of a tool call.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostBlock {
	pub kind: HostBlockKind,

	/// The text of a `text` or a `thinking` block. Any other has an empty one.
	pub text: String,

	/// The image of an `image` block.
	#[prop(skip_none)]
	pub image: Option<HostMessageImage>,

	/// How long a `thinking` block took, once the host said when it started and ended. It grows while the agent thinks.
	#[prop(skip_none)]
	pub thought_milliseconds: Option<u64>,
}

/// An image that the person added to a prompt. `readImage` brings its bytes, which stay on the host until then.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostMessageImage {
	/// What names it to the host, inside its session. The bytes of an image never change.
	pub identifier: String,

	/// The width in pixels, as a viewer shows it.
	pub width: u32,

	/// The height in pixels, as a viewer shows it.
	pub height: u32,
}

/// What a block holds. `unknown` is a kind of a newer host, and has no text.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostBlockKind {
	/// Text, in Markdown when it is of an agent.
	Text,

	/// What the agent shows of its reasoning.
	Thinking,

	Image,

	#[default]
	Unknown,
}

/// What a tool call does.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostToolCategory {
	Read,
	Edit,
	Delete,
	Move,

	/// It searches files or the web.
	Search,

	/// It runs a command.
	Execute,

	Think,

	/// It gets something from the network.
	Fetch,

	/// It only runs other tools, each a tool call of its own with this one as its `parent`.
	RunTools,

	#[default]
	Other,
}

/// How far a tool call is. `unknown` is a status of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostToolStatus {
	/// It waits for its turn or for a permission.
	Pending,

	Running,
	Completed,
	Failed,

	/// The person refused it, or its turn was cancelled.
	Cancelled,

	#[default]
	Unknown,
}

/// The transcript that a function has.
#[derive(Debug, Default)]
pub struct TranscriptShare {
	/// The revision of the marks when it got its last change.
	revision: u64,

	/// How much of each entry it has.
	extents: Vec<Extent>,
}

/// How much of a message a function has. Anything else is whole or not there.
#[derive(Debug, Clone, Copy, Default)]
struct Extent {
	blocks: usize,

	/// The length of the last block in bytes.
	length: usize,

	/// How long the last block took, when it is a thought.
	thought_milliseconds: Option<u64>,
}

impl TranscriptShare {
	/// Takes the transcript as it is now, and gives what the function does not have yet.
	pub fn update(&mut self, transcript: &[TranscriptEntry], marks: &TranscriptMarks) -> Option<TranscriptChanges> {
		if self.revision == marks.revision() {
			return None;
		}

		let mut entries = Vec::new();
		let mut pieces = Vec::new();

		self.extents.resize(transcript.len(), Extent::default());

		for (position, change) in marks.since(self.revision) {
			let (Some(entry), Some(extent)) = (transcript.get(position), self.extents.get_mut(position)) else {
				continue;
			};

			let index = place(position);

			match (change, entry) {
				// A piece is only text, so a message that got an image comes whole.
				(EntryChange::Grown, TranscriptEntry::Message(message)) if !extent.lacks_image(&message.content) => {
					pieces.extend(extent.pieces(index, &message.content));
				}
				_ => entries.push(HostEntryChange { index, entry: HostEntry::from(entry) }),
			}

			*extent = Extent::of(entry);
		}

		self.revision = marks.revision();

		return Some(TranscriptChanges { length: place(transcript.len()), entries, pieces });
	}
}

/// A place as TSX gets it. A transcript has far fewer entries than a `u32` holds.
fn place(position: usize) -> u32 {
	return u32::try_from(position).unwrap_or(u32::MAX);
}

impl Extent {
	fn of(entry: &TranscriptEntry) -> Self {
		let TranscriptEntry::Message(message) = entry else {
			return Self::default();
		};

		let last = message.content.last();

		return Self {
			blocks: message.content.len(),
			length: last.map_or("", text_of).len(),
			thought_milliseconds: last.and_then(thought_milliseconds),
		};
	}

	/// Whether `content` has an image after this much of it.
	fn lacks_image(self, content: &[ContentBlock]) -> bool {
		return content
			.iter()
			.skip(self.blocks)
			.any(|block| return matches!(block, ContentBlock::Image(_)));
	}

	/// What `content` has after this much of it.
	fn pieces(self, index: u32, content: &[ContentBlock]) -> impl Iterator<Item = HostPiece> {
		let last = self.blocks.saturating_sub(1);

		return content.iter().enumerate().skip(last).filter_map(move |(position, block)| {
			let held = (position < self.blocks).then_some(self.length);
			let text = text_of(block).get(held.unwrap_or_default()..)?;
			let thought_milliseconds = thought_milliseconds(block);

			if held.is_some() && text.is_empty() && thought_milliseconds == self.thought_milliseconds {
				return None;
			}

			return Some(HostPiece {
				index,
				block: place(position),
				kind: HostBlockKind::from(block),
				text: text.to_owned(),
				thought_milliseconds,
			});
		});
	}
}

fn text_of(block: &ContentBlock) -> &str {
	return match block {
		ContentBlock::Text(content) => &content.text,
		ContentBlock::Thinking(content) => &content.text,
		ContentBlock::Image(_) | ContentBlock::Unknown(_) => "",
	};
}

/// The time between the first piece of a thought and its last. A thought from a host of before has no times.
fn thought_milliseconds(block: &ContentBlock) -> Option<u64> {
	let ContentBlock::Thinking(thought) = block else {
		return None;
	};

	return Some(thought.ended_at?.0.saturating_sub(thought.started_at?.0));
}

impl From<&TranscriptEntry> for HostEntry {
	fn from(entry: &TranscriptEntry) -> Self {
		return match entry {
			TranscriptEntry::Message(message) => Self::Message {
				identifier: message.identifier.to_string(),
				role: HostRole::from(&message.role),
				blocks: message.content.iter().map(HostBlock::from).collect(),
			},
			TranscriptEntry::ToolCall(call) => Self::ToolCall {
				identifier: call.identifier.to_string(),
				parent: call.parent.as_ref().map(ToString::to_string),
				title: call.title.clone(),
				category: HostToolCategory::from(&call.category),
				status: HostToolStatus::from(&call.status),
				blocks: call.content.iter().map(HostBlock::from).collect(),
				locations: call.locations.clone(),
			},
			TranscriptEntry::Diff(diff) => Self::Diff {
				identifier: diff.identifier.to_string(),
				tool_call: diff.tool_call.as_ref().map(ToString::to_string),
				path: diff.path.clone(),
				old_text: diff.old_text.clone(),
				new_text: diff.new_text.clone(),
			},
			TranscriptEntry::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&MessageRole> for HostRole {
	fn from(role: &MessageRole) -> Self {
		return match role {
			MessageRole::User => Self::Person,
			MessageRole::Assistant => Self::Agent,
			MessageRole::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&ContentBlock> for HostBlock {
	fn from(block: &ContentBlock) -> Self {
		let image = match block {
			ContentBlock::Image(image) => Some(HostMessageImage::from(image)),
			ContentBlock::Text(_) | ContentBlock::Thinking(_) | ContentBlock::Unknown(_) => None,
		};

		return Self {
			kind: HostBlockKind::from(block),
			text: text_of(block).to_owned(),
			image,
			thought_milliseconds: thought_milliseconds(block),
		};
	}
}

impl From<&ImageContent> for HostMessageImage {
	fn from(image: &ImageContent) -> Self {
		return Self { identifier: image.image.to_string(), width: image.width, height: image.height };
	}
}

impl From<&ContentBlock> for HostBlockKind {
	fn from(block: &ContentBlock) -> Self {
		return match block {
			ContentBlock::Text(_) => Self::Text,
			ContentBlock::Thinking(_) => Self::Thinking,
			ContentBlock::Image(_) => Self::Image,
			ContentBlock::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&ToolCallCategory> for HostToolCategory {
	fn from(category: &ToolCallCategory) -> Self {
		return match category {
			ToolCallCategory::Read => Self::Read,
			ToolCallCategory::Edit => Self::Edit,
			ToolCallCategory::Delete => Self::Delete,
			ToolCallCategory::Move => Self::Move,
			ToolCallCategory::Search => Self::Search,
			ToolCallCategory::Execute => Self::Execute,
			ToolCallCategory::Think => Self::Think,
			ToolCallCategory::Fetch => Self::Fetch,
			ToolCallCategory::RunTools => Self::RunTools,
			ToolCallCategory::Other | ToolCallCategory::Unknown(_) => Self::Other,
		};
	}
}

impl From<&ToolCallStatus> for HostToolStatus {
	fn from(status: &ToolCallStatus) -> Self {
		return match status {
			ToolCallStatus::Pending => Self::Pending,
			ToolCallStatus::Running => Self::Running,
			ToolCallStatus::Completed => Self::Completed,
			ToolCallStatus::Failed => Self::Failed,
			ToolCallStatus::Cancelled => Self::Cancelled,
			ToolCallStatus::Unknown(_) => Self::Unknown,
		};
	}
}
