
import React from "react";
import { Link } from "react-router-dom";
import { fileUrl } from "./lib/api";
import "./MaintenancePage.css";

export default function MaintenancePage({ message }) {
  const whatsappNumber = "919612160236";

  const whatsappMessage = encodeURIComponent(
    "Hello Maths Empire, I need assistance regarding the website."
  );

  return (
    <div className="maintenance-page">
      <div className="maintenance-card">

        <img
          src={fileUrl("/brand/logo.png")}
          alt="Maths Empire Logo"
          className="maintenance-logo"
        />

        <div className="maintenance-label">
          SCHEDULED UPDATE
        </div>

        <h1>
          Portal Under Scheduled
          <br />
          Maintenance
        </h1>

      <p className="maintenance-description">
  {message || "We are updating study materials and schedules. Please contact us on WhatsApp for urgent enquiries."}
</p>

        <div className="maintenance-buttons">

          <a
            className="whatsapp-button"
            href={`https://wa.me/${whatsappNumber}?text=${whatsappMessage}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp Us
          </a>

          <Link
            className="admin-login-button"
            to="/login"
          >
            Admin Login
          </Link>

        </div>
      </div>
    </div>
  );
}
