/**
 * IPFS Helper for Pinata Uploads
 *
 * This utility handles uploading files and JSON metadata to IPFS via Pinata.
 * It is designed to be used in both frontend (React/Vite) and backend (Node.js) environments.
 */

const getEnv = (key) => {
  // Try Vite's import.meta.env first (for React frontend)
  if (typeof import !== "undefined" && import.meta && import.meta.env) {
    const viteKey = `VITE_${key}`;
    if (import.meta.env[viteKey]) return import.meta.env[viteKey];
    if (import.meta.env[key]) return import.meta.env[key];
  }
  // Fallback to Node's process.env (for Hardhat scripts)
  if (typeof process !== "undefined" && process.env) {
    return process.env[key];
  }
  return undefined;
};

const PINATA_JWT = getEnv("PINATA_JWT");
const PINATA_GATEWAY_URL = getEnv("PINATA_GATEWAY_URL");

/**
 * Uploads a File or Blob to Pinata IPFS.
 *
 * @param {File | Blob} file - The document to upload (e.g. from an <input type="file" />)
 * @param {Object} [metadata] - Optional metadata, e.g. { name: "passport.pdf" }
 * @returns {Promise<Object>} Result object containing CID, gateway URL, and status.
 */
export const uploadFileToIPFS = async (file, metadata = {}) => {
  if (!PINATA_JWT) {
    throw new Error("PINATA_JWT environment variable is missing.");
  }

  try {
    const formData = new FormData();
    formData.append("file", file);

    const pinataMetadata = JSON.stringify({
      name: metadata.name || file.name || "uploaded-document",
      keyvalues: metadata.keyvalues || {}
    });
    formData.append("pinataMetadata", pinataMetadata);

    const pinataOptions = JSON.stringify({
      cidVersion: 1
    });
    formData.append("pinataOptions", pinataOptions);

    const response = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PINATA_JWT}`
        // Do NOT set Content-Type here; fetch will set it automatically with the FormData boundary
      },
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Pinata upload failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const cid = data.IpfsHash;
    const url = PINATA_GATEWAY_URL 
      ? `https://${PINATA_GATEWAY_URL}/ipfs/${cid}`
      : `ipfs://${cid}`;

    return {
      success: true,
      cid,
      url,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      timestamp: data.Timestamp
    };
  } catch (error) {
    console.error("Error uploading file to IPFS:", error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Uploads a JSON object to Pinata IPFS (useful for metadata schemas or structured credentials).
 *
 * @param {Object} jsonBody - The JSON data to upload.
 * @param {Object} [metadata] - Optional Pinata metadata (e.g. { name: "metadata.json" })
 * @returns {Promise<Object>} Result object containing CID and gateway URL.
 */
export const uploadJSONToIPFS = async (jsonBody, metadata = {}) => {
  if (!PINATA_JWT) {
    throw new Error("PINATA_JWT environment variable is missing.");
  }

  try {
    const payload = {
      pinataOptions: { cidVersion: 1 },
      pinataMetadata: {
        name: metadata.name || "metadata.json",
      },
      pinataContent: jsonBody
    };

    const response = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${PINATA_JWT}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Pinata JSON upload failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const cid = data.IpfsHash;
    const url = PINATA_GATEWAY_URL 
      ? `https://${PINATA_GATEWAY_URL}/ipfs/${cid}`
      : `ipfs://${cid}`;

    return {
      success: true,
      cid,
      url,
      timestamp: data.Timestamp
    };
  } catch (error) {
    console.error("Error uploading JSON to IPFS:", error);
    return {
      success: false,
      error: error.message
    };
  }
};
