import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { takeAfterLogin } from "@/lib/postLogin";

export default function PostLoginRedirect() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    if (!user || pathname === "/login") return;
    const target = takeAfterLogin();
    if (target && user.role === "citizen" && pathname === "/citizen") nav(target, { replace: true });
  }, [user, pathname, nav]);
  return null;
}
