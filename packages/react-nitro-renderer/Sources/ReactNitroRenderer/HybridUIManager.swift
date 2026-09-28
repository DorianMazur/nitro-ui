import Foundation

class HybridUIManager: HybridUIManagerSpec {
  func createView() throws -> any HybridViewSpec { HybridView() }
  func createLabel() throws -> any HybridLabelSpec { HybridLabel() }
  func createImage() throws -> any HybridImageSpec { HybridImage() }
  func createLinearGradient() throws -> any HybridLinearGradientSpec { HybridLinearGradient() }
  func createMaskedView() throws -> any HybridMaskedViewSpec { HybridMaskedView() }
  func createCollectionView() throws -> any HybridCollectionViewSpec { HybridCollectionView() }
}
