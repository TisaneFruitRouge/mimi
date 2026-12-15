import XCTest

/// Walks through the demo (sample data on the phone, no computer needed), taking a
/// screenshot of each panel. Needs nothing set up, so it's also how the App Store
/// screenshots are made: `xcodebuild -scheme Walkthrough
/// -only-testing:MimiUITests/DemoWalkthroughTests test`, then export the attachments.
final class DemoWalkthroughTests: XCTestCase {
    @MainActor
    func testDemo() throws {
        let app = XCUIApplication()
        app.launch()

        let demo = app.buttons["Try the demo"]
        XCTAssertTrue(demo.waitForExistence(timeout: 10))
        shot(app, "1-welcome")
        demo.tap()

        let chat = app.staticTexts["Reply to Priya about the slides"]
        XCTAssertTrue(chat.waitForExistence(timeout: 10))
        shot(app, "2-chats")
        chat.tap()
        let approve = app.buttons["Approve"]
        XCTAssertTrue(approve.waitForExistence(timeout: 10))
        sleep(1)
        shot(app, "3-approval")
        approve.tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'nothing was really sent'")).firstMatch.waitForExistence(timeout: 10))

        // A scripted reply, streamed like a model's.
        let field = app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("What's on my calendar today?")
        app.buttons["Send"].tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Lunch with Sam'")).firstMatch.waitForExistence(timeout: 20))
        sleep(2)
        shot(app, "4-reply")
        app.navigationBars.buttons.element(boundBy: 0).tap()

        app.tabBars.buttons["Calendar"].tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Lunch with Sam'")).firstMatch.waitForExistence(timeout: 10))
        sleep(1)
        shot(app, "5-calendar")

        app.tabBars.buttons["Mail"].tap()
        let mail = app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Slides for Thursday'")).firstMatch
        XCTAssertTrue(mail.waitForExistence(timeout: 10))
        sleep(1)
        shot(app, "6-mail")
        mail.tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS 'slides 4 to 7'")).firstMatch.waitForExistence(timeout: 10))
        sleep(1)
        shot(app, "7-email")
        app.navigationBars.buttons.element(boundBy: 0).tap()

        app.tabBars.buttons["People"].tap()
        let sam = app.staticTexts["Sam Rivera"]
        XCTAssertTrue(sam.waitForExistence(timeout: 10))
        shot(app, "8-people")
        sam.tap()
        sleep(2)
        shot(app, "9-person")
        app.navigationBars.buttons.element(boundBy: 0).tap()

        app.tabBars.buttons["Settings"].tap()
        let leave = app.buttons["Leave the demo"]
        XCTAssertTrue(leave.waitForExistence(timeout: 10))
        shot(app, "10-settings")
        leave.tap()
        XCTAssertTrue(demo.waitForExistence(timeout: 10))
    }

    @MainActor
    private func shot(_ app: XCUIApplication, _ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
