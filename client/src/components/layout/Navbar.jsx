
import { useState } from "react";
import {
    Activity,
    Trophy,
    LogIn,
    LogOut,
    UserCircle,
    Menu,
    X,
    Settings,
} from "lucide-react";

import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();

    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const closeMenu = () => {
        setIsMenuOpen(false);
    };

    const handleLogout = () => {
        closeMenu();
        logout();
        navigate("/login");
    };

    return (
        <header className={`navbar ${isMenuOpen ? "mobile-open" : ""}`}>
            <Link to="/" className="brand" onClick={closeMenu}>
                <Activity size={25} />
                <span>
                    Krikbuzz<span className="brand-highlight"> Live</span>
                </span>
            </Link>

            <button
                className="mobile-menu-toggle"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={isMenuOpen}
                aria-controls="main-navigation"
            >
                {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            <nav className="nav-links" id="main-navigation">
                <NavLink to="/" onClick={closeMenu}>
                    Matches
                </NavLink>

                <NavLink to="/leaderboard" onClick={closeMenu}>
                    Leaderboard
                </NavLink>

                {isAuthenticated && (
                    <NavLink to="/my-predictions" onClick={closeMenu}>
                        My Predictions
                    </NavLink>
                )}

                {user?.role === "admin" && (
                    <NavLink to="/admin/simulator" onClick={closeMenu}>
                        <Settings size={16} />
                        Admin Simulator
                    </NavLink>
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
                        <Link
                            to="/login"
                            className="nav-login"
                            onClick={closeMenu}
                        >
                            <LogIn size={17} />
                            Login
                        </Link>

                        <Link
                            to="/signup"
                            className="nav-signup"
                            onClick={closeMenu}
                        >
                            Sign up
                        </Link>
                    </>
                )}
            </div>
        </header>
    );
}

export default Navbar;
