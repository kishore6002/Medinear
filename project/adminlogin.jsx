import { useState } from "react";
import "./Login.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

function AdminLogin({ onShowUserLogin, onAdminLoginSuccess }) {
  const [adminData, setAdminData] = useState({
    adminId: "",
    password: "",
  });
  const [message, setMessage] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setAdminData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await fetch(`${API_URL}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adminData),
      });
      const data = await response.json();

      setMessage(data.message);

      if (response.ok && data.success) {
        onAdminLoginSuccess();
      }
    } catch {
      setMessage("Cannot connect to server. Ensure backend is running.");
    }
  };

  return (
    <div className="page">
      <div className="login-container">
        <div className="login-info">
          <h1>MediNear</h1>
          <p>Manage healthcare listings, doctors, hospitals, and user access.</p>
        </div>

        <div className="login-box">
          <h2>Admin Login</h2>
          <p className="subtitle">Sign in to continue to the admin panel</p>

          <div className="role-tabs">
            <button type="button" onClick={onShowUserLogin}>
              User Login
            </button>
            <button className="active" type="button">
              Admin Login
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Admin ID</label>
              <input
                type="text"
                name="adminId"
                placeholder="Enter admin ID"
                value={adminData.adminId}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Password</label>
              <input
                type="password"
                name="password"
                placeholder="Enter admin password"
                value={adminData.password}
                onChange={handleChange}
                required
              />
            </div>

            {message && <p className="message">{message}</p>}

            <button type="submit" className="login-btn">
              Login as Admin
            </button>
          </form>

          <p className="register-text">
            Back to{" "}
            <button type="button" className="link-btn" onClick={onShowUserLogin}>
              User Login
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default AdminLogin;
