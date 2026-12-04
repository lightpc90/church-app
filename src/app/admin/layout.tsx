import ClerkShell from "@/components/auth/ClerkShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ClerkShell>{children}</ClerkShell>;
}
