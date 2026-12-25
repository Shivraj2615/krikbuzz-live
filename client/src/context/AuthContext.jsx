
import {
    createContext,
    useContext,
    useState,
} from "react";

import {
    signupUser,
    loginUser,
} from "../services/authService";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem("user");

        return savedUser ? JSON.parse(savedUser) : null;
    });

    const [loading, setLoading] = useState(false);

    const saveAuthData = (data) => {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        setUser(data.user);
    };

    const signup = async (userData) => {
        setLoading(true);

        try {
            const data = await signupUser(userData);
            saveAuthData(data);
            return data;
        } finally {
            setLoading(false);
        }
    };

    const login = async (credentials) => {
        setLoading(true);

        try {
            const data = await loginUser(credentials);
            saveAuthData(data);
            return data;
        } finally {
            setLoading(false);
        }
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                isAuthenticated: Boolean(user && localStorage.getItem("token")),
                signup,
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    return useContext(AuthContext);
};
