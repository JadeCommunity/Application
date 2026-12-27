//! The parts of the system of a phone that the application uses and NSH does not have. They are native components, which
//! TSX places in a page as any other element.
//!
//! On any other system the crate is empty, and TSX draws something else in their place.

use nsh_core::prelude::Registry;
use nsh_core::prelude::native_module;

#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod above_keyboard;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod contrast;
#[cfg(target_os = "ios")]
mod edge_reach;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod last_look;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod level_slider;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod list_bar;
#[cfg(target_os = "ios")]
mod page;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod picture;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod system_button;
#[cfg(target_os = "ios")]
#[expect(unsafe_code, reason = "a class of UIKit is made and called through its methods, which Rust cannot check")]
mod value_control;

/// NSH takes a crate only with a module. This one has nothing for TSX to import, because components have names of their own.
#[native_module("jade-phone")]
#[expect(clippy::missing_const_for_fn, reason = "`native_module` refuses a constant function")]
fn native(_registry: &mut Registry) {}

#[cfg(target_os = "ios")]
#[nsh_core::prelude::native_components(ios)]
fn components(components: &nsh_platform_ios::Components) {
	components.register("jade.above-keyboard", above_keyboard::factory());
	components.register("jade.button", system_button::factory());
	components.register("jade.contrast", contrast::factory());
	components.register("jade.edge-reach", edge_reach::factory());
	components.register("jade.last-look", last_look::factory());
	components.register("jade.level-slider", level_slider::factory());
	components.register("jade.list-bar", list_bar::factory());
	components.register("jade.picture", picture::factory());
	components.register("jade.stepper", value_control::stepper_factory());
	components.register("jade.switch", value_control::switch_factory());
}
