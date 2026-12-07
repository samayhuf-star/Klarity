import XCTest

/// Walks Klarity on the simulator and writes PNGs to SHOT_DIR.
/// Fails if the paywall is missing Yearly or Monthly (Guideline 2.1(b)).
final class KlarityUITests: XCTestCase {
  var app: XCUIApplication!
  var shotDir: String = ""
  var prefix: String = ""

  override func setUpWithError() throws {
    continueAfterFailure = false
    let env = ProcessInfo.processInfo.environment
    shotDir = env["SHOT_DIR"] ?? ""
    prefix = env["SHOT_PREFIX"] ?? ""
    if shotDir.isEmpty {
      throw XCTSkip("SHOT_DIR was not set")
    }
    try FileManager.default.createDirectory(atPath: shotDir, withIntermediateDirectories: true)
    app = XCUIApplication(bundleIdentifier: "com.samayhuf.klarity")
    app.launchArguments = ["--uitest-walk"]
    app.launch()
  }

  func el(_ id: String) -> XCUIElement {
    app.descendants(matching: .any)[id]
  }

  func waitId(_ id: String, _ seconds: TimeInterval = 12) -> XCUIElement {
    let e = el(id)
    XCTAssertTrue(e.waitForExistence(timeout: seconds), "missing element \(id)")
    return e
  }

  func waitText(_ text: String, _ seconds: TimeInterval = 12) -> XCUIElement {
    let e = app.staticTexts[text]
    XCTAssertTrue(e.waitForExistence(timeout: seconds), "missing text \(text)")
    return e
  }

  func shot(_ name: String) {
    let data = XCUIScreen.main.screenshot().pngRepresentation
    let file = "\(shotDir)/\(prefix)\(name).png"
    do {
      try data.write(to: URL(fileURLWithPath: file))
    } catch {
      XCTFail("could not write \(file): \(error)")
    }
  }

  func assertPaywallPlans() {
    XCTAssertTrue(
      app.staticTexts["Klarity Pro"].waitForExistence(timeout: 12)
        || el("paywall-screen").waitForExistence(timeout: 1),
      "paywall did not open"
    )
    let yearly = el("paywall-plan-yearly")
    let monthly = el("paywall-plan-monthly")
    XCTAssertTrue(yearly.waitForExistence(timeout: 8), "Yearly plan is not on the paywall")
    XCTAssertTrue(monthly.waitForExistence(timeout: 2), "Monthly plan is not on the paywall")
    XCTAssertTrue(el("paywall-plan-weekly").exists, "Weekly plan is not on the paywall")
    XCTAssertTrue(el("paywall-plan-lifetime").exists, "Lifetime plan is not on the paywall")
    XCTAssertTrue(app.staticTexts["Yearly"].exists, "Yearly label missing")
    XCTAssertTrue(app.staticTexts["Monthly"].exists, "Monthly label missing")
    XCTAssertTrue(el("paywall-close").exists, "paywall close X missing")
    XCTAssertTrue(el("paywall-restore").exists, "Restore purchases missing")
    XCTAssertTrue(el("paywall-terms").exists, "Terms link missing")
    XCTAssertTrue(el("paywall-privacy").exists, "Privacy link missing")
  }

  func testWalk() {
    XCTAssertTrue(app.staticTexts["Welcome to Klarity"].waitForExistence(timeout: 25), "onboarding did not appear")
    shot("01-launch-onboarding")

    let instagram = app.buttons["Instagram"]
    XCTAssertTrue(instagram.waitForExistence(timeout: 5), "Instagram chip missing")
    instagram.tap()
    let cont = el("onboarding-continue")
    XCTAssertTrue(cont.waitForExistence(timeout: 5))
    cont.tap()

    assertPaywallPlans()
    shot("06-paywall")

    el("paywall-close").tap()
    XCTAssertTrue(app.staticTexts["Connect your apps"].waitForExistence(timeout: 10), "setup did not open after closing the paywall")
    shot("07-shortcuts-setup")

    app.buttons["Done"].tap()
    XCTAssertTrue(el("home-screen").waitForExistence(timeout: 10) || app.staticTexts["Today"].waitForExistence(timeout: 10), "Today did not open")
    XCTAssertTrue(app.staticTexts["Open mindfully"].waitForExistence(timeout: 8))
    shot("02-today")

    let openApp = app.buttons["Open Instagram"]
    XCTAssertTrue(openApp.waitForExistence(timeout: 6), "Open Instagram was not on Today, so the pause screen could not be opened")
    openApp.tap()
    XCTAssertTrue(
      app.staticTexts["Breathe in…"].waitForExistence(timeout: 8)
        || app.staticTexts["Breathe out…"].waitForExistence(timeout: 2)
        || app.buttons["Not now"].waitForExistence(timeout: 2),
      "pause / breathe screen did not open"
    )
    shot("08-pause")
    if app.buttons["Not now"].waitForExistence(timeout: 2) {
      app.buttons["Not now"].tap()
    }
    if app.buttons["Just close this"].waitForExistence(timeout: 6) {
      app.buttons["Just close this"].tap()
    }
    if app.buttons["Back to Klarity"].waitForExistence(timeout: 6) {
      app.buttons["Back to Klarity"].tap()
    }

    el("tab-apps").tap()
    XCTAssertTrue(app.staticTexts["Instagram"].waitForExistence(timeout: 8), "Apps tab did not show Instagram")
    shot("03-apps")
    if app.buttons["Remove"].waitForExistence(timeout: 3) {
      app.buttons["Remove"].tap()
    }

    el("tab-insights").tap()
    shot("04-insights")

    el("tab-settings").tap()
    XCTAssertTrue(el("settings-pro").waitForExistence(timeout: 8), "See Klarity Pro missing on Settings")
    shot("05-settings")

    // The path given to App Review: Settings > See Klarity Pro
    el("settings-pro").tap()
    assertPaywallPlans()
    shot("06b-paywall-from-settings")
    el("paywall-close").tap()

    app.terminate()
    app.launch()
    XCTAssertTrue(
      app.staticTexts["Today"].waitForExistence(timeout: 15)
        || el("home-screen").waitForExistence(timeout: 1),
      "relaunch did not return to the app (still on onboarding?)"
    )
    XCTAssertFalse(app.staticTexts["Welcome to Klarity"].exists, "relaunch showed onboarding again")
    shot("09-relaunch")
  }
}
