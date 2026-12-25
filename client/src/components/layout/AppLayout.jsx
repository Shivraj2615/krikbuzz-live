
import Navbar from "./Navbar";

function AppLayout({ children }) {
    return (
        <div className="app-container">
            <Navbar />

            <main className="main-content">
                {children}
            </main>

            <footer className="footer">
                <p>© 2026 Krikbuzz Live. Built for cricket fans.</p>
            </footer>
        </div>
    );
}

export default AppLayout;
