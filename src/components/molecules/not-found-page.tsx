import { Link } from "react-router-dom";
import { StatusScreen } from "@/components/molecules/status-screen";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <StatusScreen
      title="Page not found"
      description="The link may be wrong, or the page has moved."
    >
      <Button asChild>
        <Link to="/">Go home</Link>
      </Button>
    </StatusScreen>
  );
}
