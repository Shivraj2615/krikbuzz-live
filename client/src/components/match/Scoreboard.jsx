
function Scoreboard({ match }) {
    const getTeamScore = (teamName) => {
        const innings = match.innings?.find(
            (item) => item.battingTeam === teamName
        );

        if (!innings) {
            return null;
        }

        const overs =
            `${Math.floor(innings.legalBalls / 6)}.${innings.legalBalls % 6}`;

        return {
            runs: innings.runs,
            wickets: innings.wickets,
            overs,
            runRate: innings.runRate,
            inningsNumber: innings.inningsNumber,
        };
    };

    const teamAScore = getTeamScore(match.teamA);
    const teamBScore = getTeamScore(match.teamB);

    const renderTeam = (teamName, score) => (
        <div className="scoreboard-team" key={teamName}>
            <h2>{teamName}</h2>

            {score ? (
                <>
                    <div className="team-score">
                        {score.runs}/{score.wickets}
                    </div>

                    <p className="team-overs">
                        {score.overs} overs
                        {score.inningsNumber === match.currentInnings &&
                            match.status === "live" && (
                                <span className="current-innings-label">
                                    {" "}• Batting
                                </span>
                            )}
                    </p>
                </>
            ) : (
                <p className="yet-to-bat">Yet to bat</p>
            )}
        </div>
    );

    const currentInnings = match.innings?.find(
        (item) => item.inningsNumber === match.currentInnings
    );

    return (
        <div className="scoreboard">
            <div className="scoreboard-header">
                <span>{match.status?.toUpperCase()}</span>
                <span>INNINGS {match.currentInnings}</span>
            </div>

            <div className="scoreboard-teams">
                {renderTeam(match.teamA, teamAScore)}
                {renderTeam(match.teamB, teamBScore)}
            </div>

            {currentInnings && (
                <div className="scoreboard-footer">
                    <span>Current Run Rate</span>
                    <strong>{currentInnings.runRate?.toFixed(2) ?? "0.00"}</strong>
                </div>
            )}
        </div>
    );
}

export default Scoreboard;
