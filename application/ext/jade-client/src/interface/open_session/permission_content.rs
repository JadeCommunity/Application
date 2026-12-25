use jade_protocol::ChangeScope;
use jade_protocol::PermissionContent;
use nsh_core::prelude::JsObject;
use nsh_core::prelude::PropEnum;

/// Something that the person allows with a permission request. Nothing of it happened yet.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum HostPermissionContent {
	/// A change of a file.
	Change {
		path: String,

		/// The text that the new one takes the place of, which is empty for a change that only adds. It is not there when the
		/// agent does not say what the file holds.
		#[prop(skip_none)]
		old_text: Option<String>,

		new_text: String,
		scope: HostChangeScope,

		/// How many characters are missing at the end of the texts, when the host shortened them.
		#[prop(skip_none)]
		characters_left_out: Option<u64>,
	},

	/// The plan that the agent wants to carry out, in Markdown.
	Plan {
		text: String,

		/// How many characters are missing at the end, when the host shortened it.
		#[prop(skip_none)]
		characters_left_out: Option<u64>,
	},

	/// The arguments of the tool call that nothing else of the request shows, as JSON for a person.
	Arguments {
		text: String,

		/// How many characters are missing at the end, when the host shortened it.
		#[prop(skip_none)]
		characters_left_out: Option<u64>,
	},

	/// Something of a newer host, which cannot be shown here.
	Unknown,
}

/// How much of a file a change sets. `unknown` is a scope of a newer host.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum HostChangeScope {
	/// One place of the file.
	OnePlace,

	/// Every place where the file has the old text.
	EveryPlace,

	/// All of the file, which may be there already.
	WholeFile,

	#[default]
	Unknown,
}

impl From<&PermissionContent> for HostPermissionContent {
	fn from(content: &PermissionContent) -> Self {
		return match content {
			PermissionContent::Change(change) => Self::Change {
				path: change.path.clone(),
				old_text: change.old_text.clone(),
				new_text: change.new_text.clone(),
				scope: HostChangeScope::from(&change.scope),
				characters_left_out: change.characters_left_out,
			},
			PermissionContent::Plan(plan) => {
				Self::Plan { text: plan.text.clone(), characters_left_out: plan.characters_left_out }
			}
			PermissionContent::Arguments(arguments) => {
				Self::Arguments { text: arguments.text.clone(), characters_left_out: arguments.characters_left_out }
			}
			PermissionContent::Unknown(_) => Self::Unknown,
		};
	}
}

impl From<&ChangeScope> for HostChangeScope {
	fn from(scope: &ChangeScope) -> Self {
		return match scope {
			ChangeScope::OnePlace => Self::OnePlace,
			ChangeScope::EveryPlace => Self::EveryPlace,
			ChangeScope::WholeFile => Self::WholeFile,
			ChangeScope::Unknown(_) => Self::Unknown,
		};
	}
}
