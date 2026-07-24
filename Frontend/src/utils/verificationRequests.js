// Shared verification request management utilities

const REQUESTS_STORAGE_KEY = "verificationRequests";
const SENT_REQUESTS_STORAGE_KEY = "sentVerificationRequests";

// Initialize default requests
export const getDefaultUserRequests = () => [
  {
    id: "vr001",
    verifierDid: "did:ethr:0x998A55b0B7c1a7d0C5e4f3G2H1I0J9K8l7M6n5O4",
    verifierName: "XYZ Company",
    verifierEmail: "verify@xyzcompany.com",
    credentialType: "Student ID",
    userDid: "did:ethr:0x1234567890123456789012345678901234567890",
    userName: "Rahul Das",
    requestedData: "Student ID, Degree Certificate",
    credentialHash: "0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b",
    reason: "Employment verification",
    date: new Date().toLocaleDateString("en-GB"),
    time: new Date().toLocaleTimeString("en-GB"),
    status: "Pending",
    priority: "Normal",
  },
  {
    id: "vr002",
    verifierDid: "did:ethr:0xCC12345678901234567890123456789012345678",
    verifierName: "Government Office",
    verifierEmail: "admin@govoffice.gov",
    credentialType: "Passport",
    userDid: "did:ethr:0xabcd1234efgh5678ijkl9012mnop3456qrst7890",
    userName: "Alice Smith",
    requestedData: "Passport, Address Proof",
    credentialHash: "0x2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c",
    reason: "Travel document verification",
    date: new Date(Date.now() - 86400000).toLocaleDateString("en-GB"),
    time: "14:30",
    status: "Pending",
    priority: "High",
  },
  {
    id: "vr003",
    verifierDid: "did:ethr:0xBB34567890123456789012345678901234567890",
    verifierName: "Hospital",
    verifierEmail: "verify@hospital.org",
    credentialType: "Health Certificate",
    userDid: "did:ethr:0xC7A5C9D4e5F6a7B8c9D0e1F2a3B4c5D6e7F8a9B0",
    userName: "John David",
    requestedData: "Medical Records",
    credentialHash: "0x3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d",
    reason: "Medical records access",
    date: new Date(Date.now() - 172800000).toLocaleDateString("en-GB"),
    time: "10:15",
    status: "Pending",
    priority: "High",
  },
];

export const getDefaultVerifierSentRequests = () => [
  {
    id: "sr001",
    verifierDid: "did:ethr:0x998A55b0B7c1a7d0C5e4f3G2H1I0J9K8l7M6n5O4",
    verifierName: "XYZ Company",
    verifierEmail: "verify@xyzcompany.com",
    userDid: "did:ethr:0x1234567890123456789012345678901234567890",
    userName: "Rahul Das",
    credentialType: "Student ID",
    requestedData: "Student ID, Degree Certificate",
    reason: "Employment verification",
    sentDate: new Date().toLocaleDateString("en-GB"),
    sentTime: new Date().toLocaleTimeString("en-GB"),
    status: "Pending",
    priority: "Normal",
  },
  {
    id: "sr002",
    verifierDid: "did:ethr:0x998A55b0B7c1a7d0C5e4f3G2H1I0J9K8l7M6n5O4",
    verifierName: "XYZ Company",
    verifierEmail: "verify@xyzcompany.com",
    userDid: "did:ethr:0xaabbccdd11223344556677889900aabbccdd1122",
    userName: "Sarah Johnson",
    credentialType: "Work Experience",
    requestedData: "Employment Certificate, References",
    reason: "Job application verification",
    sentDate: new Date(Date.now() - 86400000).toLocaleDateString("en-GB"),
    sentTime: "15:45",
    status: "Approved",
    priority: "Normal",
  },
  {
    id: "sr003",
    verifierDid: "did:ethr:0x998A55b0B7c1a7d0C5e4f3G2H1I0J9K8l7M6n5O4",
    verifierName: "XYZ Company",
    verifierEmail: "verify@xyzcompany.com",
    userDid: "did:ethr:0xeeff00112233445566778899aabbccddee0011ff",
    userName: "Michael Chen",
    credentialType: "Degree",
    requestedData: "University Transcript, Diploma",
    reason: "Educational qualification verification",
    sentDate: new Date(Date.now() - 172800000).toLocaleDateString("en-GB"),
    sentTime: "11:20",
    status: "Rejected",
    priority: "High",
    rejectReason: "Credentials not verified yet",
  },
];

// USER SIDE - Get requests received by user
export const getUserReceivedRequests = () => {
  try {
    const saved = localStorage.getItem(REQUESTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error("Error loading user verification requests:", e);
  }
  const defaults = getDefaultUserRequests();
  localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(defaults));
  return defaults;
};

export const updateUserReceivedRequests = (requests) => {
  try {
    localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(requests));
  } catch (e) {
    console.error("Error saving user verification requests:", e);
  }
};

// VERIFIER SIDE - Get requests sent by verifier
export const getVerifierSentRequests = () => {
  try {
    const saved = localStorage.getItem(SENT_REQUESTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error("Error loading verifier sent requests:", e);
  }
  const defaults = getDefaultVerifierSentRequests();
  localStorage.setItem(SENT_REQUESTS_STORAGE_KEY, JSON.stringify(defaults));
  return defaults;
};

export const updateVerifierSentRequests = (requests) => {
  try {
    localStorage.setItem(SENT_REQUESTS_STORAGE_KEY, JSON.stringify(requests));
  } catch (e) {
    console.error("Error saving verifier sent requests:", e);
  }
};

// Create a new verification request from verifier to user
export const createVerificationRequest = (verifierInfo, userDid, credentialType, requestedData, reason) => {
  const newRequest = {
    id: `sr${Date.now()}`,
    verifierDid: verifierInfo.did,
    verifierName: verifierInfo.name,
    verifierEmail: verifierInfo.email,
    userDid,
    userName: userDid.slice(0, 8) + "...", // Placeholder, will be filled by user
    credentialType,
    requestedData,
    reason,
    sentDate: new Date().toLocaleDateString("en-GB"),
    sentTime: new Date().toLocaleTimeString("en-GB"),
    status: "Pending",
    priority: "Normal",
  };

  // Add to verifier's sent requests
  const verifierRequests = getVerifierSentRequests();
  verifierRequests.push(newRequest);
  updateVerifierSentRequests(verifierRequests);

  // Add to user's received requests
  const userRequests = getUserReceivedRequests();
  userRequests.push({
    ...newRequest,
    id: `vr${Date.now()}`,
  });
  updateUserReceivedRequests(userRequests);

  return newRequest;
};

// Approve a verification request
export const approveVerificationRequest = (requestId, isUserSide = true) => {
  if (isUserSide) {
    const requests = getUserReceivedRequests();
    const updated = requests.map((req) =>
      req.id === requestId ? { ...req, status: "Approved" } : req
    );
    updateUserReceivedRequests(updated);
  } else {
    const requests = getVerifierSentRequests();
    const updated = requests.map((req) =>
      req.id === requestId ? { ...req, status: "Approved" } : req
    );
    updateVerifierSentRequests(updated);
  }
};

// Reject a verification request
export const rejectVerificationRequest = (requestId, reason = "", isUserSide = true) => {
  if (isUserSide) {
    const requests = getUserReceivedRequests();
    const updated = requests.map((req) =>
      req.id === requestId ? { ...req, status: "Rejected", rejectReason: reason } : req
    );
    updateUserReceivedRequests(updated);
  } else {
    const requests = getVerifierSentRequests();
    const updated = requests.map((req) =>
      req.id === requestId ? { ...req, status: "Rejected", rejectReason: reason } : req
    );
    updateVerifierSentRequests(updated);
  }
};

export default {
  getUserReceivedRequests,
  updateUserReceivedRequests,
  getVerifierSentRequests,
  updateVerifierSentRequests,
  createVerificationRequest,
  approveVerificationRequest,
  rejectVerificationRequest,
};
