use jade_protocol::PermissionRequest;
use jade_protocol::Question;
use schemars::JsonSchema;
use serde::Deserialize;
use serde::Serialize;

/// What an agent asks the person: a permission request or a question
/// (D-0028, D-0080).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, JsonSchema)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Ask {
	Permission(PermissionRequest),
	Question(Question),
}
