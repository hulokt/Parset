import React from "react";
import AccountForm from "../publicSite/AccountForm";

export default function SignupPage({ onSignup }) {
  return <AccountForm signup submit={onSignup} />;
}
