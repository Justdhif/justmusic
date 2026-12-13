"use client";

import { GoogleSignInButton } from "@/components/clients/google-sign-in-button";

export function LoginClient() {
  return (
    <div className="mx-auto w-full max-w-xs">
      <GoogleSignInButton />
    </div>
  );
}
