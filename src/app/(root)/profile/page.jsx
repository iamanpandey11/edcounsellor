import { currentUser } from "@/modules/authentication/actions";
import StudentProfile from "@/modules/profile/components/student-profile";

export const metadata = { title: "Your student profile" };

export default async function ProfilePage() {
  const user = await currentUser();
  return <StudentProfile user={user} />;
}
