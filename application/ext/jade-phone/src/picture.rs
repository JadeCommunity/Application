//! Moves a small image into its page and back, as the photos of the system do.
//!
//! NSH tells the system which view a page grows out of, and not where the image of the page is. The whole page would then
//! come out of the small image, with a second image in it. A component over each of both says where they are.

use crate::page::page_of;
use block2::RcBlock;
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
use objc2::runtime::AnyObject;
use objc2::runtime::Bool;
use objc2::sel;
use objc2_core_foundation::CGPoint;
use objc2_core_foundation::CGRect;
use objc2_core_foundation::CGSize;
use objc2_foundation::NSDictionary;
use objc2_foundation::NSKeyValueObservingOptions;
use objc2_foundation::NSObject;
use objc2_foundation::NSObjectNSKeyValueObserverRegistration;
use objc2_foundation::NSObjectProtocol;
use objc2_foundation::NSString;
use objc2_foundation::ns_string;
use objc2_ui_kit::UIResponder;
use objc2_ui_kit::UIScrollView;
use objc2_ui_kit::UIView;
use objc2_ui_kit::UIViewController;
use objc2_ui_kit::UIViewControllerTransition;
use objc2_ui_kit::UIZoomTransitionAlignmentRectContext;
use objc2_ui_kit::UIZoomTransitionInteractionContext;
use objc2_ui_kit::UIZoomTransitionOptions;
use objc2_ui_kit::UIZoomTransitionSourceViewProviderContext;
use std::cell::Cell;
use std::cell::RefCell;
use std::collections::HashMap;
use std::ffi::c_void;
use std::ptr;
use std::ptr::NonNull;
use std::ptr::null_mut;
use std::rc::Rc;

/// How much larger than its page an image is from which on a finger moves it, and no longer the page.
const LARGER: f64 = 1.01;

/// A small image, by the name that its large one has too.
struct Small {
	anchor: Weak<Anchor>,

	/// Whether the image fills its place, and is cut for that. Otherwise all of it stands in its place.
	fills: bool,
}

thread_local! {
	static SMALL: RefCell<HashMap<String, Small>> = RefCell::default();
}

#[derive(Default)]
struct State {
	name: RefCell<String>,
	fills: Cell<bool>,

	/// Whether it is the large image of its page, of several pages the one that shows. NSH tells one property after the other,
	/// and before this one it is neither.
	is_large: Cell<Option<bool>>,

	/// The page that comes and goes with the image.
	page: RefCell<Option<Weak<UIViewController>>>,

	/// Whether the component gives the page its transition now, and hears of its own change.
	is_offering: Cell<bool>,
}

define_class!(
	// SAFETY: UIView has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = State]
	#[name = "JadePictureAnchor"]
	struct Anchor;

	unsafe impl NSObjectProtocol for Anchor {}

	impl Anchor {
		#[unsafe(method(didMoveToWindow))]
		fn did_move_to_window(&self) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), didMoveToWindow] };

			self.attach();
		}

		/// NSH gives the page its own transition whenever something of its header changes.
		#[unsafe(method(observeValueForKeyPath:ofObject:change:context:))]
		fn observe_value(
			&self,
			_path: Option<&NSString>,
			_object: Option<&AnyObject>,
			_change: Option<&NSDictionary>,
			_context: *mut c_void,
		) {
			self.offer();
		}
	}
);

impl Anchor {
	fn new(main_thread: MainThreadMarker) -> Retained<Self> {
		let this = Self::alloc(main_thread).set_ivars(State::default());

		// SAFETY: the initializer that UIView inherits.
		return unsafe { msg_send![super(this), init] };
	}

	fn set(&self, name: &str, value: Option<&JsonValue>) {
		let state = self.ivars();
		let is_true = value.and_then(JsonValue::as_bool).unwrap_or_default();

		match name {
			"name" => {
				self.forget();
				state
					.name
					.replace(value.and_then(JsonValue::as_str).unwrap_or_default().to_owned());
			}
			"fills" => state.fills.set(is_true),
			"isLarge" => state.is_large.set(Some(is_true)),
			_ => return,
		}

		self.attach();
	}

	fn attach(&self) {
		let state = self.ivars();

		let Some(is_large) = state.is_large.get() else { return };

		if !is_large {
			self.detach();

			let small = Small { anchor: Weak::from(self), fills: state.fills.get() };
			SMALL.with_borrow_mut(|all| return all.insert(state.name.borrow().clone(), small));

			return;
		}

		let page = page_of(self);
		let last = state.page.borrow().as_ref().and_then(Weak::load);

		if page.is_none() || page == last {
			return self.offer();
		}

		self.detach();

		// The system has this transition since iOS 18.
		let Some(page) = page.filter(|page| return page.respondsToSelector(sel!(setPreferredTransition:))) else {
			return;
		};

		// SAFETY: the method above takes the change, and `detach` ends it before the component goes.
		unsafe {
			page.addObserver_forKeyPath_options_context(
				self,
				ns_string!("preferredTransition"),
				NSKeyValueObservingOptions::empty(),
				null_mut(),
			);
		}

		*state.page.borrow_mut() = Some(Weak::from_retained(&page));
		self.offer();
	}

	fn detach(&self) {
		let Some(page) = self.ivars().page.take().as_ref().and_then(Weak::load) else { return };

		// SAFETY: `attach` added it, and keeps the page for as long as it is there.
		unsafe { page.removeObserver_forKeyPath(self, ns_string!("preferredTransition")) };
	}

	/// The small image is not the one of its name any more.
	fn forget(&self) {
		let name = self.ivars().name.borrow();

		SMALL.with_borrow_mut(|all| {
			let kept = all.get(&*name).and_then(|small| return small.anchor.load());

			if kept.is_some_and(|kept| return ptr::eq(Retained::as_ptr(&kept), self)) {
				all.remove(&*name);
			}
		});
	}

	/// Lets the page come out of the small image and go back into it.
	fn offer(&self) {
		let state = self.ivars();
		let Some(page) = state.page.borrow().as_ref().and_then(Weak::load) else { return };

		if state.is_offering.replace(true) {
			return;
		}

		let options = UIZoomTransitionOptions::new();
		let large = Weak::from(self);
		let place = RcBlock::new(move |_: NonNull<UIZoomTransitionAlignmentRectContext>| -> CGRect {
			return large.load().map_or(NOWHERE, |large| return large.place());
		});
		let large = Weak::from(self);
		let begins = RcBlock::new(move |context: NonNull<UIZoomTransitionInteractionContext>| -> Bool {
			// SAFETY: the system gives a context that lives as long as the call.
			let would_begin = unsafe { context.as_ref() }.willBegin();

			return Bool::new(would_begin && large.load().is_none_or(|large| return !large.is_larger()));
		});
		let name = state.name.borrow().clone();
		let source = RcBlock::new(move |_: NonNull<UIZoomTransitionSourceViewProviderContext>| -> *mut UIView {
			let small = SMALL.with_borrow(|all| return all.get(&name).and_then(|small| return small.anchor.load()));

			// The system takes a view that is not kept for it.
			return small
				.and_then(|small| return small.image())
				.map_or(null_mut(), Retained::autorelease_return);
		});

		// SAFETY: the blocks take and give what the system says, on the main thread as all of it.
		let transition = unsafe {
			options.setAlignmentRectProvider(Some(&place));
			options.setInteractiveDismissShouldBegin(Some(&begins));

			UIViewControllerTransition::zoomWithOptions_sourceViewProvider(Some(&options), &source)
		};

		page.setPreferredTransition(Some(&transition));
		state.is_offering.set(false);
	}

	/// The view with the image. NSH puts the view of a component into one of its own, and that stands over the image.
	fn image(&self) -> Option<Retained<UIView>> {
		return self.superview().and_then(|own| return own.superview());
	}

	/// Whether two fingers made the image larger than its page.
	fn is_larger(&self) -> bool {
		let mut next = self.superview();

		while let Some(view) = next {
			if let Some(scroll) = view.downcast_ref::<UIScrollView>()
				&& scroll.zoomScale() > LARGER
			{
				return true;
			}

			next = view.superview();
		}

		return false;
	}

	/// The part of the page that lies on the small image: the large one, cut as that is.
	fn place(&self) -> CGRect {
		let state = self.ivars();
		let page = state
			.page
			.borrow()
			.as_ref()
			.and_then(Weak::load)
			.and_then(|page| return page.view());
		let Some(page) = page else { return NOWHERE };

		let large = self.convertRect_toView(self.bounds(), Some(&page));
		let small = SMALL.with_borrow(|all| {
			return all
				.get(&*state.name.borrow())
				.and_then(|small| return Some((small.anchor.load()?.bounds().size, small.fills)));
		});

		return small.map_or(large, |(small, fills)| return fit(large, small, fills));
	}
}

/// What the system takes for no answer.
// SAFETY: a constant of the system.
const NOWHERE: CGRect =
	CGRect { origin: CGPoint { x: f64::INFINITY, y: f64::INFINITY }, size: CGSize { width: 0.0, height: 0.0 } };

/// The rectangle in the middle of `large` with the shape of `small`: inside of it when `small` cuts the image, and around it
/// when all of the image stands in there.
fn fit(large: CGRect, small: CGSize, is_inside: bool) -> CGRect {
	let CGSize { width, height } = large.size;

	if width <= 0.0 || height <= 0.0 || small.width <= 0.0 || small.height <= 0.0 {
		return large;
	}

	let shape = small.width / small.height;
	let is_wider = width / height > shape;
	let size = if is_wider == is_inside {
		CGSize { width: height * shape, height }
	} else {
		CGSize { width, height: width / shape }
	};
	let origin =
		CGPoint { x: large.origin.x + (width - size.width) / 2.0, y: large.origin.y + (height - size.height) / 2.0 };

	return CGRect { origin, size };
}

struct Picture {
	anchor: Retained<Anchor>,
}

impl NativeComponent for Picture {
	fn view(&self) -> &UIView {
		return &self.anchor;
	}

	fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
		self.anchor.set(name, value);
	}
}

impl Drop for Picture {
	fn drop(&mut self) {
		self.anchor.detach();
		self.anchor.forget();
	}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|_context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");
		let anchor = Anchor::new(main_thread);

		// A finger is for the image under it.
		anchor.setUserInteractionEnabled(false);

		return Box::new(Picture { anchor });
	});
}
