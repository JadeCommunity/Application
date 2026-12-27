//! A button of the system, and the menu that it opens.
//!
//! TSX says what the button shows as one value, so that it never shows a part of the one before. The button measures itself,
//! and its frame has room for a finger around what it draws.

use nsh_core::JsonValue;
use nsh_platform_ios::ComponentContext;
use nsh_platform_ios::ComponentFactory;
use nsh_platform_ios::NativeComponent;
use objc2::ClassType;
use objc2::MainThreadMarker;
use objc2::rc::Retained;
use objc2::sel;
use objc2_core_foundation::CGRect;
use objc2_core_foundation::CGSize;
use objc2_foundation::NSArray;
use objc2_foundation::NSAttributedString;
use objc2_foundation::NSDictionary;
use objc2_foundation::NSMutableAttributedString;
use objc2_foundation::NSString;
use objc2_ui_kit::NSDirectionalEdgeInsets;
use objc2_ui_kit::NSFontAttributeName;
use objc2_ui_kit::NSForegroundColorAttributeName;
use objc2_ui_kit::NSLineBreakMode;
use objc2_ui_kit::NSObjectUIAccessibility;
use objc2_ui_kit::UIAccessibilityIdentification;
use objc2_ui_kit::UIAction;
use objc2_ui_kit::UIButton;
use objc2_ui_kit::UIButtonConfiguration;
use objc2_ui_kit::UIButtonConfigurationCornerStyle;
use objc2_ui_kit::UIColor;
use objc2_ui_kit::UIFont;
use objc2_ui_kit::UIFontTextStyleSubheadline;
use objc2_ui_kit::UIImage;
use objc2_ui_kit::UIImageRenderingMode;
use objc2_ui_kit::UIImageSymbolConfiguration;
use objc2_ui_kit::UIImageSymbolWeight;
use objc2_ui_kit::UIMenu;
use objc2_ui_kit::UIMenuElement;
use objc2_ui_kit::UIMenuElementAttributes;
use objc2_ui_kit::UIMenuElementState;
use objc2_ui_kit::UIMenuOptions;
use objc2_ui_kit::UIView;
use serde::Deserialize;
use serde_json::json;
use std::cell::Cell;
use std::ptr::NonNull;
use std::rc::Rc;

/// The least height and width of a button for a finger, in points, as Apple says.
const TOUCH: f64 = 44.0;

/// What a button keeps free around what it draws, in points, so that a small one has that room too.
const MARGIN: f64 = 4.0;

/// The space at both ends of a text, and beside a symbol, in points.
const TEXT_SPACE: f64 = 14.0;
const SYMBOL_SPACE: f64 = 5.0;

const SYMBOL_SIZE: f64 = 16.0;

/// Whether a press on a button does something.
#[derive(Default, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
enum State {
	#[default]
	Ready,

	/// What it does is on its way.
	Busy,
	Disabled,
}

/// What a button shows. Colors are those of the theme, as `#rrggbb` or `#rrggbbaa`.
#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Look {
	/// What a screen reader says.
	label: String,

	/// The name that tests find it by.
	identifier: String,

	/// The name of a symbol of Apple.
	symbol: Option<String>,
	title: Option<String>,

	/// A second text after the title, in a quieter tone.
	detail: Option<String>,

	foreground: String,
	quiet: String,
	background: Option<String>,

	/// Stands on glass of the system, where it has that, and not on a color.
	is_glass: bool,

	/// Shows the symbol alone. The size that it tells stays that of the whole button, so that TSX knows both forms.
	is_brief: bool,

	state: State,
}

/// An item of a menu, as the `MenuButton` of NSH takes it, or those under one.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Item {
	id: String,
	label: String,
	subtitle: Option<String>,

	/// The name of a symbol of Apple.
	icon: Option<String>,

	checked: Option<bool>,
	disabled: bool,
	destructive: bool,

	/// With any, it is a menu of its own, or with `inline` a group between lines.
	items: Vec<Self>,
	inline: bool,
}

/// A size as NSH takes it: whole points, so that no text is cut, and enough of them for a finger.
#[expect(clippy::cast_possible_truncation, reason = "a size on a screen is far below what this type holds")]
const fn narrow(points: f64) -> f32 {
	return points.ceil().max(TOUCH) as f32;
}

/// A color of the theme, as `#rrggbb` or `#rrggbbaa`.
pub fn color(text: &str) -> Option<Retained<UIColor>> {
	let digits = text.strip_prefix('#')?;
	let part = |index: usize| {
		return digits
			.get(2 * index..2 * index + 2)
			.and_then(|pair| return u8::from_str_radix(pair, 16).ok())
			.map(|value| return f64::from(value) / 255.0);
	};

	return Some(UIColor::colorWithRed_green_blue_alpha(part(0)?, part(1)?, part(2)?, part(3).unwrap_or(1.0)));
}

fn symbol(name: Option<&String>) -> Option<Retained<UIImage>> {
	return name.and_then(|name| return UIImage::systemImageNamed(&NSString::from_str(name)));
}

/// The symbol of a button in the color of its look. With more contrast the system darkens the color that it gives a symbol by
/// itself, and a white one on black would get gray. One that is off keeps the look of the system for that.
fn sign(look: &Look) -> Option<Retained<UIImage>> {
	let image = symbol(look.symbol.as_ref())?;

	if look.state == State::Disabled {
		return Some(image);
	}

	return match color(&look.foreground) {
		Some(tone) => Some(image.imageWithTintColor_renderingMode(&tone, UIImageRenderingMode::AlwaysOriginal)),
		None => Some(image),
	};
}

/// The title and what follows it, each in its tone, in the font of the system for a control. It grows with the text size of
/// the person.
fn write(look: &Look) -> Option<Retained<NSAttributedString>> {
	let title = look.title.as_deref()?;
	let text = NSMutableAttributedString::new();
	// SAFETY: a constant of UIKit, which never changes.
	let font = UIFont::preferredFontForTextStyle(unsafe { UIFontTextStyleSubheadline });

	let add = |words: &str, tone: &str| {
		let Some(tone) = color(tone) else { return };
		// SAFETY: constants of UIKit, with a value of the class that each one takes.
		let part = unsafe {
			let attributes = NSDictionary::from_slices(
				&[NSFontAttributeName, NSForegroundColorAttributeName],
				&[font.as_ref(), tone.as_ref()],
			);

			NSAttributedString::new_with_attributes(&NSString::from_str(words), &attributes)
		};

		text.appendAttributedString(&part);
	};

	add(title, &look.foreground);

	if let Some(detail) = &look.detail {
		add(&format!(" {detail}"), &look.quiet);
	}

	return Some(Retained::into_super(text));
}

/// Whether the system has buttons of glass, which iOS 26 brought.
fn has_glass() -> bool {
	return UIButtonConfiguration::class()
		.class_method(sel!(glassButtonConfiguration))
		.is_some();
}

fn configure(look: &Look, main_thread: MainThreadMarker) -> Retained<UIButtonConfiguration> {
	let configuration = if look.is_glass && has_glass() {
		UIButtonConfiguration::glassButtonConfiguration(main_thread)
	} else if look.background.is_some() {
		UIButtonConfiguration::filledButtonConfiguration(main_thread)
	} else {
		UIButtonConfiguration::plainButtonConfiguration(main_thread)
	};

	let has_text = look.title.is_some() && !look.is_brief;
	let side = if has_text { TEXT_SPACE + MARGIN } else { MARGIN };
	let insets = |vertical: f64, horizontal: f64| {
		return NSDirectionalEdgeInsets { top: vertical, leading: horizontal, bottom: vertical, trailing: horizontal };
	};

	configuration.setAttributedTitle(has_text.then(|| return write(look)).flatten().as_deref());
	// What follows a title is short and tells more than the middle of a long one, such as the effort of a model.
	configuration.setTitleLineBreakMode(if look.detail.is_some() {
		NSLineBreakMode::ByTruncatingMiddle
	} else {
		NSLineBreakMode::ByTruncatingTail
	});
	configuration.setImage(sign(look).as_deref());
	configuration.setPreferredSymbolConfigurationForImage(Some(
		&UIImageSymbolConfiguration::configurationWithPointSize_weight(SYMBOL_SIZE, UIImageSymbolWeight::Medium),
	));
	configuration.setImagePadding(SYMBOL_SPACE);
	configuration.setContentInsets(insets(MARGIN, side));
	configuration.setBaseForegroundColor(color(&look.foreground).as_deref());

	if !look.is_glass || !has_glass() {
		configuration.setBaseBackgroundColor(look.background.as_deref().and_then(color).as_deref());
	}

	configuration.setCornerStyle(UIButtonConfigurationCornerStyle::Capsule);
	configuration.background().setBackgroundInsets(insets(MARGIN, MARGIN));
	configuration.setShowsActivityIndicator(look.state == State::Busy);

	return configuration;
}

/// The items as those of the system. Each says its identifier when the person takes it.
fn build_menu(root: &Item, context: &ComponentContext, main_thread: MainThreadMarker) -> Retained<UIMenu> {
	let children: Vec<Retained<UIMenuElement>> = root
		.items
		.iter()
		.map(|item| {
			if !item.items.is_empty() {
				return Retained::into_super(build_menu(item, context, main_thread));
			}

			let id = item.id.clone();
			let context = context.clone();
			let take = block2::RcBlock::new(move |_action: NonNull<UIAction>| {
				context.emit("select", json!({ "id": id }));
			});
			// SAFETY: the block takes the action, and the menu keeps it for as long as it needs it.
			let action = unsafe {
				UIAction::actionWithTitle_image_identifier_handler(
					&NSString::from_str(&item.label),
					symbol(item.icon.as_ref()).as_deref(),
					None,
					block2::RcBlock::as_ptr(&take),
					main_thread,
				)
			};

			let mut attributes = UIMenuElementAttributes::empty();
			attributes.set(UIMenuElementAttributes::Disabled, item.disabled);
			attributes.set(UIMenuElementAttributes::Destructive, item.destructive);
			action.setAttributes(attributes);
			action.setState(if item.checked == Some(true) { UIMenuElementState::On } else { UIMenuElementState::Off });
			action.setSubtitle(item.subtitle.as_deref().map(NSString::from_str).as_deref());

			return Retained::into_super(action);
		})
		.collect();

	let options = if root.inline { UIMenuOptions::DisplayInline } else { UIMenuOptions::empty() };

	return UIMenu::menuWithTitle_image_identifier_options_children(
		&NSString::from_str(&root.label),
		symbol(root.icon.as_ref()).as_deref(),
		None,
		options,
		&NSArray::from_retained_slice(&children),
		main_thread,
	);
}

struct SystemButton {
	context: ComponentContext,
	button: Retained<UIButton>,
	main_thread: MainThreadMarker,

	/// Whether the symbol stood alone until now.
	was_brief: Cell<bool>,
}

impl SystemButton {
	fn new(context: ComponentContext, main_thread: MainThreadMarker) -> Self {
		let told = context.clone();
		let press = block2::RcBlock::new(move |_action: NonNull<UIAction>| {
			told.emit("press", JsonValue::Null);
		});
		// SAFETY: the block takes the action, and the button keeps it for as long as it needs it.
		let action = unsafe { UIAction::actionWithHandler(block2::RcBlock::as_ptr(&press), main_thread) };
		let button = UIButton::buttonWithConfiguration_primaryAction(
			&UIButtonConfiguration::plainButtonConfiguration(main_thread),
			Some(&action),
		);

		return Self { context, button, main_thread, was_brief: Cell::new(false) };
	}

	/// Puts the words where they are in a button of `width`, so that they do not fly there as it gets wider.
	fn place_words(&self, width: f64) {
		let button = self.button.clone();
		let place = block2::RcBlock::new(move || {
			let frame = button.frame();
			let size = CGSize { width, height: frame.size.height };

			button.setFrame(CGRect { origin: frame.origin, size });
			button.layoutIfNeeded();

			let words = button.titleLabel();
			let place = words.as_ref().map(|words| return words.frame());

			button.setFrame(frame);
			button.layoutIfNeeded();

			if let (Some(words), Some(place)) = (words, place) {
				words.setFrame(place);
			}
		});

		UIView::performWithoutAnimation(&place, self.main_thread);
	}

	fn show(&self, look: &mut Look) {
		let is_brief = std::mem::take(&mut look.is_brief);
		let was_brief = self.was_brief.replace(is_brief);

		self.button.setConfiguration(Some(&configure(look, self.main_thread)));

		let size = self.button.intrinsicContentSize();
		self.context.set_size(narrow(size.width), narrow(size.height));
		self.context.emit("measure", json!({ "width": narrow(size.width) }));

		if is_brief {
			look.is_brief = true;
			self.button.setConfiguration(Some(&configure(look, self.main_thread)));
		} else if was_brief {
			self.place_words(size.width);
		}

		// The words that come wait at their place until the button is as wide. Glass swells past its bounds under a finger.
		self.button.setClipsToBounds(!look.is_glass);
		self.button.setEnabled(look.state == State::Ready);
		self.button
			.setAccessibilityLabel(Some(&NSString::from_str(&look.label)), self.main_thread);
		self.button
			.setAccessibilityIdentifier(Some(&NSString::from_str(&look.identifier)));
	}
}

impl NativeComponent for SystemButton {
	fn view(&self) -> &UIView {
		return &self.button;
	}

	fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
		match name {
			"look" => {
				self.show(&mut value.and_then(|look| return Look::deserialize(look).ok()).unwrap_or_default());
			}
			"menu" => {
				let items = value
					.and_then(|items| return Vec::<Item>::deserialize(items).ok())
					.unwrap_or_default();
				let root = Item { items, ..Item::default() };
				let menu = (!root.items.is_empty()).then(|| return build_menu(&root, &self.context, self.main_thread));

				self.button.setShowsMenuAsPrimaryAction(menu.is_some());
				self.button.setMenu(menu.as_deref());
			}
			_ => {}
		}
	}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");

		return Box::new(SystemButton::new(context, main_thread));
	});
}
