import XCTest

/// Reads what iOS tells VoiceOver of the answers to a request, in application/test/sessions/levels.tsx. NSH can draw a view
/// and keep it from screen readers, which no test without a simulator sees.
final class Reader: XCTestCase {
	private let application = XCUIApplication(bundleIdentifier: "com.longbridge.nsh.host")

	private let permission = ["Allow", "Always allow", "Reject"]
	private let command = "packages/components --coverage"

	override func setUp() {
		continueAfterFailure = true
		application.launchArguments = ["--dev-server", ProcessInfo.processInfo.environment["JADE_DEVELOPMENT_SERVER"] ?? ""]
		application.launch()
	}

	func testPermissionOverTheComposer() {
		open("T-0186 A permission shows what it approves")
		expectButtons(permission)
		expectText(command)
	}

	func testQuestionOverTheComposer() {
		open("T-0169 Images in the composer and the conversation")
		expectButtons(["Keep it open", "Close it", "Float it over the conversation"])
		expect(application.textViews["Another answer"], "the field for another answer")
	}

	func testPermissionInTheSheet() {
		open("Round 6 of Jade")
		open("Show the panel")
		open("Sessions")
		expectButtons(permission)
		expectText(command)
	}

	/// Presses the first button with that in its label, which begins with its icon, a character of a font.
	private func open(_ label: String) {
		let button = application.buttons.matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch

		if expect(button, label) { button.tap() }
	}

	/// An answer can have an icon, and a sentence of its own.
	private func expectButtons(_ labels: [String]) {
		for label in labels {
			let format = "label == %@ OR label ENDSWITH %@ OR label BEGINSWITH %@"
			let predicate = NSPredicate(format: format, label, " " + label, label + " ")

			expect(application.buttons.matching(predicate).firstMatch, "the answer \(label)")
		}
	}

	private func expectText(_ text: String) {
		let predicate = NSPredicate(format: "label CONTAINS %@", text)

		expect(application.staticTexts.matching(predicate).firstMatch, "the text \(text)")
	}

	@discardableResult
	private func expect(_ element: XCUIElement, _ name: String) -> Bool {
		let isThere = element.waitForExistence(timeout: 10)

		XCTAssertTrue(isThere, "VoiceOver does not get \(name).")

		return isThere
	}
}
