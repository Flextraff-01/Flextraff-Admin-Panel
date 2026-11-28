import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom"; 


import { API_BASE as API_URL } from "../../lib/apiClient";

export default function Setup2FA() {
  const [qrCode, setQrCode] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const token = localStorage.getItem("temp_token");

  // =========================================
  // GET QR CODE
  // =========================================
  useEffect(() => {
    // Only reachable after the emailed code was verified
    if (!token) {
      navigate("/login");
      return;
    }
    fetch(`${API_URL}/auth/2fa/setup`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Failed to load QR Code");
        setQrCode(data.qr_code);
      })
      .catch((err) => {
        setError(`${err.message}. Please sign in again.`);
      });
  }, [navigate, token]);

  // =========================================
  // VERIFY OTP
  // =========================================
  const verifyOTP = async () => {
    try {
      const res = await fetch(`${API_URL}/auth/2fa/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Verification failed");

      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("refresh_token", data.refresh_token);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("auth", "true");
      localStorage.removeItem("temp_token");
      localStorage.removeItem("temp_username");
      navigate("/dashboard");     

    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="bg-gray-900 p-8 rounded-2xl w-[400px] border border-gray-700">

        <h1 className="text-2xl font-bold text-yellow-400 mb-6 text-center">
          Setup Two-Factor Authentication
        </h1>

        {qrCode && (
          <img
            src={qrCode}
            alt="QR Code"
            className="w-64 h-64 mx-auto mb-6 bg-white p-2 rounded-lg"
          />
        )}

        <p className="text-gray-300 text-sm mb-4 text-center">
          Scan QR using Google Authenticator
        </p>

        <input
          type="text"
          placeholder="Enter OTP"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          className="w-full p-3 rounded-lg bg-gray-800 text-white border border-gray-700 mb-4"
        />

        {error && (
          <p className="text-red-400 text-sm mb-4">{error}</p>
        )}

        <button
          onClick={verifyOTP}
          className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-semibold py-3 rounded-lg"
        >
          Verify & Enable 2FA
        </button>

      </div>
    </div>
  );
}