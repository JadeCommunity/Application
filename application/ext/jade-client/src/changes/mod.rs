//! What plugins show of the sessions: their views, the marks on the sessions in the list, and what changed on the disk
//! where a session works (D-0175).

pub use self::changes_reading::ChangesReading;
pub use self::views_reading::ViewsReading;

mod changes_reading;
mod views_reading;

#[cfg(test)]
mod tests;
