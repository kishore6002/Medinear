import { useState } from "react";
import "./Login.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

function Login({
  onShowAdminLogin,
  onShowDoctorLogin,
  onShowSignup,
  onShowForgotPassword,
  onLoginSuccess,
}) {
  const [loginData, setLoginData] = useState({
    identifier: "",
    password: "",
  });

  const [message, setMessage] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setLoginData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const response = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(loginData),
    });

    const data = await response.json();

    setMessage(data.message);

    if (response.ok) {
      onLoginSuccess(data.user);
    }
  };

  return (
    <div className="page">
      <div className="login-container">
        <div className="login-info">
          <h1>MediNear</h1>
          <p>
            Find nearby hospitals, dentists, skin doctors, and specialists based
            on your location.
          </p>
        </div>

        <div className="login-box">
          <h2>Login</h2>
          <p className="subtitle">Choose your role and continue</p>

          <div className="role-tabs">
            <button className="active" type="button">
              User Login
            </button>
            <button type="button" onClick={onShowAdminLogin}>
              Admin Login
            </button>
            <button type="button" onClick={onShowDoctorLogin}>
              Doctor Login
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Email or Phone Number</label>
              <input
                type="text"
                name="identifier"
                placeholder="Enter your email or phone number"
                value={loginData.identifier}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label>Password</label>
              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                value={loginData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="options">
              <label>
                <input type="checkbox" /> Remember me
              </label>

              <button
                type="button"
                className="link-btn"
                onClick={onShowForgotPassword}
              >
                Forgot password?
              </button>
            </div>

            {message && <p className="message">{message}</p>}

            <button type="submit" className="login-btn">
              Login
            </button>
          </form>

          <p className="register-text">
            New user?{" "}
            <button type="button" className="link-btn" onClick={onShowSignup}>
              Create account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
