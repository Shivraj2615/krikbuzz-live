import Match from "../models/Match.js";

export const initializeDemoMatch = async () => {
    let match = await Match.findOne({ matchKey: "demo" });

    if (match) {
        console.log("Demo match already exists");
        return match;
    }

    match = await Match.create({
        matchKey: "demo",
        teamA: "India",
        teamB: "Australia",
        status: "live",
        currentInnings: 1,
        innings: [
            {
                inningsNumber: 1,
                battingTeam: "India",
                bowlingTeam: "Australia",
                runs: 0,
                wickets: 0,
                legalBalls: 0,
            },
        ],
        lastSeq: 0,
    });

    console.log("Demo match created successfully");

    return match;
};