import {
  FaHome,
  FaIdCard,
  FaClipboardCheck,
  FaFileAlt,
  FaUser,
  FaCog,
  FaSignOutAlt,
  FaShieldAlt,
} from "react-icons/fa";

import { useNavigate, useLocation } from "react-router-dom";

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    {
      name: "Dashboard",
      icon: <FaHome />,
      path: "/dashboard",
    },
    {
      name: "Identity Registration",
      icon: <FaIdCard />,
      path: "/register",
    },
    {
      name: "Credentials",
      icon: <FaFileAlt />,
      path: "/credentials",
    },
    {
      name: "Verification Requests",
      icon: <FaClipboardCheck />,
      path: "/verification",
    },
    {
      name: "Profile",
      icon: <FaUser />,
      path: "/profile",
    },
    
  ];

  const handleLogout = () => {
    navigate("/");
  };

  return (
    <div className="sidebar">
      <div className="logo">
        <FaShieldAlt />
        <span>DID Portal</span>
      </div>

      <ul>
        {menuItems.map((item) => (
          <li
            key={item.name}
            className={location.pathname === item.path ? "active" : ""}
            onClick={() => navigate(item.path)}
          >
            {item.icon}
            {item.name}
          </li>
        ))}

        <li onClick={handleLogout}>
          <FaSignOutAlt />
          Logout
        </li>
      </ul>
    </div>
  );
}

export default Sidebar;