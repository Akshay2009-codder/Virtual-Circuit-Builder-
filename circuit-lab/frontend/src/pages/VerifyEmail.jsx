import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

// Registration is instant — redirect any direct /verify-email bookmarks to /login.
export default function VerifyEmail() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/login", { replace: true });
  }, [navigate]);

  return null;
}
