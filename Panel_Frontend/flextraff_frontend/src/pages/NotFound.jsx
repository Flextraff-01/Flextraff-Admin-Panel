import { Link } from "react-router-dom";
import { PageHeader } from "../components/ui";

// Logged-in users who mistype a URL stay in the app instead of being bounced to /login (F25)
export default function NotFound() {
  return (
    <div>
      <PageHeader title="Page not found" subtitle="The address you opened does not exist." />
      <Link to="/dashboard" className="underline">Back to the dashboard</Link>
    </div>
  );
}
