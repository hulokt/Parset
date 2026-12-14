import React from "react";
import AccountForm from "../publicSite/AccountForm";

export default function LoginPage({ onLogin }) {
  return <AccountForm submit={onLogin} />;
}
