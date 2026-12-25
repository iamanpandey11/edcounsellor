import StudentProfile from "@/modules/profile/components/student-profile";
import { browserUser } from "@fixture/server.mjs";
export default function Profile() { return <StudentProfile user={browserUser} />; }
