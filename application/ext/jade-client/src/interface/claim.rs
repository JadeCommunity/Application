use std::sync::atomic::AtomicBool;
use std::sync::atomic::Ordering;

/// Whether an engine of this process holds the host.
static CLAIMED: AtomicBool = AtomicBool::new(false);

/// The right of one engine to use the host (D-0112).
///
/// The engine of the application takes it when it starts and holds it until it ends, which is the end of the process. A
/// test opens one application after another in one process, so the claim goes back when its engine ends.
#[derive(Debug)]
pub struct Claim(());

impl Claim {
	/// Takes the claim, or gives `None` while an engine holds it.
	pub fn take() -> Option<Self> {
		return (!CLAIMED.swap(true, Ordering::AcqRel)).then_some(Self(()));
	}
}

impl Drop for Claim {
	fn drop(&mut self) {
		CLAIMED.store(false, Ordering::Release);
	}
}

#[cfg(test)]
mod tests {
	use super::Claim;

	#[test]
	fn a_claim_refuses_the_next_one_until_it_is_dropped() {
		let claim = Claim::take();

		assert!(claim.is_some());
		assert!(Claim::take().is_none());

		drop(claim);

		assert!(Claim::take().is_some());
	}
}
