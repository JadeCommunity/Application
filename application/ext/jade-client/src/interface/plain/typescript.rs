use nsh_core::element::TsTypes;
use schemars::JsonSchema;
use schemars::generate::SchemaSettings;
use serde_json::Value;

/// The type of a value that only a newer host has. A comparison with a value that this version knows leaves it out, and the
/// compiler asks what happens then.
const UNKNOWN: &str = "Unknown";

const UNKNOWN_DECLARATION: &str = "/** A value that a newer host has and this version does not know. Its text is that of the host: the one here only tells the compiler that it is none of the others. */
export type Unknown = `unknown ${string}`;";

/// Declares a type and those that it names, and gives the type.
pub fn declare<Declared>(types: &mut TsTypes) -> String
where
	Declared: JsonSchema,
{
	let (written, declarations) = write::<Declared>();

	types.declare(UNKNOWN, |_| return UNKNOWN_DECLARATION.to_owned());

	for (name, declaration) in declarations {
		// NSH keeps a name for as long as the program runs. The program that writes the declarations ends after it.
		types.declare(name.leak(), |_| return declaration);
	}

	return written;
}

/// The TypeScript of a type, and the name and the declaration of each type that it names, from their JSON Schema.
fn write<Declared>() -> (String, Vec<(String, String)>)
where
	Declared: JsonSchema,
{
	// As a host writes a value: a member that is always there is not optional, also when an older one leaves it out.
	let mut generator = SchemaSettings::draft2020_12().for_serialize().into_generator();
	let schema = generator.subschema_for::<Declared>();

	let declarations = generator
		.take_definitions(true)
		.into_iter()
		.map(|(name, schema)| {
			let declaration = format!("{}export type {name} = {};", comment(&schema, ""), type_of(&schema));

			return (name, declaration);
		})
		.collect();

	return (type_of(schema.as_value()), declarations);
}

/// The type of what a schema allows: all that its keywords say, together.
fn type_of(schema: &Value) -> String {
	let mut parts: Vec<String> = Vec::new();

	parts.extend(
		schema["$ref"]
			.as_str()
			.and_then(|path| return path.rsplit('/').next())
			.map(str::to_owned),
	);
	parts.extend(schema.get("const").map(Value::to_string));
	parts.extend(schema["enum"].as_array().map(|values| return one_of(values, Value::to_string)));
	parts.extend(schema["anyOf"].as_array().map(|schemas| return one_of(schemas, type_of)));
	parts.extend(schema["oneOf"].as_array().map(|schemas| return one_of(schemas, type_of)));
	parts.extend(schema["allOf"].as_array().into_iter().flatten().map(type_of));

	if parts.is_empty() || schema.get("properties").is_some() {
		parts.extend(named_type(schema));
	}

	if parts.is_empty() {
		return "unknown".to_owned();
	}

	return parts.join(" & ");
}

/// The type that the keyword `type` names.
fn named_type(schema: &Value) -> Option<String> {
	let name = match &schema["type"] {
		Value::Array(names) => names.iter().filter_map(Value::as_str).find(|name| return *name != "null"),
		name => name.as_str(),
	};

	return match name? {
		"string" if schema.get("not").is_some() => Some(UNKNOWN.to_owned()),
		"integer" | "number" => Some("number".to_owned()),
		"array" => Some(format!("({})[]", type_of(&schema["items"]))),
		"object" if schema["additionalProperties"].is_object() => {
			Some(format!("Record<string, {}>", type_of(&schema["additionalProperties"])))
		}
		"object" => Some(members_of(schema)),
		name => Some(name.to_owned()),
	};
}

fn members_of(schema: &Value) -> String {
	let is_required = |name: &str| {
		return schema["required"]
			.as_array()
			.is_some_and(|names| return names.iter().any(|required| return required == name));
	};

	let members = schema["properties"].as_object().into_iter().flatten().map(|(name, member)| {
		let mark = if is_required(name) && !can_be_null(member) { "" } else { "?" };

		return format!("{}  {name}{mark}: {};\n", comment(member, "  "), type_of(member));
	});

	return format!("{{\n{}}}", members.collect::<String>());
}

/// Whether a member can be `null`, which TSX never gets: a member without a value is not there.
fn can_be_null(schema: &Value) -> bool {
	return match &schema["type"] {
		Value::Array(names) => names.iter().any(|name| return name == "null"),
		Value::String(name) => name == "null",
		_ => schema["anyOf"]
			.as_array()
			.is_some_and(|schemas| return schemas.iter().any(can_be_null)),
	};
}

fn one_of(values: &[Value], write: fn(&Value) -> String) -> String {
	let written: Vec<String> = values.iter().filter(|value| return !can_be_null(value)).map(write).collect();

	return format!("({})", written.join(" | "));
}

/// The comment over what a schema describes, or nothing.
fn comment(schema: &Value, indentation: &str) -> String {
	let Some(description) = schema["description"].as_str() else {
		return String::new();
	};

	return format!("{indentation}/** {} */\n", description.replace("*/", r"*\/").replace('\n', " "));
}

#[cfg(test)]
mod tests {
	use super::comment;
	use super::write;
	use jade_protocol::SettingControl;
	use serde_json::json;

	/// The declaration of a type that `SettingControl` names, or its own.
	fn declaration(name: &str) -> String {
		let (_, declarations) = write::<SettingControl>();

		return declarations
			.into_iter()
			.find_map(|(declared, declaration)| return (declared == name).then_some(declaration))
			.expect("the type is declared");
	}

	#[test]
	fn a_member_that_can_be_left_out_is_optional() {
		assert!(declaration("NumberSettingControl").contains("\n  default: number;\n  maximum?: number;\n"));
	}

	#[test]
	fn a_list_and_a_map_have_the_type_of_their_values() {
		assert!(declaration("TextSettingControl").contains("\n  choices: (SettingChoice)[];\n"));
		assert!(declaration("VariablesSettingControl").contains("\n  value: Record<string, string>;\n"));
	}

	#[test]
	fn a_union_has_each_kind_and_one_for_what_only_a_newer_host_has() {
		let union = declaration("SettingControl");

		assert!(union.contains("| BooleanSettingControl & {\n  type: \"boolean\";\n} |"));
		assert!(union.ends_with("| {\n  type: Unknown;\n});"));
	}

	#[test]
	fn a_description_does_not_end_its_comment() {
		assert_eq!(
			comment(&json!({ "description": "Such as src/**/*.rs.\nOr one." }), "  "),
			"  /** Such as src/**\\/*.rs. Or one. */\n"
		);
	}
}
