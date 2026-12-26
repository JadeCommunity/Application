//! The page of NSH that a native component stands in.

use objc2::rc::Retained;
use objc2_ui_kit::UIView;
use objc2_ui_kit::UIViewController;

/// The nearest view controller around a view, which NSH made for its page.
pub fn page_of(view: &UIView) -> Option<Retained<UIViewController>> {
	let mut next = view.nextResponder();

	while let Some(responder) = next {
		match responder.downcast::<UIViewController>() {
			Ok(page) => return Some(page),
			Err(responder) => next = responder.nextResponder(),
		}
	}

	return None;
}
