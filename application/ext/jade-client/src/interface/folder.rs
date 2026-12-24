use nsh_core::prelude::JsObject;
use nsh_core::prelude::file_dialog;
use std::path::PathBuf;

/// What the person did in the dialog that picks a folder.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
#[prop(tag = "kind")]
pub enum FolderOutcome {
	/// The absolute path of the folder.
	Picked {
		folder: String,
	},

	Cancelled,

	/// The dialog did not open, or the path cannot be written as text.
	Failed {
		reason: String,
	},
}

/// Shows the dialog of the system, which hangs from the window on macOS.
// NSH runs the tasks of an engine on the thread of the engine, so they hold what cannot leave it.
#[allow(clippy::future_not_send)]
pub async fn pick(button_label: String) -> FolderOutcome {
	return FolderOutcome::from(file_dialog().button_label(button_label).open_folder().await);
}

impl From<Result<Option<PathBuf>, String>> for FolderOutcome {
	fn from(picked: Result<Option<PathBuf>, String>) -> Self {
		let folder = match picked {
			Ok(Some(folder)) => folder,
			Ok(None) => return Self::Cancelled,
			Err(reason) => return Self::Failed { reason },
		};

		return match folder.into_os_string().into_string() {
			Ok(folder) => Self::Picked { folder },
			Err(folder) => Self::Failed { reason: format!("{} is not text", folder.display()) },
		};
	}
}

#[cfg(test)]
mod tests {
	use super::FolderOutcome;
	use std::ffi::OsString;
	use std::os::unix::ffi::OsStringExt;
	use std::path::PathBuf;

	#[test]
	fn a_folder_that_the_person_picked_comes_as_its_path() {
		let picked = Ok(Some(PathBuf::from("/Users/person/Ideias e Código")));

		assert_eq!(
			FolderOutcome::from(picked),
			FolderOutcome::Picked { folder: "/Users/person/Ideias e Código".to_owned() }
		);
	}

	#[test]
	fn a_dialog_that_the_person_closed_picks_nothing() {
		assert_eq!(FolderOutcome::from(Ok(None)), FolderOutcome::Cancelled);
	}

	#[test]
	fn a_dialog_that_did_not_open_and_a_path_that_is_not_text_say_why() {
		let path = PathBuf::from(OsString::from_vec(b"/folder-\xFF".to_vec()));

		assert_eq!(
			FolderOutcome::from(Err("no panel".to_owned())),
			FolderOutcome::Failed { reason: "no panel".to_owned() }
		);

		assert!(matches!(FolderOutcome::from(Ok(Some(path))), FolderOutcome::Failed { .. }));
	}
}
