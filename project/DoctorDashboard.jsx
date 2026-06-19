import "./DoctorDashboard.css";

function DoctorDashboard({ doctor, onLogout }) {
  return (
    <div className="doctor-dashboard-page">
      <nav className="doctor-navbar">
        <div className="doctor-logo">MediNear</div>
        <div className="doctor-nav-right">
          <span>Dr. {doctor?.fullName || "Doctor"}</span>
          <button type="button" onClick={onLogout}>Logout</button>
        </div>
      </nav>

      <main className="doctor-main">
        <section className="doctor-hero">
          <h1>Doctor Dashboard</h1>
          <p>{doctor?.specialization} at {doctor?.hospitalName}</p>
          {doctor?.doctorLocation && <p>{doctor.doctorLocation}</p>}
          {doctor?.googleMapLink && (
            <p><a href={doctor.googleMapLink} target="_blank" rel="noreferrer">Open Google Map</a></p>
          )}
        </section>

        <section className="doctor-stats-grid">
          <div className="doctor-stat-card"><h3>Appointments Came</h3><p>{doctor?.totalAppointments || 0}</p></div>
          <div className="doctor-stat-card"><h3>Cases Solved</h3><p>{doctor?.solvedCases || 0}</p></div>
          <div className="doctor-stat-card"><h3>Members In Queue</h3><p>{doctor?.queueMembers || 0}</p></div>
        </section>

        <section className="doctor-panel">
          <h2>Patient Queue</h2>
          <p>No appointment queue data yet. New bookings can be connected here later.</p>
        </section>
      </main>
    </div>
  );
}

export default DoctorDashboard;
