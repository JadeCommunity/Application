//! Keeps what a dialog shows in sight while the system takes the dialog away.
//!
//! When the application closes a dialog, NSH takes its content out in the same step in which it asks the system to close it,
//! so an empty sheet goes down. A drag of the person closes it first. The component leaves with the content, and puts a
//! picture of what was on the screen in its place. The system still has the views of the last frame then, because the
//! content and the component go in one step.

use crate::page::page_of;
use nsh_core::JsonValue;
use nsh_platform_ios::ComponentFactory;
use nsh_platform_ios::NativeComponent;
use objc2::DefinedClass;
use objc2::MainThreadMarker;
use objc2::MainThreadOnly;
use objc2::define_class;
use objc2::msg_send;
use objc2::rc::Retained;
use objc2::rc::Weak;
use objc2_foundation::NSObject;
use objc2_foundation::NSObjectProtocol;
use objc2_ui_kit::UIResponder;
use objc2_ui_kit::UIView;
use objc2_ui_kit::UIViewController;
use std::cell::RefCell;
use std::rc::Rc;

define_class!(
	// SAFETY: UIView has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = RefCell<Option<Weak<UIViewController>>>]
	#[name = "JadeLastLookAnchor"]
	struct Anchor;

	unsafe impl NSObjectProtocol for Anchor {}

	impl Anchor {
		#[unsafe(method(didMoveToWindow))]
		fn did_move_to_window(&self) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), didMoveToWindow] };

			if self.window().is_some() {
				*self.ivars().borrow_mut() = page_of(self).as_deref().map(Weak::from);
			}
		}
	}
);

impl Anchor {
	fn new(main_thread: MainThreadMarker) -> Retained<Self> {
		let this = Self::alloc(main_thread).set_ivars(RefCell::default());

		// SAFETY: the initializer that UIView inherits.
		return unsafe { msg_send![super(this), init] };
	}

	/// Covers the dialog with its last picture, while it goes. After a drag it is gone by now.
	fn leave_picture(&self) {
		let Some(dialog) = self.ivars().borrow().as_ref().and_then(Weak::load) else { return };

		if dialog.presentingViewController().is_none() {
			return;
		}

		let Some(view) = dialog.view() else { return };
		let Some(picture) = view.snapshotViewAfterScreenUpdates(false) else { return };

		view.addSubview(&picture);
	}
}

struct LastLook {
	anchor: Retained<Anchor>,
}

impl NativeComponent for LastLook {
	fn view(&self) -> &UIView {
		return &self.anchor;
	}

	fn set_prop(&mut self, _name: &str, _value: Option<&JsonValue>) {}
}

impl Drop for LastLook {
	fn drop(&mut self) {
		self.anchor.leave_picture();
	}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|_context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");

		return Box::new(LastLook { anchor: Anchor::new(main_thread) });
	});
}
