import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          TicketBook
        </Link>

        <nav className="nav-links">
          <NavLink to="/" end className="nav-link">
            Events
          </NavLink>

          {user && (
            <NavLink to="/bookings" className="nav-link">
              My Bookings
            </NavLink>
          )}

          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className="nav-link">
              Admin
            </NavLink>
          )}
        </nav>

        <div className="nav-user">
          {user ? (
            <>
              <span>{user.name}</span>
              {user.role === 'ADMIN' && (
                <span className="badge badge-admin">ADMIN</span>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
