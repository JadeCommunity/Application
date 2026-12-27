//! Tells whether the person has the system draw with more contrast, which NSH does not say.
//!
//! The component draws nothing. The system tells every view of a window what the person chose and when that changes, so it
//! has to be in one.

use nsh_core::JsonValue;
use nsh_platform_ios::ComponentContext;
use nsh_platform_ios::ComponentFactory;
use nsh_platform_ios::NativeComponent;
use objc2::DefinedClass;
use objc2::MainThreadMarker;
use objc2::MainThreadOnly;
use objc2::define_class;
use objc2::msg_send;
use objc2::rc::Retained;
use objc2_foundation::NSObject;
use objc2_foundation::NSObjectProtocol;
use objc2_ui_kit::UIAccessibilityDarkerSystemColorsEnabled;
use objc2_ui_kit::UIResponder;
use objc2_ui_kit::UITraitCollection;
use objc2_ui_kit::UIView;
use serde_json::json;
use std::cell::Cell;
use std::rc::Rc;

struct ReaderState {
	context: ComponentContext,

	/// What the application was told last. It draws without more contrast until then.
	told: Cell<bool>,
}

define_class!(
	// SAFETY: UIView has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = ReaderState]
	#[name = "JadeContrastReader"]
	struct Reader;

	unsafe impl NSObjectProtocol for Reader {}

	impl Reader {
		#[unsafe(method(didMoveToWindow))]
		fn did_move_to_window(&self) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), didMoveToWindow] };

			if self.window().is_some() {
				self.tell();
			}
		}

		#[unsafe(method(traitCollectionDidChange:))]
		fn traits_changed(&self, previous: Option<&UITraitCollection>) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), traitCollectionDidChange: previous] };

			self.tell();
		}
	}
);

impl Reader {
	fn new(context: ComponentContext, main_thread: MainThreadMarker) -> Retained<Self> {
		let this = Self::alloc(main_thread).set_ivars(ReaderState { context, told: Cell::new(false) });

		// SAFETY: the initializer that UIView inherits.
		return unsafe { msg_send![super(this), init] };
	}

	fn tell(&self) {
		let is_increased = UIAccessibilityDarkerSystemColorsEnabled();

		if self.ivars().told.replace(is_increased) != is_increased {
			self.ivars().context.emit("change", json!({ "isIncreased": is_increased }));
		}
	}
}

struct Contrast {
	reader: Retained<Reader>,
}

impl NativeComponent for Contrast {
	fn view(&self) -> &UIView {
		return &self.reader;
	}

	fn set_prop(&mut self, _name: &str, _value: Option<&JsonValue>) {}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");

		return Box::new(Contrast { reader: Reader::new(context.clone(), main_thread) });
	});
}
