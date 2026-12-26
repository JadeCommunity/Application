//! The bar at the bottom of the list of sessions: the settings, and the search of the system beside them.
//!
//! The view of the component is empty. It finds the page that it stands in, a view controller that NSH made, and gives it
//! a search controller and the items of its toolbar. The system then draws the bar, moves the search over the keyboard and
//! keeps the content clear of both. NSH sets neither of these on a page, so the two do not meet.

use crate::page::page_of;
use nsh_core::JsonValue;
use nsh_platform_ios::ComponentContext;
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
use objc2::runtime::ProtocolObject;
use objc2::sel;
use objc2_foundation::NSArray;
use objc2_foundation::NSObject;
use objc2_foundation::NSObjectProtocol;
use objc2_foundation::NSString;
use objc2_foundation::ns_string;
use objc2_ui_kit::NSObjectUIAccessibility;
use objc2_ui_kit::UIBarButtonItem;
use objc2_ui_kit::UIBarButtonItemStyle;
use objc2_ui_kit::UIImage;
use objc2_ui_kit::UINavigationItemSearchBarPlacement;
use objc2_ui_kit::UIResponder;
use objc2_ui_kit::UISearchController;
use objc2_ui_kit::UISearchResultsUpdating;
use objc2_ui_kit::UIView;
use objc2_ui_kit::UIViewController;
use serde_json::json;
use std::cell::Cell;
use std::cell::RefCell;
use std::collections::VecDeque;
use std::rc::Rc;

struct AnchorState {
	context: ComponentContext,
	search: Retained<UISearchController>,

	/// The button of the settings. It needs the anchor as its target, so it comes after it.
	settings: RefCell<Option<Retained<UIBarButtonItem>>>,

	/// Whether the page has them. Another list has the search alone.
	has_settings: Cell<bool>,

	/// The text of the search, so that one that comes from TSX is not told back.
	text: RefCell<String>,

	/// The texts that TSX heard of and did not give back yet. It gives back each one, and the person can be some keys further
	/// by then, so none of them goes into the field again.
	told: RefCell<VecDeque<String>>,

	/// The page that has the bar.
	page: RefCell<Option<Weak<UIViewController>>>,
}

define_class!(
	// SAFETY: UIView has no rule for subclasses that this one breaks, and it does not implement Drop.
	#[unsafe(super(UIView, UIResponder, NSObject))]
	#[thread_kind = MainThreadOnly]
	#[ivars = AnchorState]
	#[name = "JadeListBarAnchor"]
	struct Anchor;

	unsafe impl NSObjectProtocol for Anchor {}

	impl Anchor {
		/// The page shows, for the first time or again, maybe in another stack: a phone that turns moves it.
		#[unsafe(method(didMoveToWindow))]
		fn did_move_to_window(&self) {
			// SAFETY: the method of the superclass, with its own arguments.
			let () = unsafe { msg_send![super(self), didMoveToWindow] };

			if self.window().is_some() {
				self.attach();
			}
		}

		#[unsafe(method(openSettings:))]
		fn open_settings(&self, _sender: &UIBarButtonItem) {
			self.ivars().context.emit("settings", JsonValue::Null);
		}
	}

	unsafe impl UISearchResultsUpdating for Anchor {
		/// Each key, the button that clears the text and the end of the search come here.
		#[unsafe(method(updateSearchResultsForSearchController:))]
		fn update_search_results(&self, search: &UISearchController) {
			let text = search.searchBar().text().map_or_else(String::new, |text| return text.to_string());

			if *self.ivars().text.borrow() == text {
				return;
			}

			self.ivars().text.borrow_mut().clone_from(&text);
			self.ivars().told.borrow_mut().push_back(text.clone());
			self.ivars().context.emit("search", json!({ "text": text }));
		}
	}
);

impl Anchor {
	fn new(context: ComponentContext, main_thread: MainThreadMarker) -> Retained<Self> {
		let search = UISearchController::initWithSearchResultsController(UISearchController::alloc(main_thread), None);
		// The list under it is what it found.
		search.setObscuresBackgroundDuringPresentation(false);

		let this = Self::alloc(main_thread).set_ivars(AnchorState {
			context,
			search,
			settings: RefCell::default(),
			has_settings: Cell::new(false),
			text: RefCell::default(),
			told: RefCell::default(),
			page: RefCell::default(),
		});
		// SAFETY: the initializer that UIView inherits.
		let this: Retained<Self> = unsafe { msg_send![super(this), init] };

		// SAFETY: `openSettings:` is a method of the target, and takes the sender. The button does not outlive the target,
		// which owns it.
		let settings = unsafe {
			UIBarButtonItem::initWithImage_style_target_action(
				UIBarButtonItem::alloc(main_thread),
				UIImage::systemImageNamed(ns_string!("gearshape")).as_deref(),
				UIBarButtonItemStyle::Plain,
				Some(&this),
				Some(sel!(openSettings:)),
			)
		};

		*this.ivars().settings.borrow_mut() = Some(settings);
		this.ivars()
			.search
			.setSearchResultsUpdater(Some(ProtocolObject::from_ref(&*this)));

		return this;
	}

	/// Gives the page around the view its bar. It changes nothing on one that has it.
	fn attach(&self) {
		let Some(page) = page_of(self) else { return };
		let ivars = self.ivars();
		let item = page.navigationItem();

		if item.searchController().as_deref() != Some(&*ivars.search) {
			item.setSearchController(Some(&ivars.search));
			// Without it, what the search finds opens under the search.
			page.setDefinesPresentationContext(true);
		}

		let settings = ivars
			.settings
			.borrow()
			.as_deref()
			.filter(|_| return ivars.has_settings.get())
			.map(Message::retain);

		// Before iOS 26 the search stays under the title, and the bar has the settings alone.
		let search = item.respondsToSelector(sel!(searchBarPlacementBarButtonItem)).then(|| {
			item.setPreferredSearchBarPlacement(UINavigationItemSearchBarPlacement::Integrated);

			return item.searchBarPlacementBarButtonItem();
		});

		// The system parts what it draws on one glass where a space of a fixed width stands, also one of none.
		let space = UIBarButtonItem::fixedSpaceItemOfWidth(0.0, self.mtm());
		let items: Vec<_> = settings
			.into_iter()
			.flat_map(|settings| return [settings, space.clone()])
			.chain(search)
			.collect();
		page.setToolbarItems_animated(Some(&NSArray::from_retained_slice(&items)), false);

		if let Some(stack) = page.navigationController() {
			stack.setToolbarHidden_animated(false, false);
		}

		*ivars.page.borrow_mut() = Some(Weak::from_retained(&page));
	}

	/// Takes the bar from its page, when the element goes.
	fn detach(&self) {
		let Some(page) = self.ivars().page.borrow_mut().take().and_then(|page| return page.load()) else { return };

		page.navigationItem().setSearchController(None);
		page.setToolbarItems_animated(None, false);

		if let Some(stack) = page.navigationController() {
			stack.setToolbarHidden_animated(true, false);
		}
	}

	/// TSX changed the text, such as when what opens is not among what the search found.
	fn set_text(&self, text: &str) {
		let ivars = self.ivars();
		let mut told = ivars.told.borrow_mut();

		// TSX can leave out those before it.
		if let Some(place) = told.iter().position(|told| return told == text) {
			told.drain(..=place);

			return;
		}

		told.clear();
		drop(told);

		if *ivars.text.borrow() == text {
			return;
		}

		ivars.text.borrow_mut().replace_range(.., text);
		ivars.search.searchBar().setText(Some(&NSString::from_str(text)));

		if text.is_empty() {
			ivars.search.setActive(false);
		}
	}
}

struct ListBar {
	anchor: Retained<Anchor>,
}

impl NativeComponent for ListBar {
	fn view(&self) -> &UIView {
		return &self.anchor;
	}

	fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
		let text = value.and_then(JsonValue::as_str).unwrap_or_default();
		let ivars = self.anchor.ivars();

		match name {
			"search" => self.anchor.set_text(text),
			"placeholder" => ivars.search.searchBar().setPlaceholder(Some(&NSString::from_str(text))),
			"settingsLabel" => {
				ivars.has_settings.set(value.is_some());

				if let Some(settings) = &*ivars.settings.borrow() {
					settings.setAccessibilityLabel(Some(&NSString::from_str(text)), self.anchor.mtm());
				}
			}
			_ => {}
		}
	}
}

impl Drop for ListBar {
	fn drop(&mut self) {
		self.anchor.detach();
	}
}

pub fn factory() -> ComponentFactory {
	return Rc::new(|context| {
		let main_thread = MainThreadMarker::new().expect("NSH makes components on the main thread");

		return Box::new(ListBar { anchor: Anchor::new(context, main_thread) });
	});
}
