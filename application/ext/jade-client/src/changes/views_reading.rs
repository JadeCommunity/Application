use crate::topic::Followed;
use crate::topic::Status;
use jade_protocol::SessionMarks;
use jade_protocol::Update;
use jade_protocol::View;

/// The views of the plugins that are on, and what they mark on the sessions, at one moment.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ViewsReading {
	pub views: Vec<View>,

	/// One for each plugin and session. Each has marks.
	pub marks: Vec<SessionMarks>,

	pub status: Status,
}

impl Followed for ViewsReading {
	fn empty() -> Self {
		return Self { views: Vec::new(), marks: Vec::new(), status: Status::Loading };
	}

	fn status_mut(&mut self) -> &mut Status {
		return &mut self.status;
	}

	fn apply(&mut self, update: Update) -> bool {
		return match update {
			Update::ViewsSnapshot(snapshot) => {
				let changed = (&self.views, &self.marks) != (&snapshot.views, &snapshot.marks);

				self.views = snapshot.views;
				self.marks = snapshot.marks;

				changed
			}
			Update::ViewsMarks(marks) => self.mark(marks),
			_ => false,
		};
	}
}

impl ViewsReading {
	/// Puts marks in the place of those of the same plugin and session, or takes these away.
	fn mark(&mut self, marks: SessionMarks) -> bool {
		let place = self
			.marks
			.iter()
			.position(|held| return held.session == marks.session && held.plugin == marks.plugin);

		return match (place, &marks.marks) {
			(Some(place), Some(_)) if self.marks[place] == marks => false,
			(Some(place), Some(_)) => {
				self.marks[place] = marks;

				true
			}
			(Some(place), None) => {
				self.marks.remove(place);

				true
			}
			(None, Some(_)) => {
				self.marks.push(marks);

				true
			}
			(None, None) => false,
		};
	}
}
