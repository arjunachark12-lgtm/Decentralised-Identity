import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import ProfileDetails from "../components/ProfileDetails";

function ProfilePage() {
  return (
    <div className="dashboard-layout">
      <Sidebar />

      <div className="dashboard-content">
        <Topbar title="Profile & Permissions" />

        <ProfileDetails />
      </div>
    </div>
  );
}

export default ProfilePage;