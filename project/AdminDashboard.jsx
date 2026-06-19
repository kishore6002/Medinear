import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import "./AdminDashboard.css";

const API_URL = `http://${window.location.hostname}:5000/api`;

const emptyHospital = {
  name: "",
  type: "Hospital",
  address: "",
  city: "",
  category: "Dentist",
  contactNumber: "",
  websiteUrl: "",
  googleMapLink: "",
  status: "Approved",
};

const emptyDoctor = {
  fullName: "",
  email: "",
  phoneNumber: "",
  password: "",
  specialization: "Dentist",
  qualification: "",
  experienceYears: "",
  hospitalName: "",
  city: "",
  doctorLocation: "",
  googleMapLink: "",
  consultationFee: "",
  availableDays: "",
  availableTime: "",
  licenseNumber: "",
  licenseDocument: null,
  status: "Approved",
};

const categories = [
  "Dentist",
  "Skin Doctor",
  "Eye Doctor",
  "Cardiologist",
  "General Physician",
  "Child Specialist",
  "ENT Specialist",
  "Orthopedic Doctor",
];

const hospitalUploadHeaders = [
  "name",
  "type",
  "address",
  "city",
  "category",
  "contactNumber",
  "websiteUrl",
  "googleMapLink",
  "status",
];

const doctorUploadHeaders = [
  "fullName",
  "email",
  "phoneNumber",
  "password",
  "specialization",
  "qualification",
  "experienceYears",
  "hospitalName",
  "city",
  "doctorLocation",
  "googleMapLink",
  "consultationFee",
  "availableDays",
  "availableTime",
  "licenseNumber",
  "status",
];

const hospitalColumnAliases = {
  name: "name",
  hospitalname: "name",
  type: "type",
  hospitaltype: "type",
  address: "address",
  hospitaladdress: "address",
  city: "city",
  hospitalcity: "city",
  category: "category",
  doctorcategory: "category",
  specialist: "category",
  specialization: "category",
  contactnumber: "contactNumber",
  phone: "contactNumber",
  phonenumber: "contactNumber",
  hospitalphone: "contactNumber",
  websiteurl: "websiteUrl",
  website: "websiteUrl",
  location: "googleMapLink",
  googlemaplink: "googleMapLink",
  googlemapslink: "googleMapLink",
  googlemaps: "googleMapLink",
  maplink: "googleMapLink",
  locationlink: "googleMapLink",
  status: "status",
};

const doctorColumnAliases = {
  fullname: "fullName",
  doctorname: "fullName",
  name: "fullName",
  email: "email",
  phonenumber: "phoneNumber",
  phone: "phoneNumber",
  contactnumber: "phoneNumber",
  password: "password",
  specialization: "specialization",
  specialist: "specialization",
  category: "specialization",
  qualification: "qualification",
  experienceyears: "experienceYears",
  experience: "experienceYears",
  hospitalname: "hospitalName",
  hospital: "hospitalName",
  city: "city",
  doctorlocation: "doctorLocation",
  location: "doctorLocation",
  cliniclocation: "doctorLocation",
  googlemaplink: "googleMapLink",
  maplink: "googleMapLink",
  locationlink: "googleMapLink",
  consultationfee: "consultationFee",
  fee: "consultationFee",
  availabledays: "availableDays",
  days: "availableDays",
  availabletime: "availableTime",
  time: "availableTime",
  licensenumber: "licenseNumber",
  license: "licenseNumber",
  status: "status",
};

const normalizeColumnName = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
const cellToText = (value) => String(value ?? "").trim();

const createExcelTemplate = async (headers) => {
  const worksheet = XLSX.utils.aoa_to_sheet([headers]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Upload");
  const workbookArray = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([workbookArray], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  return URL.createObjectURL(blob);
};

const getWorkbookRows = (XLSX, workbook) => {
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
};

const mapUploadRows = (rows, aliases, defaults) => {
  const [headers = [], ...dataRows] = rows;
  const mappedHeaders = headers.map((header) => aliases[normalizeColumnName(cellToText(header))] || null);

  if (!mappedHeaders.some(Boolean)) {
    throw new Error("No matching column headers were found in the first sheet.");
  }

  return dataRows
    .filter((dataRow) => dataRow.some((value) => cellToText(value)))
    .map((dataRow) =>
      dataRow.reduce(
        (record, value, index) => {
          const fieldName = mappedHeaders[index];
          return fieldName ? { ...record, [fieldName]: cellToText(value) } : record;
        },
        { ...defaults }
      )
    );
};

function AdminDashboard({ onLogout }) {
  const [activePage, setActivePage] = useState("dashboard");
  const [stats, setStats] = useState({
    totalHospitals: 0,
    totalUsers: 0,
    totalDoctors: 0,
    pendingDoctors: 0,
  });
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [hospitalForm, setHospitalForm] = useState(emptyHospital);
  const [doctorForm, setDoctorForm] = useState(emptyDoctor);
  const [editingHospitalId, setEditingHospitalId] = useState(null);
  const [editingDoctorId, setEditingDoctorId] = useState(null);
  const [message, setMessage] = useState("");
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [doctorSearch, setDoctorSearch] = useState("");

  const loadData = async () => {
    const [statsResponse, hospitalsResponse, doctorsResponse] = await Promise.all([
      fetch(`${API_URL}/admin/stats`),
      fetch(`${API_URL}/hospitals`),
      fetch(`${API_URL}/doctors`),
    ]);

    const statsData = await statsResponse.json();
    const hospitalsData = await hospitalsResponse.json();
    const doctorsData = await doctorsResponse.json();

    setStats(statsData);
    setHospitals(hospitalsData.hospitals || []);
    setDoctors(doctorsData.doctors || []);
  };

  useEffect(() => {
    // Dashboard data is loaded once when the admin panel opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData().catch(() => setMessage("Start the backend server to load admin data."));
  }, []);

  const filteredHospitals = useMemo(
    () =>
      hospitals.filter((hospital) =>
        `${hospital.name} ${hospital.city} ${hospital.category}`
          .toLowerCase()
          .includes(hospitalSearch.toLowerCase())
      ),
    [hospitals, hospitalSearch]
  );

  const filteredDoctors = useMemo(
    () =>
      doctors.filter((doctor) =>
        `${doctor.fullName} ${doctor.email} ${doctor.specialization} ${doctor.hospitalName}`
          .toLowerCase()
          .includes(doctorSearch.toLowerCase())
      ),
    [doctors, doctorSearch]
  );

  const handleHospitalChange = (event) => {
    const { name, value } = event.target;
    setHospitalForm((form) => ({ ...form, [name]: value }));
  };

  const handleDoctorChange = (event) => {
    const { name, value } = event.target;
    setDoctorForm((form) => ({ ...form, [name]: value }));
  };

  const handleDoctorFile = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setDoctorForm((form) => ({
        ...form,
        licenseDocument: {
          fileName: file.name,
          fileType: file.type,
          dataUrl: reader.result,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const saveHospital = async (event) => {
    event.preventDefault();

    const response = await fetch(
      editingHospitalId ? `${API_URL}/hospitals/${editingHospitalId}` : `${API_URL}/hospitals`,
      {
        method: editingHospitalId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(hospitalForm),
      }
    );
    const data = await response.json();

    setMessage(data.message);

    if (response.ok) {
      await loadData();
      setHospitalForm(emptyHospital);
      setEditingHospitalId(null);
      setActivePage("manageHospitals");
    }
  };

  const saveDoctor = async (event) => {
    event.preventDefault();

    const response = await fetch(
      editingDoctorId ? `${API_URL}/doctors/${editingDoctorId}` : `${API_URL}/doctors`,
      {
        method: editingDoctorId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doctorForm),
      }
    );
    const data = await response.json();

    setMessage(data.message);

    if (response.ok) {
      await loadData();
      setDoctorForm(emptyDoctor);
      setEditingDoctorId(null);
      setActivePage("manageDoctors");
    }
  };

  const uploadRecords = async ({ records, endpoint, requiredFields, label }) => {
    if (records.length === 0) {
      setMessage(`No ${label} rows found in the uploaded file.`);
      return;
    }

    setMessage(`Uploading ${records.length} ${label} row(s)...`);

    let addedCount = 0;
    const failedRows = [];

    for (const [index, record] of records.entries()) {
      const missingField = requiredFields.find((field) => !record[field]);

      if (missingField) {
        failedRows.push(`${index + 2}: missing ${missingField}`);
        continue;
      }

      try {
        const response = await fetch(`${API_URL}/${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record),
        });
        const data = await response.json();

        if (response.ok) {
          addedCount += 1;
        } else {
          failedRows.push(`${index + 2}: ${data.message || "could not save"}`);
        }
      } catch {
        failedRows.push(`${index + 2}: backend not reachable`);
      }
    }

    try {
      await loadData();
    } catch {
      setMessage(
        failedRows.length
          ? `${addedCount} ${label}(s) added. ${failedRows.length} row(s) failed, and admin data could not refresh.`
          : `${addedCount} ${label}(s) added, but admin data could not refresh.`
      );
      return;
    }

    setMessage(
      failedRows.length
        ? `${addedCount} ${label}(s) added. ${failedRows.length} row(s) failed: ${failedRows.slice(0, 3).join("; ")}`
        : `${addedCount} ${label}(s) added successfully.`
    );
  };

  const handleHospitalUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      setMessage("Please upload an Excel file with .xlsx or .xls format.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      let records = [];

      try {
        const workbook = XLSX.read(reader.result, { type: "array" });
        records = mapUploadRows(getWorkbookRows(XLSX, workbook), hospitalColumnAliases, emptyHospital);
      } catch (error) {
        setMessage(error.message || "Could not read this Excel file. Check the first sheet and column headers.");
        return;
      }

      await uploadRecords({
        records,
        endpoint: "hospitals",
        label: "hospital",
        requiredFields: ["name", "type", "address", "city", "category"],
      });
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDoctorUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      setMessage("Please upload an Excel file with .xlsx or .xls format.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      let records = [];

      try {
        const workbook = XLSX.read(reader.result, { type: "array" });
        records = mapUploadRows(getWorkbookRows(XLSX, workbook), doctorColumnAliases, emptyDoctor).map((record) => ({
          ...record,
          licenseDocument: null,
        }));
      } catch (error) {
        setMessage(error.message || "Could not read this Excel file. Check the first sheet and column headers.");
        return;
      }

      await uploadRecords({
        records,
        endpoint: "doctors",
        label: "doctor",
        requiredFields: [
          "fullName",
          "email",
          "phoneNumber",
          "password",
          "specialization",
          "qualification",
          "hospitalName",
          "city",
          "licenseNumber",
        ],
      });
    };
    reader.readAsArrayBuffer(file);
  };

  const downloadTemplate = async (headers, fileName) => {
    const url = await createExcelTemplate(headers);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const editHospital = (hospital) => {
    setHospitalForm({ ...emptyHospital, ...hospital });
    setEditingHospitalId(hospital._id);
    setActivePage("addHospital");
  };

  const editDoctor = (doctor) => {
    setDoctorForm({ ...emptyDoctor, ...doctor, password: "" });
    setEditingDoctorId(doctor._id);
    setActivePage("addDoctor");
  };

  const deleteItem = async (type, id) => {
    const response = await fetch(`${API_URL}/${type}/${id}`, { method: "DELETE" });
    const data = await response.json();
    setMessage(data.message);
    if (response.ok) await loadData();
  };

  const approveDoctor = async (doctor) => {
    try {
      const response = await fetch(`${API_URL}/doctors/${doctor._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...doctor,
          status: "Approved"
        }),
      });
      const data = await response.json();
      setMessage(data.message);
      if (response.ok) {
        await loadData();
      }
    } catch {
      setMessage("Failed to approve doctor.");
    }
  };

  const menuItems = [
    ["dashboard", "Dashboard"],
    ["addHospital", "Add Hospital"],
    ["manageHospitals", "Manage Hospitals"],
    ["addDoctor", "Add Doctor"],
    ["manageDoctors", "Manage Doctors"],
  ];

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-logo">MediNear</div>
        <nav className="admin-menu">
          {menuItems.map(([page, label]) => (
            <button
              className={activePage === page ? "active" : ""}
              key={page}
              type="button"
              onClick={() => setActivePage(page)}
            >
              {label}
            </button>
          ))}
          <button type="button" onClick={onLogout}>
            Logout
          </button>
        </nav>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <div>
            <h1>Admin Dashboard</h1>
            <p>Manage hospitals, doctors, users and approvals</p>
          </div>
          <strong>Admin</strong>
        </div>

        {message && <p className="admin-message">{message}</p>}

        {activePage === "dashboard" && (
          <section className="stats-grid">
            <div className="stat-card"><h3>Total Hospitals</h3><p>{stats.totalHospitals}</p></div>
            <div className="stat-card"><h3>Total Users</h3><p>{stats.totalUsers}</p></div>
            <div className="stat-card"><h3>Total Doctors</h3><p>{stats.totalDoctors}</p></div>
            <div className="stat-card"><h3>Pending Doctors</h3><p>{stats.pendingDoctors}</p></div>
          </section>
        )}

        {activePage === "addHospital" && (
          <section className="admin-panel">
            <h2>{editingHospitalId ? "Edit Hospital" : "Add Hospital"}</h2>
            <form onSubmit={(event) => saveHospital(event)}>
              <div className="form-row">
                <div className="admin-field"><label>Hospital Name</label><input name="name" value={hospitalForm.name} onChange={handleHospitalChange} required /></div>
                <div className="admin-field"><label>Hospital Type</label><select name="type" value={hospitalForm.type} onChange={handleHospitalChange}><option>Hospital</option><option>Clinic</option><option>Dental Care</option><option>Skin Clinic</option></select></div>
              </div>
              <div className="admin-field"><label>Address</label><input name="address" value={hospitalForm.address} onChange={handleHospitalChange} required /></div>
              <div className="form-row">
                <div className="admin-field"><label>City</label><input name="city" value={hospitalForm.city} onChange={handleHospitalChange} required /></div>
                <div className="admin-field"><label>Doctor Category</label><select name="category" value={hospitalForm.category} onChange={handleHospitalChange}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Contact Number</label><input name="contactNumber" value={hospitalForm.contactNumber} onChange={handleHospitalChange} required /></div>
                <div className="admin-field"><label>Website URL</label><input name="websiteUrl" value={hospitalForm.websiteUrl} onChange={handleHospitalChange} /></div>
              </div>
              <div className="admin-field"><label>Google Map Link</label><input name="googleMapLink" value={hospitalForm.googleMapLink} onChange={handleHospitalChange} placeholder="https://maps.google.com/..." /></div>
              <div className="admin-actions">
                <button className="primary-btn" type="submit">{editingHospitalId ? "Update Hospital" : "Add Hospital"}</button>
              </div>
            </form>
            {!editingHospitalId && (
              <div className="upload-box">
                <div>
                  <h3>Upload Hospitals From Excel</h3>
                  <p>Upload an Excel sheet to add many hospitals at once.</p>
                  <button
                    className="template-link"
                    type="button"
                    onClick={() => downloadTemplate(hospitalUploadHeaders, "hospital-upload-template.xlsx")}
                  >
                    Download hospital template
                  </button>
                </div>
                <label className="upload-btn">
                  Upload Excel
                  <input type="file" accept=".xlsx,.xls" onChange={handleHospitalUpload} />
                </label>
              </div>
            )}
          </section>
        )}

        {activePage === "manageHospitals" && (
          <section className="admin-panel">
            <div className="section-header"><h2>Manage Hospitals</h2><input className="search-input" placeholder="Search hospital..." value={hospitalSearch} onChange={(event) => setHospitalSearch(event.target.value)} /></div>
            <table className="admin-table">
              <thead><tr><th>Hospital</th><th>Category</th><th>Location</th><th>Map</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredHospitals.map((hospital) => (
                  <tr key={hospital._id}>
                    <td>{hospital.name}</td><td>{hospital.category}</td><td>{hospital.city}</td><td>{hospital.googleMapLink ? <a href={hospital.googleMapLink} target="_blank" rel="noreferrer">Map</a> : "-"}</td><td><span className="badge approved">{hospital.status}</span></td>
                    <td><button className="small-btn edit" type="button" onClick={() => editHospital(hospital)}>Edit</button><button className="small-btn delete" type="button" onClick={() => deleteItem("hospitals", hospital._id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {activePage === "addDoctor" && (
          <section className="admin-panel">
            <h2>{editingDoctorId ? "Edit Doctor" : "Add Doctor"}</h2>
            <form onSubmit={(event) => saveDoctor(event)}>
              <div className="form-row">
                <div className="admin-field"><label>Doctor Name</label><input name="fullName" value={doctorForm.fullName} onChange={handleDoctorChange} required /></div>
                <div className="admin-field"><label>Email</label><input type="email" name="email" value={doctorForm.email} onChange={handleDoctorChange} required /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Phone Number</label><input name="phoneNumber" value={doctorForm.phoneNumber} onChange={handleDoctorChange} required /></div>
                <div className="admin-field"><label>Password</label><input type="password" name="password" value={doctorForm.password} onChange={handleDoctorChange} placeholder={editingDoctorId ? "Leave blank to keep same" : ""} required={!editingDoctorId} /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Specialization</label><select name="specialization" value={doctorForm.specialization} onChange={handleDoctorChange}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
                <div className="admin-field"><label>Qualification</label><input name="qualification" value={doctorForm.qualification} onChange={handleDoctorChange} required /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Experience Years</label><input type="number" name="experienceYears" value={doctorForm.experienceYears} onChange={handleDoctorChange} /></div>
                <div className="admin-field"><label>Consultation Fee</label><input type="number" name="consultationFee" value={doctorForm.consultationFee} onChange={handleDoctorChange} /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Hospital Name</label><input name="hospitalName" value={doctorForm.hospitalName} onChange={handleDoctorChange} required /></div>
                <div className="admin-field"><label>City</label><input name="city" value={doctorForm.city} onChange={handleDoctorChange} required /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Doctor Location</label><input name="doctorLocation" value={doctorForm.doctorLocation} onChange={handleDoctorChange} placeholder="Clinic area or full address" /></div>
                <div className="admin-field"><label>Google Map Link</label><input name="googleMapLink" value={doctorForm.googleMapLink} onChange={handleDoctorChange} placeholder="https://maps.google.com/..." /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>Available Days</label><input name="availableDays" value={doctorForm.availableDays} onChange={handleDoctorChange} placeholder="Mon - Sat" /></div>
                <div className="admin-field"><label>Available Time</label><input name="availableTime" value={doctorForm.availableTime} onChange={handleDoctorChange} placeholder="10 AM - 5 PM" /></div>
              </div>
              <div className="form-row">
                <div className="admin-field"><label>License Number</label><input name="licenseNumber" value={doctorForm.licenseNumber} onChange={handleDoctorChange} required /></div>
                <div className="admin-field"><label>License Document</label><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleDoctorFile} /></div>
              </div>
              <div className="admin-actions">
                <button className="primary-btn" type="submit">{editingDoctorId ? "Update Doctor" : "Add Doctor"}</button>
              </div>
            </form>
            {!editingDoctorId && (
              <div className="upload-box">
                <div>
                  <h3>Upload Doctors From Excel</h3>
                  <p>Upload an Excel sheet to add many doctors at once.</p>
                  <button
                    className="template-link"
                    type="button"
                    onClick={() => downloadTemplate(doctorUploadHeaders, "doctor-upload-template.xlsx")}
                  >
                    Download doctor template
                  </button>
                </div>
                <label className="upload-btn">
                  Upload Excel
                  <input type="file" accept=".xlsx,.xls" onChange={handleDoctorUpload} />
                </label>
              </div>
            )}
          </section>
        )}

        {activePage === "manageDoctors" && (
          <section className="admin-panel">
            <div className="section-header"><h2>Manage Doctors</h2><input className="search-input" placeholder="Search doctor..." value={doctorSearch} onChange={(event) => setDoctorSearch(event.target.value)} /></div>
            <table className="admin-table">
              <thead><tr><th>Doctor</th><th>Specialization</th><th>Hospital</th><th>Location</th><th>License</th><th>Document</th><th>Verification</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredDoctors.map((doctor) => (
                  <tr key={doctor._id}>
                    <td>{doctor.fullName}<br /><small>{doctor.email}</small></td><td>{doctor.specialization}</td><td>{doctor.hospitalName}</td><td>{doctor.doctorLocation || doctor.city}{doctor.googleMapLink && <><br /><a href={doctor.googleMapLink} target="_blank" rel="noreferrer">Map</a></>}</td><td>{doctor.licenseNumber}</td>
                    <td>
                      {doctor.licenseDocument?.dataUrl ? (
                        <a
                          href={doctor.licenseDocument.dataUrl}
                          download={doctor.licenseDocument.fileName || "license_document"}
                          className="view-doc-btn"
                          title="Click to download/view license document"
                        >
                          View File
                        </a>
                      ) : (
                        <span className="no-doc-text">No File</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge-verification ${doctor.verificationStatus?.toLowerCase() || 'pending'}`} title={doctor.verificationDetails || 'No details available'}>
                        {doctor.verificationStatus || 'Pending'}
                      </span>
                    </td>
                    <td><span className="badge approved">{doctor.status}</span></td>
                    <td>
                      {doctor.status === "Pending" && (
                        <button className="small-btn approve" type="button" onClick={() => approveDoctor(doctor)}>Approve</button>
                      )}
                      <button className="small-btn edit" type="button" onClick={() => editDoctor(doctor)}>Edit</button>
                      <button className="small-btn delete" type="button" onClick={() => deleteItem("doctors", doctor._id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;
