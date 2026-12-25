//! The types of the protocol in TSX, as they are (D-0151).
//!
//! A value crosses as the object that its JSON stands for, and the TypeScript of its type comes from its JSON Schema. So a
//! type of the protocol needs no other type here, and what a change of Host brings is there with the next build.

use self::writer::Writer;
use nsh_core::JsonValue;
use nsh_core::element::JsHost;
use nsh_core::element::JsIn;
use nsh_core::element::JsOwned;
use nsh_core::element::JsValue;
use nsh_core::element::PropError;
use nsh_core::element::TsTypes;
use schemars::JsonSchema;
use serde::Serialize;
use serde::de::DeserializeOwned;
use std::fmt;

mod typescript;
mod writer;

#[cfg(test)]
mod tests;

/// A value that is a plain object in TSX, with the names that its JSON has.
#[derive(Clone, PartialEq, Eq)]
pub struct Plain<Value>(pub Value);

impl<Value> JsValue for Plain<Value>
where
	Value: DeserializeOwned + JsonSchema + Serialize,
{
	fn ts_type(types: &mut TsTypes) -> String {
		return typescript::declare::<Value>(types);
	}

	fn from_js(value: JsIn<'_>) -> Result<Self, PropError> {
		// The error of serde can have a part of the value in it, and a variable of an agent can be a secret.
		return serde_json::from_value(JsonValue::from_js(value)?)
			.map(Self)
			.map_err(|_| return PropError(format!("expected {}", Value::schema_name())));
	}

	fn to_js<'a>(&self, host: &'a dyn JsHost) -> Result<JsOwned<'a>, PropError> {
		return self
			.0
			.serialize(Writer(host))
			.map_err(|error| return PropError(error.to_string()));
	}
}

// Whatever writes one to a log, such as an error of NSH, leaves the value out: a variable of an agent can be a secret.
impl<Value> fmt::Debug for Plain<Value>
where
	Value: JsonSchema,
{
	fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
		return write!(formatter, "Plain({})", Value::schema_name());
	}
}
