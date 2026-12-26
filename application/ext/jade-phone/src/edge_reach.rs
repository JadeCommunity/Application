//! Lets the soft edge under a bar of ours begin before the bar does.
//!
//! The system fades what scrolls under a bar from where the labels, the images and the glass in the bar begin. Words at the
//! top of a high piece of glass then have the whole of a picture behind them. An empty label over the bar is one more of
//! those, so the picture is faded by the time that it is behind the words.

use nsh_core::JsonValue;
use nsh_platform_ios::ComponentFactory;
use nsh_platform_ios::NativeComponent;
use objc2::MainThreadMarker;
use objc2::rc::Retained;
use objc2_foundation::ns_string;
use objc2_ui_kit::UILabel;
use objc2_ui_kit::UIView;
use std::rc::Rc;

struct EdgeReach {
	label: Retained<UILabel>,
}

impl NativeComponent for EdgeReach {
	fn view(&self) -> &UIView {
		return &self.label;
	}

	fn set_prop(&mut self, _name: &str, _value: Option<&JsonValue>) {}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|_context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");
		let label = UILabel::new(main_thread);

		// The system leaves out a label without a text.
		label.setText(Some(ns_string!(" ")));

		return Box::new(EdgeReach { label });
	});
}
