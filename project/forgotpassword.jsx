import { useState } from "react";
import "./Login.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

function ForgotPassword({ onBackToLogin }) {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  };

const handleSubmit = async (event) => {
  event.preventDefault();

  if (formData.password !== formData.confirmPassword) {
    setMessage("Passwords do not match.");
    return;
  }

  const response = await fetch(`${API_URL}/forgot-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: formData.email,
      password: formData.password,
    }),
  });

  const data = await response.json();

  setMessage(data.message);

  if (response.ok) {
    setTimeout(() => {
      onBackToLogin();
    }, 800);
  }
};

  return (
    <div className="page">
      <div className="login-container">
        <div className="login-info">
          <h1>MediNear</h1>
          <p>Reset your password and continue finding nearby care.</p>
        </div>

        <div className="login-box">
          <h2>Forgot Password</h2>
          <p className="subtitle">Enter your email and create a new password</p>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Email</label>
              <input
                type="email"
                name="email"
                placeholder="Enter your registered email"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>New Password</label>
              <input
                type="password"
                name="password"
                placeholder="Enter new password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm new password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            {message && <p className="message">{message}</p>}

            <button type="submit" className="login-btn">
              Set New Password
            </button>
          </form>

          <p className="register-text">
            Remember your password?{" "}
            <button type="button" className="link-btn" onClick={onBackToLogin}>
              Login
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;
