import Testing

@testable import FuelCore

// The numbers behind the watch's molecule, protein chain and rest dots. All data is made up.

@Suite struct WatchPiecesTests {
    @Test func aMoleculeCircleGrowsWithItsGramsBetweenTwoLimits() {
        #expect(WatchPieces.atom(grams: 0) == 6.5)
        #expect(WatchPieces.atom(grams: -4) == 6.5)
        #expect(abs(WatchPieces.atom(grams: 16) - 8.2) < 0.001)
        #expect(WatchPieces.atom(grams: 400) == 12)
    }

    @Test(arguments: [
        // left, target, beads, filled
        (190.0, 190.0, 19, 0), (40, 190, 19, 15), (0, 190, 19, 19), (-25, 190, 19, 19), (160, 195, 19, 3),
        (200, 190, 19, 0), (0, 0, 0, 0), (0, 9, 0, 0),
    ])
    func theProteinChainHasABeadPerTenGrams(left: Double, target: Double, count: Int, filled: Int) {
        let beads = WatchPieces.beads(left: left, target: target)
        #expect(beads.count == count && beads.filled == filled)
    }

    @Test func thirtyGramsEatenIsThreeBeadsWhateverTheSumRoundsTo() {
        #expect(WatchPieces.beads(left: 160.0000001, target: 190).filled == 3)
    }

    @Test(arguments: [(1.0, 0), (0.9, 0), (0.85, 1), (0.5, 3), (0.1, 6), (0.0, 7), (-0.5, 7), (1.5, 0)])
    func theRestDotsFillAsTheRestRuns(left: Double, filled: Int) {
        #expect(WatchPieces.restDotsFilled(left: left) == filled)
    }
}
