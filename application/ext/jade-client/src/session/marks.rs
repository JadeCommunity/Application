use jade_protocol::TranscriptEntry;

/// When each entry of a transcript last changed.
///
/// A reader keeps the revision of its last look and asks for the entries that changed after it. That is a pass over
/// numbers. Without them, each piece of a streamed answer would cost a comparison of every text of the transcript.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct TranscriptMarks {
	/// How many changes there were.
	revision: u64,

	/// One for each entry of the transcript, in its order.
	entries: Vec<Mark>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Mark {
	/// The revision of the last change.
	changed: u64,

	/// The revision of the last change that did more than add to the end of a message.
	rewritten: u64,
}

/// What happened to an entry since a reader looked.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EntryChange {
	/// It is a message, and what the reader has is the start of it.
	Grown,

	/// It is new, or another one than the reader has.
	Rewritten,
}

impl TranscriptMarks {
	/// The number of the last change, for the next [`TranscriptMarks::since`].
	#[must_use]
	pub const fn revision(&self) -> u64 {
		return self.revision;
	}

	/// The positions of the entries that changed after `revision`, in the order of the transcript. A reader that never
	/// looked gives 0. The marks of entries that are gone are gone too, so a reader compares the length of the transcript.
	pub fn since(&self, revision: u64) -> impl Iterator<Item = (usize, EntryChange)> {
		return self
			.entries
			.iter()
			.enumerate()
			.filter(move |(_, mark)| return mark.changed > revision)
			.map(move |(position, mark)| {
				if mark.rewritten > revision {
					return (position, EntryChange::Rewritten);
				}

				return (position, EntryChange::Grown);
			});
	}

	/// An entry came to the end of the transcript.
	pub(super) fn add(&mut self) {
		let mark = self.next();

		self.entries.push(mark);
	}

	/// The message at `position` goes on.
	pub(super) fn grow(&mut self, position: usize) {
		let changed = self.next().changed;

		if let Some(mark) = self.entries.get_mut(position) {
			mark.changed = changed;
		}
	}

	/// The entry at `position` changed in another way.
	pub(super) fn rewrite(&mut self, position: usize) {
		let next = self.next();

		if let Some(mark) = self.entries.get_mut(position) {
			*mark = next;
		}
	}

	/// The transcript `new` takes the place of `old`. The entries that both have in the same place did not change.
	pub(super) fn replace(&mut self, old: &[TranscriptEntry], new: &[TranscriptEntry]) {
		let next = self.next();

		self.entries.resize(new.len(), next);

		for ((mark, new), old) in self.entries.iter_mut().zip(new).zip(old) {
			if new != old {
				*mark = next;
			}
		}
	}

	const fn next(&mut self) -> Mark {
		self.revision += 1;

		return Mark { changed: self.revision, rewritten: self.revision };
	}
}
