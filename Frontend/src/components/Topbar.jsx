import { FaBell, FaUserCircle } from "react-icons/fa";

function Topbar({ title }) {
  return (
    <div className="topbar">
      <h2>{title}</h2>

      <div className="topbar-right">
        <FaBell className="top-icon" />
        <FaUserCircle className="profile-icon" />
      </div>
    </div>
  );
}

export default Topbar;