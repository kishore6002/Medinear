import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Admin from "./models/admin.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, "../../.env"), override: true });
async function verify() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB:", process.env.MONGO_URI);
    // 1. Verify document in database
    const adminDoc = await Admin.findOne({ adminId: "admin" });
    if (adminDoc) {
      console.log("Database verification: Seeding successfully verified!");
      console.log({
        id: adminDoc._id,
        adminId: adminDoc.adminId,
        passwordHash: adminDoc.password,
      });
    } else {
      console.error("Database verification: Admin record not found!");
    }
    // 2. Verify login API response
    const response = await fetch("http://localhost:5000/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        adminId: "admin",
        password: "admin123"
      }),
    });
    
    const data = await response.json();
    console.log("Login API status:", response.status);
    console.log("Login API response:", data);
  } catch (error) {
    console.error("Verification error:", error);
  } finally {
    await mongoose.disconnect();
  }
}
verify();