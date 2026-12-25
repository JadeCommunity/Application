use super::permission_content::HostPermissionContent;
use crate::Ask;
use crate::interface::HostAnswer;
use jade_protocol::Answerer;
use jade_protocol::PermissionOption;
use jade_protocol::PermissionOptionKind;
use jade_protocol::PermissionRequest;
use jade_protocol::PermissionRequestStatus;
use jade_protocol::Question;
use jade_protocol::QuestionInput;
use jade_protocol::QuestionOption;
use jade_protocol::QuestionStatus;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// What waits for the person: a permission request, for `answerPermission`, or a question, for `answerQuestion`.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostAsk {
	Permission {
		identifier: String,

		/// What the agent asks for.
		title: String,

		/// What the agent says about it, such as what a command does. Nothing checked it.
		#[prop(skip_none)]
		detail: Option<String>,

		/// What the person allows, as far as the title does not say it.
		content: Vec<HostPermissionContent>,

		/// The identifier of the entry of the transcript that needs the permission, when there is one.
		#[prop(skip_none)]
		tool_call: Option<String>,

		/// The answers that it takes, in the order of the agent. There is no other way to answer, so refusing is one of them.
		options: Vec<HostPermissionOption>,
	},

	Question {
		identifier: String,
		title: String,

		#[prop(skip_none)]
		detail: Option<String>,

		input: HostQuestionInput,
	},
}

/// One of the answers to a permission request.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostPermissionOption {
	pub identifier: String,
	pub name: String,
	pub kind: HostPermissionKind,
}

/// What an answer to a permission request does. `unknown` is a kind of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostPermissionKind {
	AllowOnce,

	/// It also allows the same from now on.
	AllowAlways,

	RejectOnce,

	/// It also refuses the same from now on.
	RejectAlways,

	#[default]
	Unknown,
}

/// How the person answers a question. Any question can be dismissed.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostQuestionInput {
	Choice {
		options: Vec<HostQuestionOption>,

		/// Whether the person can pick more than one.
		multiple: bool,

		/// Whether the agent takes a text of the person: in place of an option, or beside the picked ones when the person can
		/// pick more than one.
		takes_text: bool,
	},

	/// Yes or no.
	Confirmation,

	Text {
		/// Whether the answer can have several lines.
		multiline: bool,

		#[prop(skip_none)]
		placeholder: Option<String>,

		#[prop(skip_none)]
		initial_text: Option<String>,
	},

	/// A way of a newer host, so the question can only be dismissed here.
	Unknown,
}

/// One of the options of a question.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct HostQuestionOption {
	pub identifier: String,
	pub label: String,

	#[prop(skip_none)]
	pub description: Option<String>,
}

/// What does not wait any more, with the client that answered it. The application itself has the name `Jade`, as the one on
/// a phone does, so whether this one answered is in the outcome of its own answer.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostClosedAsk {
	Permission {
		identifier: String,
		title: String,
		status: HostAskStatus,

		#[prop(skip_none)]
		answered_by: Option<String>,

		/// The answer.
		#[prop(skip_none)]
		option: Option<HostPermissionOption>,
	},

	Question {
		identifier: String,
		title: String,
		status: HostAskStatus,

		#[prop(skip_none)]
		answered_by: Option<String>,

		#[prop(skip_none)]
		answer: Option<HostAnswer>,
	},
}

/// Where a permission request or a question is. `unknown` is a status of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostAskStatus {
	/// It waits for the person.
	Pending,

	Answered,

	/// The turn ended before anyone answered.
	Cancelled,

	#[default]
	Unknown,
}

impl From<&PermissionRequest> for HostAsk {
	fn from(request: &PermissionRequest) -> Self {
		return Self::Permission {
			identifier: request.identifier.to_string(),
			title: request.title.clone(),
			detail: request.detail.clone(),
			content: request.content.iter().map(HostPermissionContent::from).collect(),
			tool_call: request.tool_call.as_ref().map(ToString::to_string),
			options: request.options.iter().map(HostPermissionOption::from).collect(),
		};
	}
}

impl From<&Question> for HostAsk {
	fn from(question: &Question) -> Self {
		return Self::Question {
			identifier: question.identifier.to_string(),
			title: question.title.clone(),
			detail: question.detail.clone(),
			input: HostQuestionInput::from(&question.input),
		};
	}
}

impl From<&PermissionOption> for HostPermissionOption {
	fn from(option: &PermissionOption) -> Self {
		return Self {
			identifier: option.identifier.to_string(),
			name: option.name.clone(),
			kind: HostPermissionKind::from(&option.kind),
		};
	}
}

impl From<&PermissionOptionKind> for HostPermissionKind {
	fn from(kind: &PermissionOptionKind) -> Self {
		return match kind {
			PermissionOptionKind::AllowOnce => Self::AllowOnce,
			PermissionOptionKind::AllowAlways => Self::AllowAlways,
			PermissionOptionKind::RejectOnce => Self::RejectOnce,
			PermissionOptionKind::RejectAlways => Self::RejectAlways,
			PermissionOptionKind::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&QuestionInput> for HostQuestionInput {
	fn from(input: &QuestionInput) -> Self {
		return match input {
			QuestionInput::Choice(choice) => Self::Choice {
				options: choice.options.iter().map(HostQuestionOption::from).collect(),
				multiple: choice.multiple,
				takes_text: choice.takes_text,
			},
			QuestionInput::Confirmation(_) => Self::Confirmation,
			QuestionInput::Text(text) => Self::Text {
				multiline: text.multiline,
				placeholder: text.placeholder.clone(),
				initial_text: text.initial_text.clone(),
			},
			QuestionInput::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&QuestionOption> for HostQuestionOption {
	fn from(option: &QuestionOption) -> Self {
		return Self {
			identifier: option.identifier.to_string(),
			label: option.label.clone(),
			description: option.description.clone(),
		};
	}
}

impl From<&Ask> for HostClosedAsk {
	fn from(ask: &Ask) -> Self {
		let answered_by = ask.answered_by().and_then(|answerer: &Answerer| return answerer.name.clone());

		return match ask {
			Ask::Permission(request) => Self::Permission {
				identifier: request.identifier.to_string(),
				title: request.title.clone(),
				status: HostAskStatus::from(&request.status),
				answered_by,
				option: request
					.options
					.iter()
					.find(|option| return Some(&option.identifier) == request.selected_option.as_ref())
					.map(HostPermissionOption::from),
			},
			Ask::Question(question) => Self::Question {
				identifier: question.identifier.to_string(),
				title: question.title.clone(),
				status: HostAskStatus::from(&question.status),
				answered_by,
				answer: question.answer.as_ref().and_then(HostAnswer::of),
			},
		};
	}
}

impl From<&PermissionRequestStatus> for HostAskStatus {
	fn from(status: &PermissionRequestStatus) -> Self {
		return match status {
			PermissionRequestStatus::Pending => Self::Pending,
			PermissionRequestStatus::Answered => Self::Answered,
			PermissionRequestStatus::Cancelled => Self::Cancelled,
			PermissionRequestStatus::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&QuestionStatus> for HostAskStatus {
	fn from(status: &QuestionStatus) -> Self {
		return match status {
			QuestionStatus::Pending => Self::Pending,
			QuestionStatus::Answered => Self::Answered,
			QuestionStatus::Cancelled => Self::Cancelled,
			QuestionStatus::Unknown(_) => Self::Unknown,
		};
	}
}
