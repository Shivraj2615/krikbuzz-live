
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import "./App.css"

import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/common/ProtectedRoute";

import MatchCentre from "./pages/MatchCentre";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Leaderboard from "./pages/Leaderboard";
import MyPredictions from "./pages/MyPredictions";

import AdminRoute from "./components/common/AdminRoute";
import AdminSimulator from "./pages/AdminSimulator";

import "./styles/navbar.css";
import "./styles/home.css";
import "./styles/auth.css";
import "./styles/match.css";
import "./styles/ball-feed.css";
import "./styles/predictions.css";
import "./styles/leatherboard.css";
import "./styles/my-predictions.css";
import "./styles/ask-ai.css";
import "./styles/chat.css";
import "./styles/match-tabs.css";
import "./styles/admin-simulator.css";

function App() {
  return (
    <BrowserRouter>
      <AppLayout>
        <Routes>
          <Route path="/" element={<MatchCentre />} />

          <Route path="/login" element={<Login />} />

          <Route path="/signup" element={<Signup />} />

          <Route
            path="/my-predictions"
            element={
              <ProtectedRoute>
                <MyPredictions />
              </ProtectedRoute>
            }
          />

          <Route
            path="/leaderboard"
            element={<Leaderboard />}
          />

          <Route
            path="/admin/simulator"
            element={
              <AdminRoute>
                <AdminSimulator />
              </AdminRoute>
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}

export default App;
