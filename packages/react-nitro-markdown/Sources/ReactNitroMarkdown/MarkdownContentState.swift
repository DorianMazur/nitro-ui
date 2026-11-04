internal import Combine

final class MarkdownContentState: ObservableObject {
  @Published var blocks: [String] = []
  @Published var selectable = true
  @Published var animateReveal = false
}
