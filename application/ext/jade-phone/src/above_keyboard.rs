//! Keeps what stands at the bottom of a page on top of the keyboard, also while a finger drags the keyboard down.
//!
//! NSH makes room for the keyboard when the system says where it goes, which is not before a finger lets go of it. The
//! layout guide of the keyboard follows each frame. A probe of ours ends at that guide, so the system lays it out whenever the
//! keyboard moves, inside of the same animation. The view around the component then goes along with it.
//!
//! It goes up with the origin of its bounds, as NSH moves a page to keep an input in sight, and down with the finger with a
//! transform. NSH looks at the first one alone. While the finger is down it still counts with the whole keyboard, and would
//! move the page if it saw the input go under that.
//!
//! The end of the transcript goes with it. NSH makes the room for that a moment later, so the scroll view is already there.

use crate::page::page_of;
use block2::StackBlock;
use nsh_core::JsonValue;
use nsh_platform_ios::ComponentFactory;
use nsh_platform_ios::NativeComponent;
use objc2::DefinedClass;
use objc2::MainThreadMarker;
use objc2::MainThreadOnly;
use objc2::Message;
use objc2::define_class;
use objc2::msg_send;
use objc2::rc::Retained;
use objc2::rc::Weak;
use objc2::sel;
use objc2_core_foundation::CGAffineTransform;
use objc2_foundation::NSArray;
use objc2_foundation::NSNotification;
use objc2_foundation::NSNotificationCenter;
use objc2_foundation::NSObject;
use objc2_foundation::NSObjectProtocol;
use objc2_ui_kit::NSLayoutConstraint;
use objc2_ui_kit::UIAccessibilityPrefersCrossFadeTransitions;
use objc2_ui_kit::UIKeyboardWillHideNotification;
use objc2_ui_kit::UIResponder;
use objc2_ui_kit::UIScrollView;
use objc2_ui_kit::UIScrollViewKeyboardDismissMode;
use objc2_ui_kit::UIView;
use std::cell::Cell;
use std::cell::RefCell;
use std::rc::Rc;

/// What the probe and the component share.
#[derive(Default)]
struct Follower {
	/// The view whose content goes up.
	moved: RefCell<Option<Weak<UIView>>>,

	/// How far over the keyboard a finger already takes it along: the height of what stands on it.
	reach: Cell<f64>,

	/// The height of the keyboard that NSH counts with, which changes only as the keyboard begins and ends to move.
	counted: Cell<f64>,

	/// What of the space under the content the keyboard takes, before it pushes that up.
	spare: Cell<f64>,

	/// How far the keyboard pushed the content up since NSH counts with it.
	raised: Cell<f64>,
}

/// How near to its end, in points, a scroll view is at its end. The conversation has the same number.
const END_REACH: f64 = 24.0;

impl Follower {
	/// Moves the content to where the keyboard of `page` is now. `hides` says that the system takes the keyboard away.
	fn follow(&self, page: &UIView, hides: bool) {
		let Some(moved) = self.moved.borrow().as_ref().and_then(Weak::load) else { return };

		let guide = page.keyboardLayoutGuide();

		// Under another page, and until the layout after that one went, the guide has no place. It would say that the keyboard
		// covers all of the page.
		if page.window().is_none() || guide.layoutFrame().size.width <= 0.0 {
			return;
		}

		let spare = self.spare.get();
		let rest = page.bounds().size.height - spare;
		let covered = (rest - guide.layoutFrame().origin.y).max(0.0);
		let counts = self.counted.get() > 0.0;
		let is_animated = UIView::inheritedAnimationDuration(page.mtm()) > 0.0;

		if guide.keyboardDismissPadding().to_bits() != self.reach.get().to_bits() {
			guide.setKeyboardDismissPadding(self.reach.get());
		}

		// A finger that lets go puts the guide at its end at once. The keyboard starts to go there a moment later, and the
		// notification of that comes inside of its animation.
		if covered <= 0.0 && counts && !is_animated && !hides {
			return;
		}

		let raised = if counts { covered.max(self.raised.get()) } else { covered };

		self.raised.set(raised);

		let place = || {
			let mut bounds = moved.bounds();

			if is_animated {
				let has_room_for = if counts { self.counted.get() - spare } else { 0.0 };
				keep_end(page, covered - has_room_for);
			}

			if (bounds.origin.y - raised).abs() > 0.01 {
				bounds.origin.y = raised;
				moved.setBounds(bounds);
			}

			if (moved.transform().ty - (raised - covered)).abs() > 0.01 {
				moved.setTransform(CGAffineTransform { a: 1.0, b: 0.0, c: 0.0, d: 1.0, tx: 0.0, ty: raised - covered });
			}
		};

		// The keyboard then fades in at its place, and what slid there would pass through it. "Reduce Motion" alone leaves the
		// keyboard its way.
		if is_animated && UIAccessibilityPrefersCrossFadeTransitions() {
			UIView::performWithoutAnimation(&StackBlock::new(place), page.mtm());
		} else {
			place();
		}
	}
}

/// Keeps what scrolls in `page` at its end, which NSH is about to move down by `growth` points.
fn keep_end(page: &UIView, growth: f64) {
	let Some(scroll) = find_scroll(page) else { return };

	let mut offset = scroll.contentOffset();
	let insets = scroll.adjustedContentInset();
	let end = scroll.contentSize().height + insets.bottom - scroll.bounds().size.height;
	let next_end = (end + growth).max(-insets.top);
	let is_past_end = offset.y > next_end;
	let is_at_end = offset.y >= end - END_REACH;

	if is_past_end || (growth > 0.0 && is_at_end) {
		offset.y = next_end;
		scroll.setContentOffset(offset);
	}
}

/// The scroll view in `view` with which a finger takes the keyboard along.
fn find_scroll(view: &UIView) -> Option<Retained<UIScrollView>> {
	return view.subviews().iter().find_map(|child| {
		let found = child.downcast_ref::<UIScrollView>();

		return found
			.filter(|scroll| return scroll.keyboardDismissMode() == UIScrollViewKeyboardDismissMode::Interactive)
			.map(Message::retain)
			.or_else(|| return find_scroll(&child));
	});
}

define_class!(
	// SAFETY: UIView has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = Rc<Follower>]
	#[name = "JadeKeyboardProbe"]
	struct Probe;

	unsafe impl NSObjectProtocol for Probe {}

	impl Probe {
		#[unsafe(method(layoutSubviews))]
		fn layout_subviews(&self) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), layoutSubviews] };

			if let Some(page) = self.superview() {
				self.ivars().follow(&page, false);
			}
		}

		#[unsafe(method(keyboardWillHide:))]
		fn keyboard_will_hide(&self, _notification: &NSNotification) {
			if let Some(page) = self.superview() {
				self.ivars().follow(&page, true);
			}
		}
	}
);

impl Probe {
	/// A view without a look, from the top of `page` to its keyboard.
	fn new(follower: Rc<Follower>, page: &UIView, main_thread: MainThreadMarker) -> Retained<Self> {
		let this = Self::alloc(main_thread).set_ivars(follower);
		// SAFETY: the initializer that UIView inherits.
		let this: Retained<Self> = unsafe { msg_send![super(this), init] };

		this.setUserInteractionEnabled(false);
		this.setTranslatesAutoresizingMaskIntoConstraints(false);
		page.addSubview(&this);

		let constraints = [
			this.topAnchor().constraintEqualToAnchor(&page.topAnchor()),
			this.bottomAnchor()
				.constraintEqualToAnchor(&page.keyboardLayoutGuide().topAnchor()),
			this.leadingAnchor().constraintEqualToAnchor(&page.leadingAnchor()),
			this.widthAnchor().constraintEqualToConstant(0.0),
		];
		NSLayoutConstraint::activateConstraints(&NSArray::from_retained_slice(&constraints), main_thread);

		// SAFETY: the method above takes the notification, and the center forgets an observer that is gone.
		unsafe {
			NSNotificationCenter::defaultCenter().addObserver_selector_name_object(
				&this,
				sel!(keyboardWillHide:),
				Some(UIKeyboardWillHideNotification),
				None,
			);
		}

		return this;
	}
}

struct AnchorState {
	follower: Rc<Follower>,
	probe: RefCell<Option<Retained<Probe>>>,
}

define_class!(
	// SAFETY: UIView has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = AnchorState]
	#[name = "JadeAboveKeyboardAnchor"]
	struct Anchor;

	unsafe impl NSObjectProtocol for Anchor {}

	impl Anchor {
		/// The page shows, for the first time or again, maybe with another view controller.
		#[unsafe(method(didMoveToWindow))]
		fn did_move_to_window(&self) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), didMoveToWindow] };

			if self.window().is_some() {
				self.attach();
			}
		}
	}
);

impl Anchor {
	fn new(main_thread: MainThreadMarker) -> Retained<Self> {
		let this =
			Self::alloc(main_thread).set_ivars(AnchorState { follower: Rc::default(), probe: RefCell::default() });

		// SAFETY: the initializer that UIView inherits.
		return unsafe { msg_send![super(this), init] };
	}

	fn attach(&self) {
		let Some(page) = page_of(self).and_then(|page| return page.view()) else { return };
		let ivars = self.ivars();

		// NSH puts the view of a component into one of its own, and that is the child of the view to move.
		let moved = self.superview().and_then(|own| return own.superview());
		*ivars.follower.moved.borrow_mut() = moved.as_ref().map(Weak::from_retained);

		let stands = ivars.probe.borrow().as_ref().and_then(|probe| return probe.superview());

		if stands.as_deref() != Some(&*page) {
			self.detach();
			*ivars.probe.borrow_mut() = Some(Probe::new(ivars.follower.clone(), &page, self.mtm()));
		}

		ivars.follower.follow(&page, false);

		// The keyboard can have gone while another page was over this one.
		if let Some(probe) = ivars.probe.borrow().as_ref() {
			probe.setNeedsLayout();
		}
	}

	fn detach(&self) {
		if let Some(probe) = self.ivars().probe.borrow_mut().take() {
			probe.removeFromSuperview();
		}
	}
}

struct AboveKeyboard {
	anchor: Retained<Anchor>,
}

impl NativeComponent for AboveKeyboard {
	fn view(&self) -> &UIView {
		return &self.anchor;
	}

	fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
		let follower = &self.anchor.ivars().follower;
		let points = value.and_then(JsonValue::as_f64).unwrap_or_default();

		match name {
			"reach" => follower.reach.set(points),
			"counted" => follower.counted.set(points),
			"spare" => follower.spare.set(points),
			_ => return,
		}

		let page = self
			.anchor
			.ivars()
			.probe
			.borrow()
			.as_ref()
			.and_then(|probe| return probe.superview());

		if let Some(page) = page {
			follower.follow(&page, false);
		}
	}
}

impl Drop for AboveKeyboard {
	fn drop(&mut self) {
		self.anchor.detach();
	}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|_context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");

		return Box::new(AboveKeyboard { anchor: Anchor::new(main_thread) });
	});
}
