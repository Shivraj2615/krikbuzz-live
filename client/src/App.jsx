
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/common/ProtectedRoute";

import MatchCentre from "./pages/MatchCentre";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Leaderboard from "./pages/Leaderboard";

function MyPredictions() {
  return (
    <ProtectedRoute>
      <div className="page-container">
        <h2>My Predictions</h2>
        <p>Your prediction history is available in the Match Centre.</p>
      </div>
    </ProtectedRoute>
  );
}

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
            element={<MyPredictions />}
          />

          <Route
            path="/leaderboard"
            element={<Leaderboard />}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}

export default App;
