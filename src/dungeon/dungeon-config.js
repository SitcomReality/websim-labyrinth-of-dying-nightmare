export const dungeonConfig = {
    // The number of pieces to generate between the start and the final level-transition piece.
    // A value of [3, 8] means the total level size will be 5 to 10 pieces.
    levelSize: [3, 8],

    // Weights determining the chance of picking each type of piece.
    pieceTypeWeights: {
        corridor: 70,
        junction: 20,
        room: 10,
    },

    // The name of the piece that concludes each level.
    levelTransitionPiece: 'stairsDownShopA',

    // New generation tuning
    junctionIntervalRange: [2, 3],
    roomEveryKCorridors: 3,
    loopProbability: 0.3,
    sideBranchLength: [1, 2],
};