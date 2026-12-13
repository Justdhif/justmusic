import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/app-shell";
import { getServerAuth } from "@/lib/server-auth";

async function AuthenticatedApp({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();

  const auth = getServerAuth();
  if (!auth) redirect("/login");

  const { data: sessionData, error: sessionError } = await auth.getSession();
  if (sessionError) {
    if (sessionError.status === 401) redirect("/login");
    throw new Error(`Could not verify auth session (${sessionError.status})`);
  }
  if (!sessionData?.user) redirect("/login");

  const { data: tokenData, error: tokenError } = await auth.token();
  if (tokenError) {
    if (tokenError.status === 401) redirect("/login");
    throw new Error(`Could not retrieve API token (${tokenError.status})`);
  }
  const token = tokenData?.token;
  if (!token) {
    throw new Error("Neon Auth did not return a JWT for the authenticated user");
  }

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";
  const profileResponse = await fetch(`${apiBase}/profile`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (profileResponse.status === 401) redirect("/login");
  if (!profileResponse.ok) {
    throw new Error(`Could not verify profile setup (${profileResponse.status})`);
  }

  const { profile } = (await profileResponse.json()) as {
    profile: { username: string; displayName: string } | null;
  };
  if (!profile?.username) redirect("/complete-profile");

  return (
    <AppShell>{children}</AppShell>
  );
}

export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={null}>
      <AuthenticatedApp>{children}</AuthenticatedApp>
    </Suspense>
  );
}
