import React from "react";
import { fileUrl } from "../lib/api";
import FestivalLogo from "./FestivalLogo";
import "./LogoLoader.css";

export default function LogoLoader({ text = "Loading Math Empire…", fullScreen = true }) {
  return (
    <div
      className={fullScreen ? "me-loader-screen" : "me-loader-inline"}
      role="status"
      aria-live="polite"
      data-testid="math-empire-loader"
    >
      <div className="me-loader-core">
        <div className="me-loader-ring me-loader-ring-outer" />
        <div className="me-loader-ring me-loader-ring-inner" />
        <FestivalLogo
          src={fileUrl("/brand/logo.png")}
          alt="Math Empire"
          className="me-loader-logo"
        />
      </div>
      <p className="me-loader-title">MATH EMPIRE</p>
      <p className="me-loader-sub">{text}</p>
    </div>
  );
}
