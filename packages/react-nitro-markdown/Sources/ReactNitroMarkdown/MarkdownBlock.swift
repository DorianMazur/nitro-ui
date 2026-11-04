internal import EnrichedMarkdown
internal import SwiftUI

struct MarkdownBlock: View, Equatable {
  let markdown: String
  let selectable: Bool
  let animateReveal: Bool

  var body: some View {
    EnrichedMarkdownText(markdown)
      .environment(\.markdownSelectable, selectable)
      .markdownInitialReveal(animateReveal)
      .frame(maxWidth: .infinity, alignment: .leading)
      .fixedSize(horizontal: false, vertical: true)
  }
}
