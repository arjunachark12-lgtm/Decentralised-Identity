function ProfileDetails() {
  return (
    <div className="profile-page">

      <div className="profile-grid">

        <div className="profile-box">

          <div className="box-header">
            <h3>Personal Details</h3>
            <button>Edit</button>
          </div>

          <p><strong>Full Name:</strong> Rahul Sharma</p>
          <p><strong>Email:</strong> rahul@example.com</p>
          <p><strong>Phone:</strong> +91 9876543210</p>
          <p><strong>Address:</strong> Bangalore, Karnataka</p>

        </div>

        <div className="profile-box">

          <div className="box-header">
            <h3>Security</h3>
            <button>Edit</button>
          </div>

          <p><strong>Password:</strong> ••••••••</p>
          <p><strong>MFA:</strong> Enabled</p>
          <p><strong>Last Login:</strong> 15 May 2024</p>

        </div>

      </div>

      <div className="permission-box">

        <div className="box-header">
          <h3>Organizations Allowed to Access</h3>

          <button>Manage</button>
        </div>

        <table>

          <tbody>

            <tr>
              <td>Bank of India</td>
              <td>
                <span className="verified">
                  Allowed
                </span>
              </td>
            </tr>

            <tr>
              <td>ABC Company</td>
              <td>
                <span className="verified">
                  Allowed
                </span>
              </td>
            </tr>

          </tbody>

        </table>

      </div>

    </div>
  );
}

export default ProfileDetails;