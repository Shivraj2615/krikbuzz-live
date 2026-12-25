
import { Activity } from "lucide-react";

function BallFeed({ balls = [] }) {
    const getBallLabel = (ball) => {
        if (ball.isWicket) return "W";
        if (ball.totalRuns === 0) return "0";
        return ball.totalRuns;
    };

    const getDescription = (ball) => {
        if (ball.isWicket) {
            return ball.wicketType
                ? `Wicket · ${ball.wicketType}`
                : "Wicket!";
        }

        if (ball.extraType === "wide") return "Wide";
        if (ball.extraType === "no-ball") return "No ball";
        if (ball.extraType === "bye") return "Bye";
        if (ball.extraType === "leg-bye") return "Leg bye";

        if (ball.totalRuns === 4) return "FOUR!";
        if (ball.totalRuns === 6) return "SIX!";

        if (ball.totalRuns === 0) return "Dot ball";

        return `${ball.totalRuns} run(s)`;
    };

    return (
        <section className="ball-feed card">
            <div className="section-heading">
                <div>
                    <h3>Ball-by-ball</h3>
                    <p>Recent deliveries</p>
                </div>

                <Activity size={20} />
            </div>

            {balls.length === 0 ? (
                <p className="empty-state">
                    No deliveries available yet.
                </p>
            ) : (
                <div className="ball-list">
                    {[...balls].sort((a, b) => b.seq - a.seq).map((ball) => (
                        <div className="ball-item" key={ball.seq}>
                            <span className="ball-over">
                                {ball.over}.
                                {ball.ballInOver ?? "EX"}
                            </span>

                            <span
                                className={`ball-result ${ball.isWicket
                                    ? "wicket"
                                    : ball.totalRuns === 4 ||
                                        ball.totalRuns === 6
                                        ? "boundary"
                                        : ""
                                    }`}
                            >
                                {getBallLabel(ball)}
                            </span>

                            <div className="ball-details">
                                <strong>{getDescription(ball)}</strong>

                                <span>
                                    {ball.commentary || `Delivery #${ball.seq}`}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export default BallFeed;
