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
	/// The identifiers of the options that the person picked.
	Choice {
		options: Vec<String>,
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

impl From<HostAnswer> for QuestionAnswer {
	fn from(answer: HostAnswer) -> Self {
		return match answer {
			HostAnswer::Choice { options } => {
				Self::Choice(ChoiceAnswer { options: options.into_iter().map(QuestionOptionIdentifier::new).collect() })
			}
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
	fn each_kind_of_answer_reaches_the_host_as_its_protocol_has_it() {
		let answers = [
			(
				HostAnswer::Choice { options: vec!["yes".to_owned(), "no".to_owned()] },
				json!({ "type": "choice", "options": ["yes", "no"] }),
			),
			(HostAnswer::Confirmation { confirmed: false }, json!({ "type": "confirmation", "confirmed": false })),
			(HostAnswer::Text { text: "Later".to_owned() }, json!({ "type": "text", "text": "Later" })),
			(HostAnswer::Dismissed, json!({ "type": "dismissed" })),
		];

		for (answer, expected) in answers {
			let sent = serde_json::to_value(QuestionAnswer::from(answer)).expect("an answer is JSON");

			assert_eq!(sent, expected);
		}
	}
}
