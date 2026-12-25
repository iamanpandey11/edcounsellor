import { workosMiddleware } from "@/providers/workos-middleware";

export default workosMiddleware;

export const config = {
  matcher: ["/", "/chat/:path*", "/profile", "/sign-in", "/callback", "/api/:path*"],
};
