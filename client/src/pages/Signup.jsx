
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, UserPlus } from "lucide-react";

import { useAuth } from "../context/AuthContext";

function Signup() {
    const navigate = useNavigate();
    const { signup, loading } = useAuth();

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
    });

    const [error, setError] = useState("");

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        try {
            await signup(formData);
            navigate("/");
        } catch (err) {
            setError(
                err.response?.data?.message || "Signup failed. Please try again."
            );
        }
    };

    return (
        <div className="auth-page">
            <form className="auth-card" onSubmit={handleSubmit}>
                <div className="auth-brand">
                    <Activity size={30} />
                    <span>Krikbuzz Live</span>
                </div>

                <h1>Create account</h1>
                <p className="auth-subtitle">
                    Join the cricket community.
                </p>

                {error && <div className="auth-error">{error}</div>}

                <label htmlFor="name">Full name</label>
                <input
                    id="name"
                    type="text"
                    name="name"
                    placeholder="Your name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                />

                <label htmlFor="signup-email">Email address</label>
                <input
                    id="signup-email"
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                />

                <label htmlFor="signup-password">Password</label>
                <input
                    id="signup-password"
                    type="password"
                    name="password"
                    placeholder="At least 8 characters"
                    value={formData.password}
                    onChange={handleChange}
                    minLength={8}
                    required
                />

                <button type="submit" disabled={loading}>
                    <UserPlus size={17} />
                    {loading ? "Creating account..." : "Create account"}
                </button>

                <p className="auth-switch">
                    Already have an account? <Link to="/login">Log in</Link>
                </p>
            </form>
        </div>
    );
}

export default Signup;
