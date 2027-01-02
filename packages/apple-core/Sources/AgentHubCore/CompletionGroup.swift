import Foundation

/// One local snapshot of active work. Only IDs are retained between reads.
public struct CompletionGroup: Sendable {
  private let ids: Set<String>
  public var total: Int { ids.count }
  public private(set) var completed = 0
  public private(set) var failed = 0
  public private(set) var cancelled = 0
  public private(set) var missing = 0
  public var finished: Int { completed + failed + cancelled }
  public var isFinished: Bool { finished == total }

  public init?(runs: [AgentRun]) {
    let active = runs.filter { $0.status == .running || $0.status == .awaiting_hitl }
    let selected = Set(active.map(\.id))
    guard !selected.isEmpty,
          selected.allSatisfy({ !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }),
          runs.filter({ selected.contains($0.id) }).count == selected.count else { return nil }
    ids = selected
  }

  /// Returns true only on the first read that resolves every selected ID.
  /// A missing or ambiguous row cannot provide a confirmed outcome.
  public mutating func update(runs: [AgentRun]) -> Bool {
    guard !isFinished else { return false }
    let rows = Dictionary(grouping: runs, by: \.id)
    completed = 0
    failed = 0
    cancelled = 0
    missing = 0
    for id in ids {
      guard let matches = rows[id], matches.count == 1, let run = matches.first else {
        missing += 1
        continue
      }
      switch run.status {
      case .completed: completed += 1
      case .failed: failed += 1
      case .cancelled: cancelled += 1
      case .running, .awaiting_hitl: break
      }
    }
    return isFinished
  }
}
