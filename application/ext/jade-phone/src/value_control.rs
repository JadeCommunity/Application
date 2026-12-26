//! The controls of the system for a value: the switch, and the stepper beside a number.

use crate::system_button::color;
use nsh_core::JsonValue;
use nsh_platform_ios::ComponentContext;
use nsh_platform_ios::ComponentFactory;
use nsh_platform_ios::NativeComponent;
use objc2::MainThreadMarker;
use objc2::MainThreadOnly;
use objc2::rc::Retained;
use objc2_foundation::NSString;
use objc2_ui_kit::NSObjectUIAccessibility;
use objc2_ui_kit::UIAction;
use objc2_ui_kit::UIControl;
use objc2_ui_kit::UIControlEvents;
use objc2_ui_kit::UIStepper;
use objc2_ui_kit::UISwitch;
use objc2_ui_kit::UIView;
use serde::Deserialize;
use serde_json::json;
use std::ptr::NonNull;
use std::rc::Rc;

/// What the switch shows.
#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct SwitchLook {
	label: String,
	is_on: bool,

	/// The color of the track while it is on.
	tint: String,
}

/// What the stepper goes through.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct StepperLook {
	label: String,
	value: f64,
	minimum: f64,
	maximum: f64,
	step: f64,
}

impl Default for StepperLook {
	fn default() -> Self {
		return Self { label: String::new(), value: 0.0, minimum: 0.0, maximum: 100.0, step: 1.0 };
	}
}

/// Calls `tell` with each change that the person makes.
fn listen(control: &UIControl, main_thread: MainThreadMarker, tell: impl Fn() + 'static) {
	let changed = block2::RcBlock::new(move |_action: NonNull<UIAction>| tell());
	// SAFETY: the block takes the action, and the control keeps it for as long as it needs it.
	let action = unsafe { UIAction::actionWithHandler(block2::RcBlock::as_ptr(&changed), main_thread) };

	control.addAction_forControlEvents(&action, UIControlEvents::ValueChanged);
}

/// Tells NSH how large the control is, which the system decides.
fn tell_size(context: &ComponentContext, control: &UIView) {
	let size = control.intrinsicContentSize();

	#[expect(clippy::cast_possible_truncation, reason = "a control has fewer points than f32 tells apart")]
	context.set_size(size.width as f32, size.height as f32);
}

struct Switch {
	control: Retained<UISwitch>,
}

impl NativeComponent for Switch {
	fn view(&self) -> &UIView {
		return &self.control;
	}

	fn set_prop(&mut self, _name: &str, value: Option<&JsonValue>) {
		let look = value
			.and_then(|look| return SwitchLook::deserialize(look).ok())
			.unwrap_or_default();

		self.control.setOnTintColor(color(&look.tint).as_deref());
		self.control
			.setAccessibilityLabel(Some(&NSString::from_str(&look.label)), self.control.mtm());

		// The person moved it there already, mostly.
		if self.control.isOn() != look.is_on {
			self.control.setOn_animated(look.is_on, self.control.window().is_some());
		}
	}
}

pub fn switch_factory() -> ComponentFactory {
	return Rc::new(|context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");
		let control = UISwitch::new(main_thread);
		let told = objc2::rc::Weak::from_retained(&control);
		let emitter = context.clone();

		listen(&control, main_thread, move || {
			if let Some(control) = told.load() {
				emitter.emit("change", json!({ "isOn": control.isOn() }));
			}
		});
		tell_size(&context, &control);

		return Box::new(Switch { control });
	});
}

struct Stepper {
	control: Retained<UIStepper>,
}

impl NativeComponent for Stepper {
	fn view(&self) -> &UIView {
		return &self.control;
	}

	fn set_prop(&mut self, _name: &str, value: Option<&JsonValue>) {
		let look = value
			.and_then(|look| return StepperLook::deserialize(look).ok())
			.unwrap_or_default();

		self.control.setMinimumValue(look.minimum);
		self.control.setMaximumValue(look.maximum);
		self.control.setStepValue(look.step);
		self.control.setValue(look.value);
		self.control
			.setAccessibilityLabel(Some(&NSString::from_str(&look.label)), self.control.mtm());
	}
}

pub fn stepper_factory() -> ComponentFactory {
	return Rc::new(|context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");
		let control = UIStepper::new(main_thread);
		let told = objc2::rc::Weak::from_retained(&control);
		let emitter = context.clone();

		listen(&control, main_thread, move || {
			if let Some(control) = told.load() {
				emitter.emit("change", json!({ "value": control.value() }));
			}
		});
		tell_size(&context, &control);

		return Box::new(Stepper { control });
	});
}
