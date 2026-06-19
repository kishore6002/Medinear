import { useEffect, useMemo, useState } from "react";
import "./UserDashboard.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

const defaultSpecialists = [
  "Dentist",
  "Skin Doctor",
  "Eye Doctor",
  "Cardiologist",
  "General Physician",
  "Child Specialist",
  "ENT Specialist",
  "Orthopedic Doctor",
];

const getUniqueSpecialists = (values) => {
  const uniqueValues = new Map();

  values
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .forEach((value) => uniqueValues.set(value.toLowerCase(), value));

  return [...uniqueValues.values()];
};

function UserDashboard({ user, onLogout }) {
  const [location, setLocation] = useState("");
  const [specialist, setSpecialist] = useState("");
  const [specialists, setSpecialists] = useState(defaultSpecialists);
  const [searchType, setSearchType] = useState("both");
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [message, setMessage] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const quickCategories = useMemo(() => specialists.slice(0, 5), [specialists]);

  useEffect(() => {
    const loadSpecialists = async () => {
      try {
        const response = await fetch(`${API_URL}/search?type=both`);
        const data = await response.json();
        const hospitalCategories = (data.hospitals || []).map((hospital) => hospital.category);
        const doctorSpecializations = (data.doctors || []).map((doctor) => doctor.specialization);

        setSpecialists(
          getUniqueSpecialists([
            ...defaultSpecialists,
            ...hospitalCategories,
            ...doctorSpecializations,
          ])
        );
      } catch {
        setSpecialists(defaultSpecialists);
      }
    };

    loadSpecialists();
  }, []);

  const handleSearch = async (event) => {
    event.preventDefault();

    try {
      setIsSearching(true);
      setMessage("Searching doctors and hospitals...");

      const params = new URLSearchParams({
        location,
        category: specialist,
        type: searchType,
      });
      const response = await fetch(`${API_URL}/search?${params.toString()}`);
      const data = await response.json();
      const hospitalResults = data.hospitals || [];
      const doctorResults = data.doctors || [];

      setHospitals(hospitalResults);
      setDoctors(doctorResults);
      setMessage(
        hospitalResults.length || doctorResults.length
          ? `${hospitalResults.length} hospital(s) and ${doctorResults.length} doctor(s) found.`
          : "No doctors or hospitals found for this search."
      );
    } catch {
      setMessage("Cannot search doctors and hospitals. Start the backend server on port 5000.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleBookAppointment = async (hospital) => {
    try {
      const response = await fetch(`${API_URL}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, hospital }),
      });
      const data = await response.json();

      setMessage(data.message);
    } catch {
      setMessage("Could not book appointment.");
    }
  };

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="dashboard-logo">MediNear</div>

        <div className="dashboard-nav-right">
          <span>{user?.name || "User"}</span>
          <button className="logout-btn" type="button" onClick={onLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard">
        <section className="search-card">
          <h1>Find Nearby Care</h1>
          <p>Enter your location and choose the doctor or specialist you need.</p>

          <form className="search-form" onSubmit={handleSearch}>
            <div className="form-group">
              <label>Your Location</label>
              <input
                type="text"
                placeholder="Enter city or area"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Doctor / Specialist</label>
              <select
                required
                value={specialist}
                onChange={(event) => setSpecialist(event.target.value)}
              >
                <option value="" disabled>
                  Select specialist
                </option>
                {specialists.map((specialist) => (
                  <option key={specialist} value={specialist}>
                    {specialist}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Show Results</label>
              <select
                value={searchType}
                onChange={(event) => setSearchType(event.target.value)}
              >
                <option value="both">Doctors and Hospitals</option>
                <option value="doctors">Doctors Only</option>
                <option value="hospitals">Hospitals Only</option>
              </select>
            </div>

            <button className="search-btn" type="submit">
              {isSearching ? "Searching..." : "Search"}
            </button>
          </form>

          <div className="quick-categories">
            {quickCategories.map((category) => (
              <button
                className="category-chip"
                key={category}
                type="button"
                onClick={() => setSpecialist(category)}
              >
                {category}
              </button>
            ))}
          </div>

          {message && <p className="dashboard-message">{message}</p>}

          <div className="results-layout">
            {doctors.length > 0 && (
              <section className="results-section">
                <h2>Doctors</h2>
                <div className="result-list">
                  {doctors.map((doctor) => (
                    <article className="result-card doctor-card" key={doctor._id}>
                      <div>
                        <h3>Dr. {doctor.fullName}</h3>
                        <p>{doctor.specialization} - {doctor.qualification}</p>
                        <p>{doctor.hospitalName}, {doctor.city}</p>
                        {doctor.doctorLocation && <p>Location: {doctor.doctorLocation}</p>}
                        <p>Experience: {doctor.experienceYears || 0} year(s)</p>
                        {doctor.availableDays && <p>Days: {doctor.availableDays}</p>}
                        {doctor.availableTime && <p>Time: {doctor.availableTime}</p>}
                        {doctor.consultationFee > 0 && <p>Fee: Rs. {doctor.consultationFee}</p>}
                        {doctor.googleMapLink && (
                          <p><a href={doctor.googleMapLink} target="_blank" rel="noreferrer">Open Google Map</a></p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {hospitals.length > 0 && (
              <section className="results-section">
                <h2>Hospitals</h2>
                <div className="result-list">
                  {hospitals.map((hospital) => (
                    <article className="result-card hospital-card" key={hospital._id}>
                      <div>
                        <h3>{hospital.name}</h3>
                        <p>{hospital.type} - {hospital.category}</p>
                        <p>{hospital.address}, {hospital.city}</p>
                        <p>Phone: {hospital.contactNumber}</p>
                        {hospital.websiteUrl && <p>Website: {hospital.websiteUrl}</p>}
                        {hospital.googleMapLink && (
                          <p><a href={hospital.googleMapLink} target="_blank" rel="noreferrer">Open Google Map</a></p>
                        )}
                      </div>
                      <button
                        className="appointment-btn"
                        type="button"
                        onClick={() => handleBookAppointment(hospital)}
                      >
                        Book Appointment
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default UserDashboard;
