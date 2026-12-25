use nsh_core::element::JsHost;
use nsh_core::element::JsOwned;
use nsh_core::element::JsValue;
use nsh_core::element::PropError;
use serde::Serialize;
use serde::Serializer;
use serde::ser::Error as _;
use serde::ser::Impossible;
use serde::ser::SerializeMap;
use serde::ser::SerializeSeq;
use serde::ser::SerializeStruct;
use serde_json::Error;

type Written<'a> = Result<JsOwned<'a>, Error>;

/// Makes the value of JavaScript that the JSON of a value stands for, without the JSON in between, which takes 1.7 times as
/// long for a long transcript (T-0175). A member without a value is not there, as in the JSON of the protocol.
#[derive(Clone, Copy)]
pub struct Writer<'a>(pub &'a dyn JsHost);

/// An array, whose items are there before it is.
pub struct Items<'a> {
	host: &'a dyn JsHost,
	items: Vec<JsOwned<'a>>,
}

/// An object, and the name of the member that comes next when it is a map.
pub struct Members<'a> {
	host: &'a dyn JsHost,
	object: JsOwned<'a>,
	name: String,
}

fn failed(error: PropError) -> Error {
	return Error::custom(error);
}

impl<'a> Writer<'a> {
	fn write<Value>(self, value: &Value) -> Written<'a>
	where
		Value: JsValue,
	{
		return value.to_js(self.0).map_err(failed);
	}

	fn members(self) -> Result<Members<'a>, Error> {
		let object = JsOwned::new(self.0, self.0.new_object().map_err(failed)?);

		return Ok(Members { host: self.0, object, name: String::new() });
	}
}

impl Members<'_> {
	fn set<Value>(&self, name: &str, value: &Value) -> Result<(), Error>
	where
		Value: Serialize + ?Sized,
	{
		let value = value.serialize(Writer(self.host))?;

		return self
			.host
			.set_field(self.object.get().raw(), name, value.into_raw())
			.map_err(failed);
	}
}

macro_rules! write_numbers {
	($($name:ident: $number:ty,)+) => {
		$(
			// JavaScript has one kind of number.
			#[allow(clippy::cast_lossless, clippy::cast_precision_loss)]
			fn $name(self, value: $number) -> Written<'a> {
				return self.write(&(value as f64));
			}
		)+
	};
}

/// What serde can say and no type of the protocol does.
macro_rules! refuse {
	($($name:ident($($parameter:ty),*) -> $written:ty,)+) => {
		$(
			fn $name(self, $(_: $parameter),*) -> Result<$written, Error> {
				return Err(Error::custom(concat!(stringify!($name), " is not of the protocol")));
			}
		)+
	};
}

impl<'a> Serializer for Writer<'a> {
	type Ok = JsOwned<'a>;
	type Error = Error;
	type SerializeSeq = Items<'a>;
	type SerializeTuple = Impossible<JsOwned<'a>, Error>;
	type SerializeTupleStruct = Impossible<JsOwned<'a>, Error>;
	type SerializeTupleVariant = Impossible<JsOwned<'a>, Error>;
	type SerializeMap = Members<'a>;
	type SerializeStruct = Members<'a>;
	type SerializeStructVariant = Impossible<JsOwned<'a>, Error>;

	write_numbers! {
		serialize_i8: i8,
		serialize_i16: i16,
		serialize_i32: i32,
		serialize_i64: i64,
		serialize_u8: u8,
		serialize_u16: u16,
		serialize_u32: u32,
		serialize_u64: u64,
		serialize_f32: f32,
		serialize_f64: f64,
	}

	refuse! {
		serialize_char(char) -> JsOwned<'a>,
		serialize_bytes(&[u8]) -> JsOwned<'a>,
		serialize_unit_struct(&'static str) -> JsOwned<'a>,
		serialize_tuple(usize) -> Self::SerializeTuple,
		serialize_tuple_struct(&'static str, usize) -> Self::SerializeTupleStruct,
		serialize_tuple_variant(&'static str, u32, &'static str, usize) -> Self::SerializeTupleVariant,
		serialize_struct_variant(&'static str, u32, &'static str, usize) -> Self::SerializeStructVariant,
	}

	fn serialize_bool(self, value: bool) -> Written<'a> {
		return self.write(&value);
	}

	fn serialize_str(self, value: &str) -> Written<'a> {
		return self
			.0
			.new_string(value)
			.map(|text| return JsOwned::new(self.0, text))
			.map_err(failed);
	}

	fn serialize_none(self) -> Written<'a> {
		return Ok(JsOwned::new(self.0, self.0.undefined()));
	}

	fn serialize_some<Value>(self, value: &Value) -> Written<'a>
	where
		Value: Serialize + ?Sized,
	{
		return value.serialize(self);
	}

	fn serialize_unit(self) -> Written<'a> {
		return self.serialize_none();
	}

	fn serialize_unit_variant(self, _: &'static str, _: u32, variant: &'static str) -> Written<'a> {
		return self.serialize_str(variant);
	}

	fn serialize_newtype_struct<Value>(self, _: &'static str, value: &Value) -> Written<'a>
	where
		Value: Serialize + ?Sized,
	{
		return value.serialize(self);
	}

	fn serialize_newtype_variant<Value>(
		self,
		_: &'static str,
		_: u32,
		variant: &'static str,
		value: &Value,
	) -> Written<'a>
	where
		Value: Serialize + ?Sized,
	{
		let members = self.members()?;
		members.set(variant, value)?;

		return Ok(members.object);
	}

	fn serialize_seq(self, length: Option<usize>) -> Result<Items<'a>, Error> {
		return Ok(Items { host: self.0, items: Vec::with_capacity(length.unwrap_or_default()) });
	}

	fn serialize_map(self, _: Option<usize>) -> Result<Members<'a>, Error> {
		return self.members();
	}

	fn serialize_struct(self, _: &'static str, _: usize) -> Result<Members<'a>, Error> {
		return self.members();
	}
}

impl<'a> SerializeSeq for Items<'a> {
	type Ok = JsOwned<'a>;
	type Error = Error;

	fn serialize_element<Value>(&mut self, value: &Value) -> Result<(), Error>
	where
		Value: Serialize + ?Sized,
	{
		self.items.push(value.serialize(Writer(self.host))?);

		return Ok(());
	}

	fn end(self) -> Written<'a> {
		let items = self.items.into_iter().map(JsOwned::into_raw).collect();

		return self
			.host
			.new_array(items)
			.map(|array| return JsOwned::new(self.host, array))
			.map_err(failed);
	}
}

impl<'a> SerializeStruct for Members<'a> {
	type Ok = JsOwned<'a>;
	type Error = Error;

	fn serialize_field<Value>(&mut self, name: &'static str, value: &Value) -> Result<(), Error>
	where
		Value: Serialize + ?Sized,
	{
		return self.set(name, value);
	}

	fn end(self) -> Written<'a> {
		return Ok(self.object);
	}
}

impl<'a> SerializeMap for Members<'a> {
	type Ok = JsOwned<'a>;
	type Error = Error;

	fn serialize_key<Name>(&mut self, name: &Name) -> Result<(), Error>
	where
		Name: Serialize + ?Sized,
	{
		let name = name.serialize(Writer(self.host))?;
		self.name = name
			.get()
			.as_string()
			.ok_or_else(|| return Error::custom("the name of a member is a text"))?;

		return Ok(());
	}

	fn serialize_value<Value>(&mut self, value: &Value) -> Result<(), Error>
	where
		Value: Serialize + ?Sized,
	{
		return self.set(&self.name, value);
	}

	fn end(self) -> Written<'a> {
		return Ok(self.object);
	}
}
