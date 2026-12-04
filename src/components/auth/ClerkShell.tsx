import { ClerkProvider } from "@clerk/nextjs";

/**
 * Clerk's browser code (~360 KB) only loads where people sign in: the workers' portal and the admin
 * dashboard wrap their pages in this. Public pages don't, which keeps them fast on phones; their
 * navbar uses NavAccount instead. Server-side auth() works everywhere (clerkMiddleware in proxy.ts).
 */
export default function ClerkShell({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#0f1633",
          borderRadius: "0.75rem",
          fontFamily: "var(--font-inter), system-ui, sans-serif",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}
