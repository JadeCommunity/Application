//! The slider of the system for a few levels with names.
//!
//! It has a tick for each level and rests only there. TSX hears each level that the finger passes, and apart from that the
//! one where the finger lets go. Before iOS 26 the slider has no ticks, and goes to the nearest level when the finger does.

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
use objc2::sel;
use objc2_foundation::NSObject;
use objc2_foundation::NSObjectProtocol;
use objc2_foundation::NSString;
use objc2_ui_kit::NSObjectUIAccessibility;
use objc2_ui_kit::UIAccessibilityIdentification;
use objc2_ui_kit::UIControl;
use objc2_ui_kit::UIControlEvents;
use objc2_ui_kit::UIResponder;
use objc2_ui_kit::UISlider;
use objc2_ui_kit::UISliderTrackConfiguration;
use objc2_ui_kit::UIView;
use serde::Deserialize;
use serde_json::json;
use std::cell::Cell;
use std::cell::RefCell;
use std::rc::Rc;

use crate::system_button::color;

/// What the slider shows.
#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Look {
	/// What a screen reader says that it sets.
	label: String,

	/// The name that tests find it by.
	identifier: String,

	/// The names of the levels, in their order.
	levels: Vec<String>,
	level: usize,

	/// The color of the track up to the thumb, as `#rrggbb`.
	tint: String,
}

struct SliderState {
	context: ComponentContext,
	levels: RefCell<Vec<String>>,

	/// The level that TSX heard of last.
	level: Cell<usize>,
}

define_class!(
	// SAFETY: UISlider has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UISlider, UIControl, UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = SliderState]
	#[name = "JadeLevelSlider"]
	struct Slider;

	unsafe impl NSObjectProtocol for Slider {}

	impl Slider {
		/// The finger moved the thumb.
		#[unsafe(method(pass:))]
		fn pass(&self, _sender: &UISlider) {
			let level = self.nearest();

			if self.ivars().level.replace(level) != level {
				self.name_value();
				self.ivars().context.emit("pass", json!({ "level": level }));
			}
		}

		/// The finger let go.
		#[unsafe(method(letGo:))]
		fn let_go(&self, _sender: &UISlider) {
			self.go(self.nearest());
		}

		/// A swipe of VoiceOver. The slider of the system moves by a tenth of its length, which reaches no other level.
		#[unsafe(method(accessibilityIncrement))]
		fn increment(&self) {
			let last = self.ivars().levels.borrow().len().saturating_sub(1);
			self.go((self.nearest() + 1).min(last));
		}

		#[unsafe(method(accessibilityDecrement))]
		fn decrement(&self) {
			self.go(self.nearest().saturating_sub(1));
		}
	}
);

impl Slider {
	fn new(context: ComponentContext, main_thread: MainThreadMarker) -> Retained<Self> {
		let this = Self::alloc(main_thread).set_ivars(SliderState {
			context,
			levels: RefCell::default(),
			level: Cell::new(0),
		});
		// SAFETY: the initializer that UISlider inherits.
		let this: Retained<Self> = unsafe { msg_send![super(this), init] };
		let ends = UIControlEvents::TouchUpInside | UIControlEvents::TouchUpOutside | UIControlEvents::TouchCancel;

		// SAFETY: both are methods of the target that take the sender, and a control does not keep its target alive.
		unsafe {
			this.addTarget_action_forControlEvents(Some(&this), sel!(pass:), UIControlEvents::ValueChanged);
			this.addTarget_action_forControlEvents(Some(&this), sel!(letGo:), ends);
		}

		return this;
	}

	#[expect(
		clippy::cast_possible_truncation,
		clippy::cast_sign_loss,
		reason = "the value is between 0 and the number of the levels, which are a few"
	)]
	fn nearest(&self) -> usize {
		return self.value().round().max(0.0) as usize;
	}

	/// Rests at a level, and tells it as the one that the person took.
	fn go(&self, level: usize) {
		self.rest(level, true);
		self.ivars().context.emit("pick", json!({ "level": level }));
	}

	#[expect(clippy::cast_precision_loss, reason = "the levels are a few")]
	fn rest(&self, level: usize, is_animated: bool) {
		self.ivars().level.set(level);
		self.setValue_animated(level as f32, is_animated);
		self.name_value();
	}

	/// Says the level by its name. The slider of the system says a part of a hundred.
	fn name_value(&self) {
		let levels = self.ivars().levels.borrow();
		let name = levels.get(self.ivars().level.get()).map(|name| return NSString::from_str(name));

		self.setAccessibilityValue(name.as_deref(), self.mtm());
	}

	#[expect(clippy::cast_precision_loss, reason = "the levels are a few")]
	fn show(&self, look: &Look) {
		let has_other_levels = *self.ivars().levels.borrow() != look.levels;

		if has_other_levels {
			let count = look.levels.len();
			self.ivars().levels.borrow_mut().clone_from(&look.levels);
			self.setMinimumValue(0.0);
			self.setMaximumValue(count.saturating_sub(1).max(1) as f32);

			if self.respondsToSelector(sel!(setTrackConfiguration:)) {
				let ticks = isize::try_from(count).unwrap_or(0);
				let configuration = UISliderTrackConfiguration::configurationWithNumberOfTicks(ticks, self.mtm());
				configuration.setAllowsTickValuesOnly(true);
				self.setTrackConfiguration(Some(&configuration));
			}
		}

		self.setMinimumTrackTintColor(color(&look.tint).as_deref());
		self.setAccessibilityLabel(Some(&NSString::from_str(&look.label)), self.mtm());
		self.setAccessibilityIdentifier(Some(&NSString::from_str(&look.identifier)));

		// A change that comes while the finger holds the thumb waits for the end of that.
		if !self.isTracking() {
			self.rest(look.level, !has_other_levels);
		}
	}
}

struct LevelSlider {
	slider: Retained<Slider>,
}

impl NativeComponent for LevelSlider {
	fn view(&self) -> &UIView {
		return &self.slider;
	}

	fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
		if name == "look"
			&& let Some(look) = value.and_then(|look| return Look::deserialize(look).ok())
		{
			self.slider.show(&look);
		}
	}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");

		return Box::new(LevelSlider { slider: Slider::new(context, main_thread) });
	});
}
