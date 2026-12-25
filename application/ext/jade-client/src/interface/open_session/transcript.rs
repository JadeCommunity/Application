use crate::EntryChange;
use crate::TranscriptMarks;
use jade_protocol::ContentBlock;
use jade_protocol::TextContent;
use jade_protocol::ThinkingContent;
use jade_protocol::Timestamp;
use jade_protocol::TranscriptEntry;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;

/// What changed in a transcript since the last call. An entry keeps its place for as long as the session is there.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct TranscriptChanges {
	/// How many entries there are now. The ones after them are gone, as when a host lost its last changes.
	pub length: usize,

	/// The entries that are new or different.
	pub entries: Vec<ChangedEntry>,

	/// What came to the end of messages that TSX has.
	pub pieces: Vec<Piece>,
}

/// An entry that is new or different.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct ChangedEntry {
	/// Its place in the transcript, from 0.
	pub index: usize,

	pub entry: TranscriptEntry,
}

/// A piece of a message that is still being written.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
pub struct Piece {
	/// The place of the message in the transcript.
	pub index: usize,

	/// The place of the block in the message. It is the last one that TSX has, whose text goes on, or a new one after it.
	pub block: usize,

	/// The block, with only the text that TSX does not have.
	pub content: ContentBlock,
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

	/// When the last block started and ended, when it is a thought.
	times: Times,
}

type Times = (Option<Timestamp>, Option<Timestamp>);

impl TranscriptShare {
	/// Takes the transcript as it is now, and gives what the function does not have yet.
	pub fn update(&mut self, transcript: &[TranscriptEntry], marks: &TranscriptMarks) -> Option<TranscriptChanges> {
		if self.revision == marks.revision() {
			return None;
		}

		let mut entries = Vec::new();
		let mut pieces = Vec::new();

		self.extents.resize(transcript.len(), Extent::default());

		for (index, change) in marks.since(self.revision) {
			let (Some(entry), Some(extent)) = (transcript.get(index), self.extents.get_mut(index)) else {
				continue;
			};

			match (change, entry) {
				(EntryChange::Grown, TranscriptEntry::Message(message)) => {
					pieces.extend(extent.pieces(index, &message.content));
				}
				_ => entries.push(ChangedEntry { index, entry: entry.clone() }),
			}

			*extent = Extent::of(entry);
		}

		self.revision = marks.revision();

		return Some(TranscriptChanges { length: transcript.len(), entries, pieces });
	}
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
			times: last.map_or((None, None), times_of),
		};
	}

	/// What `content` has after this much of it.
	fn pieces(self, index: usize, content: &[ContentBlock]) -> impl Iterator<Item = Piece> {
		let last = self.blocks.saturating_sub(1);

		return content.iter().enumerate().skip(last).filter_map(move |(position, block)| {
			let content = if position < self.blocks { self.rest_of(block)? } else { block.clone() };

			return Some(Piece { index, block: position, content });
		});
	}

	/// The last block with what is new in it, when anything is.
	fn rest_of(self, block: &ContentBlock) -> Option<ContentBlock> {
		let text = text_of(block).get(self.length..)?;

		if text.is_empty() && times_of(block) == self.times {
			return None;
		}

		return match block {
			ContentBlock::Text(_) => Some(ContentBlock::Text(TextContent::new(text))),
			ContentBlock::Thinking(thought) => Some(ContentBlock::Thinking(ThinkingContent {
				text: text.to_owned(),
				started_at: thought.started_at,
				ended_at: thought.ended_at,
			})),
			ContentBlock::Image(_) | ContentBlock::Unknown(_) => None,
		};
	}
}

/// The text of a block, or nothing for one without any.
pub fn text_of(block: &ContentBlock) -> &str {
	return match block {
		ContentBlock::Text(content) => &content.text,
		ContentBlock::Thinking(content) => &content.text,
		ContentBlock::Image(_) | ContentBlock::Unknown(_) => "",
	};
}

const fn times_of(block: &ContentBlock) -> Times {
	return match block {
		ContentBlock::Thinking(thought) => (thought.started_at, thought.ended_at),
		_ => (None, None),
	};
}
