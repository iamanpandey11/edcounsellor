import RootLayout from "@/app/layout";
import AppShell from "@/modules/chat/components/app-shell";
import { browserUser } from "@fixture/server.mjs";
export default function Layout({ children }) { return <RootLayout><AppShell user={browserUser}>{children}</AppShell></RootLayout>; }
