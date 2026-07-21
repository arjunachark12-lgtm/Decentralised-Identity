import {
  FaUsers,
  FaUniversity,
  FaShieldAlt,
  FaIdCard,
  FaCheckCircle,
  FaTimesCircle,
  FaServer,
  FaCube,
  FaBolt,
  FaHistory,
} from "react-icons/fa";

import WalletCard from "../components/WalletCard";
import "./dashboard.css";

function AdminDashboard() {
  return (
    <div className="dashboard">

      {/* ================= Header ================= */}

      <div className="header">

        <div>
          <h1>Admin Dashboard</h1>
          <p>Monitor and manage the complete DID ecosystem.</p>
        </div>

        <div className="role-badge admin">
          <FaShieldAlt />
          <span>Administrator</span>
        </div>

      </div>

      {/* ================= Wallet ================= */}

      <WalletCard role="Administrator" />

      {/* ================= Statistics ================= */}

      <div className="stats-grid">

        <div className="stat-card">
          <FaUsers className="stat-icon blue" />
          <h2>254</h2>
          <p>Total Users</p>
        </div>

        <div className="stat-card">
          <FaUniversity className="stat-icon green" />
          <h2>18</h2>
          <p>Issuers</p>
        </div>

        <div className="stat-card">
          <FaShieldAlt className="stat-icon orange" />
          <h2>12</h2>
          <p>Verifiers</p>
        </div>

        <div className="stat-card">
          <FaIdCard className="stat-icon blue" />
          <h2>530</h2>
          <p>Credentials</p>
        </div>

        <div className="stat-card">
          <FaCheckCircle className="stat-icon green" />
          <h2>498</h2>
          <p>Verified</p>
        </div>

        <div className="stat-card">
          <FaTimesCircle className="stat-icon red" />
          <h2>8</h2>
          <p>Revoked</p>
        </div>

      </div>

      {/* ================= System Health ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaServer />
          <h2>System Health</h2>
        </div>

        <div className="system-grid">

          <div className="system-box">
            <FaCube className="system-icon" />
            <h4>Blockchain Network</h4>
            <p>Sepolia Testnet</p>
          </div>

          <div className="system-box">
            <FaShieldAlt className="system-icon" />
            <h4>Smart Contract</h4>

            <span className="status issued">
              Active
            </span>

          </div>

          <div className="system-box">
            <FaUsers className="system-icon" />
            <h4>Total DIDs</h4>
            <p>254</p>
          </div>

          <div className="system-box">
            <FaCube className="system-icon" />
            <h4>Latest Block</h4>
            <p>2,534,812</p>
          </div>

          <div className="system-box">
            <FaBolt className="system-icon" />
            <h4>Gas Price</h4>
            <p>14 Gwei</p>
          </div>

          <div className="system-box">
            <FaServer className="system-icon" />
            <h4>Backend Status</h4>

            <span className="status verified">
              Online
            </span>

          </div>

        </div>

      </div>

      {/* ================= Recent Activities ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaHistory />
          <h2>Recent Activities</h2>
        </div>

        <div className="activity-list">

          <div className="activity-item">

            <span className="activity-dot green"></span>

            <div className="activity-content">
              <h4>Credential Issued</h4>
              <p>
                ABC University issued Student ID to Rahul Das
              </p>
            </div>

            <span className="activity-time">
              2 mins ago
            </span>

          </div>

          <div className="activity-item">

            <span className="activity-dot blue"></span>

            <div className="activity-content">
              <h4>Credential Verified</h4>
              <p>
                XYZ Company verified Passport Credential
              </p>
            </div>

            <span className="activity-time">
              10 mins ago
            </span>

          </div>

          <div className="activity-item">

            <span className="activity-dot orange"></span>

            <div className="activity-content">
              <h4>New User Registered</h4>
              <p>
                Rahul Das successfully created a DID.
              </p>
            </div>

            <span className="activity-time">
              25 mins ago
            </span>

          </div>

          <div className="activity-item">

            <span className="activity-dot red"></span>

            <div className="activity-content">
              <h4>Credential Revoked</h4>
              <p>
                Government Authority revoked Driving License VC.
              </p>
            </div>

            <span className="activity-time">
              1 hour ago
            </span>

          </div>

        </div>

      </div>
            {/* ================= User Management ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaUsers />
          <h2>User Management</h2>
        </div>

        <table>

          <thead>

            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>DID</th>
              <th>Wallet</th>
              <th>Status</th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <td>Rahul Das</td>
              <td>rahul@gmail.com</td>
              <td>did:ethr:0xA234...9D</td>
              <td>0xA234...9D</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>Alice Smith</td>
              <td>alice@gmail.com</td>
              <td>did:ethr:0xB991...1A</td>
              <td>0xB991...1A</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>John David</td>
              <td>john@gmail.com</td>
              <td>did:ethr:0xD341...7C</td>
              <td>0xD341...7C</td>
              <td>
                <span className="status revoked">
                  Suspended
                </span>
              </td>
            </tr>

          </tbody>

        </table>

      </div>



      {/* ================= Issuer Management ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaUniversity />
          <h2>Issuer Management</h2>
        </div>

        <table>

          <thead>

            <tr>
              <th>Issuer</th>
              <th>DID</th>
              <th>Wallet</th>
              <th>Credentials Issued</th>
              <th>Status</th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <td>ABC University</td>
              <td>did:ethr:0x981A...CD</td>
              <td>0x981A...CD</td>
              <td>214</td>
              <td>
                <span className="status issued">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>XYZ College</td>
              <td>did:ethr:0x562B...11</td>
              <td>0x562B...11</td>
              <td>176</td>
              <td>
                <span className="status issued">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>Gov Authority</td>
              <td>did:ethr:0xAA89...90</td>
              <td>0xAA89...90</td>
              <td>140</td>
              <td>
                <span className="status issued">
                  Active
                </span>
              </td>
            </tr>

          </tbody>

        </table>

      </div>



      {/* ================= Verifier Management ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaShieldAlt />
          <h2>Verifier Management</h2>
        </div>

        <table>

          <thead>

            <tr>
              <th>Verifier</th>
              <th>DID</th>
              <th>Wallet</th>
              <th>Verifications</th>
              <th>Status</th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <td>XYZ Company</td>
              <td>did:ethr:0x998A...55</td>
              <td>0x998A...55</td>
              <td>320</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>Government Office</td>
              <td>did:ethr:0xCC12...44</td>
              <td>0xCC12...44</td>
              <td>268</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>Hospital</td>
              <td>did:ethr:0xBB34...22</td>
              <td>0xBB34...22</td>
              <td>189</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

          </tbody>

        </table>

      </div>
            {/* ================= Credential Management ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaIdCard />
          <h2>Credential Management</h2>
        </div>

        <table>

          <thead>

            <tr>
              <th>Credential ID</th>
              <th>Holder</th>
              <th>Issuer</th>
              <th>Type</th>
              <th>Status</th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <td>VC-001</td>
              <td>Rahul Das</td>
              <td>ABC University</td>
              <td>Student ID</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>VC-002</td>
              <td>John Smith</td>
              <td>Government</td>
              <td>Passport</td>
              <td>
                <span className="status verified">
                  Active
                </span>
              </td>
            </tr>

            <tr>
              <td>VC-003</td>
              <td>Alice</td>
              <td>ABC University</td>
              <td>Degree</td>
              <td>
                <span className="status revoked">
                  Revoked
                </span>
              </td>
            </tr>

          </tbody>

        </table>

      </div>


      {/* ================= Verification Logs ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaCheckCircle />
          <h2>Verification Logs</h2>
        </div>

        <table>

          <thead>

            <tr>
              <th>Verifier</th>
              <th>Holder</th>
              <th>Credential</th>
              <th>Result</th>
              <th>Date</th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <td>XYZ Company</td>
              <td>Rahul Das</td>
              <td>Student ID</td>
              <td>
                <span className="status verified">
                  Verified
                </span>
              </td>
              <td>10 Jun 2026</td>
            </tr>

            <tr>
              <td>Government Office</td>
              <td>John Smith</td>
              <td>Passport</td>
              <td>
                <span className="status verified">
                  Verified
                </span>
              </td>
              <td>09 Jun 2026</td>
            </tr>

            <tr>
              <td>Hospital</td>
              <td>Alice</td>
              <td>Health ID</td>
              <td>
                <span className="status revoked">
                  Failed
                </span>
              </td>
              <td>08 Jun 2026</td>
            </tr>

          </tbody>

        </table>

      </div>


      {/* ================= Recently Revoked Credentials ================= */}

      <div className="section-card">

        <div className="section-title">
          <FaTimesCircle />
          <h2>Recently Revoked Credentials</h2>
        </div>

        <table>

          <thead>

            <tr>
              <th>Credential ID</th>
              <th>Holder</th>
              <th>Issuer</th>
              <th>Reason</th>
              <th>Date</th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <td>VC-021</td>
              <td>Alice</td>
              <td>ABC University</td>
              <td>Duplicate Record</td>
              <td>07 Jun 2026</td>
            </tr>

            <tr>
              <td>VC-018</td>
              <td>David</td>
              <td>Government</td>
              <td>Expired</td>
              <td>05 Jun 2026</td>
            </tr>

          </tbody>

        </table>

      </div>
            {/* ================= Footer ================= */}

      <div className="section-card">

        <div
          style={{
            textAlign: "center",
            color: "#64748b",
            padding: "10px",
          }}
        >
          <h3>DID Identity Management System</h3>
          <p>
            Administrator Console • Blockchain Powered • Version 1.0
          </p>
        </div>

      </div>

    </div>
  );
}

export default AdminDashboard;