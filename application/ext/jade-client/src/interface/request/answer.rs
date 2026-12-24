use jade_protocol::ChoiceAnswer;
use jade_protocol::ConfirmationAnswer;
use jade_protocol::DismissedAnswer;
use jade_protocol::QuestionAnswer;
use jade_protocol::QuestionOptionIdentifier;
use jade_protocol::TextAnswer;
use nsh_core::prelude::JsObject;

/// The answer to a question of the agent. Its kind is that of the question, or `dismissed` for any of them.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostAnswer {
	Choice {
		/// The identifiers of the options that the person picked.
		options: Vec<String>,

		/// What the person wrote, for a question that takes a text. It stands in place of an option, or beside the picked ones
		/// where the question takes several. The host refuses a blank one.
		text: Option<String>,
	},

	Confirmation {
		confirmed: bool,
	},

	Text {
		text: String,
	},

	/// The person closed the question without an answer.
	Dismissed,
}

impl HostAnswer {
	/// An answer that another client gave, or `None` for a kind of a newer host.
	pub(in crate::interface) fn of(answer: &QuestionAnswer) -> Option<Self> {
		return match answer {
			QuestionAnswer::Choice(choice) => Some(Self::Choice {
				options: choice.options.iter().map(ToString::to_string).collect(),
				text: choice.text.clone(),
			}),
			QuestionAnswer::Confirmation(confirmation) => {
				Some(Self::Confirmation { confirmed: confirmation.confirmed })
			}
			QuestionAnswer::Text(text) => Some(Self::Text { text: text.text.clone() }),
			QuestionAnswer::Dismissed(_) => Some(Self::Dismissed),
			QuestionAnswer::Unknown(_) => None,
		};
	}
}

impl From<HostAnswer> for QuestionAnswer {
	fn from(answer: HostAnswer) -> Self {
		return match answer {
			HostAnswer::Choice { options, text } => Self::Choice(ChoiceAnswer {
				options: options.into_iter().map(QuestionOptionIdentifier::new).collect(),
				text,
			}),
			HostAnswer::Confirmation { confirmed } => Self::Confirmation(ConfirmationAnswer { confirmed }),
			HostAnswer::Text { text } => Self::Text(TextAnswer { text }),
			HostAnswer::Dismissed => Self::Dismissed(DismissedAnswer {}),
		};
	}
}

#[cfg(test)]
mod tests {
	use super::HostAnswer;
	use jade_protocol::QuestionAnswer;
	use serde_json::json;

	#[test]
	fn each_kind_of_answer_crosses_as_the_protocol_has_it() {
		let answers = [
			(
				HostAnswer::Choice { options: vec!["yes".to_owned(), "no".to_owned()], text: None },
				json!({ "type": "choice", "options": ["yes", "no"] }),
			),
			(
				HostAnswer::Choice { options: vec!["yes".to_owned()], text: Some("Later".to_owned()) },
				json!({ "type": "choice", "options": ["yes"], "text": "Later" }),
			),
			(HostAnswer::Confirmation { confirmed: false }, json!({ "type": "confirmation", "confirmed": false })),
			(HostAnswer::Text { text: "Later".to_owned() }, json!({ "type": "text", "text": "Later" })),
			(HostAnswer::Dismissed, json!({ "type": "dismissed" })),
		];

		for (answer, expected) in answers {
			let sent = QuestionAnswer::from(answer.clone());

			assert_eq!(HostAnswer::of(&sent), Some(answer));
			assert_eq!(serde_json::to_value(sent).expect("an answer is JSON"), expected);
		}
	}
}
