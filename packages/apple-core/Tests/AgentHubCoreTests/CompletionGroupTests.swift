import XCTest
@testable import AgentHubCore

final class CompletionGroupTests: XCTestCase {
  private func row(_ id: String, _ status: RunStatus) -> AgentRun {
    let date = Date(timeIntervalSince1970: 0)
    return AgentRun(
      id: id, title: "Test", summary: nil, status: status, provider: .codex,
      displayName: "Fixture", startedAt: date, updatedAt: date, hitlId: nil,
      hitlLabel: nil, hitlDescription: nil, hitlRisk: nil, hitlExpiresAt: nil,
      followUpPrompt: nil, followUpStatus: nil)
  }

  func testRejectsMissingOrAmbiguousMembership() {
    XCTAssertNil(CompletionGroup(runs: []))
    XCTAssertNil(CompletionGroup(runs: [row("done", .completed)]))
    XCTAssertNil(CompletionGroup(runs: [row("  ", .running)]))
    XCTAssertNil(CompletionGroup(runs: [row("a", .running), row("a", .failed)]))
    XCTAssertNil(CompletionGroup(runs: [row("b", .running), row("b", .awaiting_hitl)]))
  }

  func testUnresolvedRowsBlockCompletionAndLaterStartsStayOutside() throws {
    var group = try XCTUnwrap(CompletionGroup(runs: [
      row("a", .running), row("b", .awaiting_hitl), row("c", .running), row("old", .completed)
    ]))
    XCTAssertEqual(group.total, 3)
    XCTAssertFalse(group.update(runs: [row("a", .completed), row("b", .awaiting_hitl)]))
    XCTAssertEqual(group.finished, 1)
    XCTAssertEqual(group.missing, 1)
    XCTAssertFalse(group.update(runs: [
      row("a", .completed), row("b", .cancelled), row("c", .failed), row("c", .completed)
    ]))
    XCTAssertEqual(group.missing, 1)
    XCTAssertEqual(group.finished, 2)
    let final = [row("a", .completed), row("b", .cancelled), row("c", .failed), row("new", .running)]
    XCTAssertTrue(group.update(runs: final))
    XCTAssertFalse(group.update(runs: final))
    XCTAssertFalse(group.update(runs: []))
    XCTAssertEqual(group.completed, 1)
    XCTAssertEqual(group.cancelled, 1)
    XCTAssertEqual(group.failed, 1)
    XCTAssertEqual(group.missing, 0)
    XCTAssertTrue(group.isFinished)
  }
}
