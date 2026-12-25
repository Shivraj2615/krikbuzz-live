
import {
    Activity,
    Trophy,
    LogIn,
    LogOut,
    UserCircle,
} from "lucide-react";

import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <header className="navbar">
            <Link to="/" className="brand">
                <Activity size={25} />
                <span>
                    Krikbuzz<span className="brand-highlight"> Live</span>
                </span>
            </Link>

            <nav className="nav-links">
                <NavLink to="/">Matches</NavLink>
                <NavLink to="/leaderboard">Leaderboard</NavLink>

                {isAuthenticated && (
                    <NavLink to="/my-predictions">My Predictions</NavLink>
                )}
            </nav>

            <div className="nav-actions">
                {isAuthenticated ? (
                    <>
                        <span className="user-greeting">
                            <UserCircle size={17} />
                            {user?.name}
                        </span>

                        <button className="nav-logout" onClick={handleLogout}>
                            <LogOut size={16} />
                            Logout
                        </button>
                    </>
                ) : (
                    <>
                        <Link to="/login" className="nav-login">
                            <LogIn size={17} />
                            Login
                        </Link>

                        <Link to="/signup" className="nav-signup">
                            Sign up
                        </Link>
                    </>
                )}
            </div>
        </header>
    );
}

export default Navbar;
